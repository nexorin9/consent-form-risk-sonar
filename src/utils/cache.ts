/**
 * 分析结果缓存模块
 * 提供内存缓存和持久化缓存支持
 */

import crypto from 'crypto';

export interface CacheEntry<T> {
  value: T;
  timestamp: number;
  ttl: number;
  hits: number;
  key: string;
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  maxSize: number;
}

export interface CacheConfig {
  /** 最大缓存条目数 */
  maxSize: number;
  /** 默认 TTL（毫秒），0 表示永不过期 */
  defaultTtl: number;
  /** 是否启用持久化缓存 */
  persistent: boolean;
  /** 缓存目录（持久化时使用） */
  cacheDir?: string;
}

/** 默认缓存配置 */
export const DEFAULT_CACHE_CONFIG: CacheConfig = {
  maxSize: 100,
  defaultTtl: 5 * 60 * 1000, // 5 分钟
  persistent: false,
};

/**
 * 生成缓存键的哈希值
 */
export function generateCacheKey(input: string, options?: { prefix?: string; salt?: string }): string {
  const { prefix = 'analysis', salt = '' } = options || {};
  const hash = crypto.createHash('sha256').update(input + salt).digest('hex').substring(0, 16);
  return `${prefix}_${hash}`;
}

/**
 * 创建内存缓存
 */
export class MemoryCache<T> {
  private cache: Map<string, CacheEntry<T>>;
  private config: CacheConfig;
  private stats: CacheStats;

  constructor(config: Partial<CacheConfig> = {}) {
    this.cache = new Map();
    this.config = { ...DEFAULT_CACHE_CONFIG, ...config };
    this.stats = { hits: 0, misses: 0, size: 0, maxSize: this.config.maxSize };
  }

  /**
   * 获取缓存项
   */
  get(key: string): T | undefined {
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      return undefined;
    }

    // 检查 TTL
    if (entry.ttl > 0 && Date.now() - entry.timestamp > entry.ttl) {
      this.delete(key);
      this.stats.misses++;
      return undefined;
    }

    // 增加命中计数
    entry.hits++;
    this.stats.hits++;
    return entry.value;
  }

  /**
   * 设置缓存项
   */
  set(key: string, value: T, ttl?: number): void {
    // 如果缓存已满，删除最久未使用的条目
    if (this.cache.size >= this.config.maxSize && !this.cache.has(key)) {
      this.evictLRU();
    }

    const entry: CacheEntry<T> = {
      value,
      timestamp: Date.now(),
      ttl: ttl ?? this.config.defaultTtl,
      hits: 0,
      key,
    };

    this.cache.set(key, entry);
    this.stats.size = this.cache.size;
  }

  /**
   * 检查缓存项是否存在
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    // 检查 TTL
    if (entry.ttl > 0 && Date.now() - entry.timestamp > entry.ttl) {
      this.delete(key);
      return false;
    }

    return true;
  }

  /**
   * 删除缓存项
   */
  delete(key: string): boolean {
    const result = this.cache.delete(key);
    this.stats.size = this.cache.size;
    return result;
  }

  /**
   * 清空缓存
   */
  clear(): void {
    this.cache.clear();
    this.stats.size = 0;
    this.stats.hits = 0;
    this.stats.misses = 0;
  }

  /**
   * 获取缓存统计信息
   */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /**
   * 获取缓存命中率
   */
  getHitRate(): number {
    const total = this.stats.hits + this.stats.misses;
    return total > 0 ? (this.stats.hits / total) * 100 : 0;
  }

  /**
   * 删除最久未使用的缓存项
   */
  private evictLRU(): void {
    let oldest: { key: string; timestamp: number } | null = null;

    for (const [key, entry] of this.cache.entries()) {
      if (!oldest || entry.timestamp < oldest.timestamp) {
        oldest = { key, timestamp: entry.timestamp };
      }
    }

    if (oldest) {
      this.cache.delete(oldest.key);
    }
  }

  /**
   * 获取缓存大小
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * 获取所有缓存键
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }
}

/**
 * 分析结果缓存实例（预配置）
 */
export const analysisCache = new MemoryCache<{
  result: unknown;
  text: string;
  analysisMode: string;
}>({
  maxSize: 50,
  defaultTtl: 5 * 60 * 1000, // 5 分钟
  persistent: false,
});

/**
 * 清除分析缓存
 */
export function clearAnalysisCache(): void {
  analysisCache.clear();
}

/**
 * 获取分析缓存统计
 */
export function getAnalysisCacheStats(): CacheStats {
  return analysisCache.getStats();
}

/**
 * 文本相似度缓存键生成
 */
export function generateTextHash(text: string): string {
  // 规范化文本：去除多余空白、转为小写
  const normalized = text.trim().replace(/\s+/g, ' ').toLowerCase();
  return crypto.createHash('md5').update(normalized).digest('hex');
}
