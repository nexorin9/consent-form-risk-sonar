/**
 * 并发控制器模块
 * 限制同时进行的分析任务数量
 */

export interface ConcurrencyConfig {
  /** 最大并发数 */
  maxConcurrent: number;
  /** 等待队列最大长度（0 表示无限制） */
  maxQueueSize: number;
  /** 任务超时时间（毫秒） */
  taskTimeout: number;
}

export interface RunningTask {
  id: string;
  startedAt: number;
  promise: Promise<unknown>;
}

export interface ConcurrencyStats {
  running: number;
  queued: number;
  completed: number;
  failed: number;
  maxConcurrent: number;
}

/** 默认并发配置 */
export const DEFAULT_CONCURRENCY_CONFIG: ConcurrencyConfig = {
  maxConcurrent: 5,
  maxQueueSize: 20,
  taskTimeout: 120000, // 2 分钟
};

/**
 * 并发控制器
 */
export class ConcurrencyController {
  private config: ConcurrencyConfig;
  private running: Map<string, RunningTask>;
  private queue: Array<() => void>;
  private stats: ConcurrencyStats;

  constructor(config: Partial<ConcurrencyConfig> = {}) {
    this.config = { ...DEFAULT_CONCURRENCY_CONFIG, ...config };
    this.running = new Map();
    this.queue = [];
    this.stats = {
      running: 0,
      queued: 0,
      completed: 0,
      failed: 0,
      maxConcurrent: this.config.maxConcurrent,
    };
  }

  /**
   * 生成任务 ID
   */
  private generateTaskId(): string {
    return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 执行任务（带并发控制）
   */
  async run<T>(task: () => Promise<T>, taskId?: string): Promise<T> {
    const id = taskId || this.generateTaskId();

    // 如果正在运行的任务数达到上限
    if (this.running.size >= this.config.maxConcurrent) {
      // 如果队列不允许（maxQueueSize=0）或队列已满，则拒绝
      if (this.config.maxQueueSize === 0 || this.queue.length >= this.config.maxQueueSize) {
        throw new Error(`Concurrency queue is full (max: ${this.config.maxQueueSize}). Please try again later.`);
      }

      // 加入等待队列
      return new Promise<T>((resolve, reject) => {
        this.queue.push(async () => {
          try {
            const result = await this.executeTask(task, id);
            resolve(result);
          } catch (error) {
            reject(error);
          }
        });
        this.stats.queued++;
      });
    }

    // 直接执行
    return this.executeTask(task, id);
  }

  /**
   * 执行任务
   */
  private async executeTask<T>(task: () => Promise<T>, id: string): Promise<T> {
    const startedAt = Date.now();

    // 设置超时
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Task ${id} timed out after ${this.config.taskTimeout}ms`));
      }, this.config.taskTimeout);
    });

    const taskPromise = (async () => {
      try {
        this.stats.running++;
        const result = await task();
        this.stats.completed++;
        return result;
      } catch (error) {
        this.stats.failed++;
        throw error;
      } finally {
        this.stats.running--;
        this.running.delete(id);
        this.processQueue();
      }
    })();

    // 竞速：任务执行 vs 超时
    const wrappedPromise = Promise.race([taskPromise, timeoutPromise]);
    this.running.set(id, { id, startedAt, promise: wrappedPromise as Promise<unknown> });

    try {
      return await wrappedPromise as T;
    } catch (error) {
      this.running.delete(id);
      this.processQueue();
      throw error;
    }
  }

  /**
   * 处理等待队列
   */
  private processQueue(): void {
    if (this.queue.length === 0) return;
    if (this.running.size >= this.config.maxConcurrent) return;

    // 取出一个等待任务执行
    const next = this.queue.shift();
    if (next) {
      this.stats.queued = Math.max(0, this.stats.queued - 1);
      next();
    }
  }

  /**
   * 获取并发统计
   */
  getStats(): ConcurrencyStats {
    return {
      ...this.stats,
      queued: this.queue.length,
    };
  }

  /**
   * 检查是否可接受新任务
   */
  canAcceptTask(): boolean {
    // 如果还有空闲槽位，可以接受
    if (this.running.size < this.config.maxConcurrent) {
      return true;
    }
    // 如果队列不允许或队列已满，不能接受
    if (this.config.maxQueueSize === 0 || this.queue.length >= this.config.maxQueueSize) {
      return false;
    }
    // 队列有空位，可以接受（加入队列）
    return true;
  }

  /**
   * 等待所有任务完成
   */
  async waitForCompletion(): Promise<void> {
    while (this.running.size > 0 || this.queue.length > 0) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  /**
   * 取消所有等待中的任务
   */
  cancelQueued(): number {
    const count = this.queue.length;
    this.queue = [];
    this.stats.queued = 0;
    return count;
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<ConcurrencyConfig>): void {
    this.config = { ...this.config, ...config };
    this.stats.maxConcurrent = this.config.maxConcurrent;
  }
}

/**
 * 全局并发控制器实例
 */
export const globalConcurrencyController = new ConcurrencyController({
  maxConcurrent: 5,
  maxQueueSize: 20,
  taskTimeout: 120000,
});

/**
 * 获取全局并发控制器
 */
export function getConcurrencyController(): ConcurrencyController {
  return globalConcurrencyController;
}

/**
 * 获取并发统计
 */
export function getConcurrencyStats(): ConcurrencyStats {
  return globalConcurrencyController.getStats();
}
