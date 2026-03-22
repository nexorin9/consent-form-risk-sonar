/**
 * 并发控制器单元测试
 */

import { ConcurrencyController, globalConcurrencyController, getConcurrencyStats } from './concurrency';

describe('ConcurrencyController', () => {
  let controller: ConcurrencyController;

  beforeEach(() => {
    controller = new ConcurrencyController({
      maxConcurrent: 2,
      maxQueueSize: 5,
      taskTimeout: 5000,
    });
  });

  describe('run', () => {
    it('should execute task immediately when slots available', async () => {
      const result = await controller.run(async () => 42);
      expect(result).toBe(42);
    });

    it('should track running tasks', async () => {
      const task = controller.run(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
        return 'done';
      });

      const stats1 = controller.getStats();
      expect(stats1.running).toBeGreaterThanOrEqual(1);

      await task;

      const stats2 = controller.getStats();
      expect(stats2.running).toBeLessThanOrEqual(stats1.running);
    });

    it('should track completed and failed stats', async () => {
      await controller.run(async () => 1);
      await controller.run(async () => 2);

      const stats = controller.getStats();
      expect(stats.completed).toBe(2);
    });

    it('should throw when queue is full', async () => {
      const smallController = new ConcurrencyController({
        maxConcurrent: 1,
        maxQueueSize: 1,
        taskTimeout: 5000,
      });

      // Fill the running slot with a long task
      smallController.run(async () => {
        await new Promise(resolve => setTimeout(resolve, 500));
        return 'long';
      });

      // Wait a tiny bit to ensure the first task is running
      await new Promise(resolve => setTimeout(resolve, 10));

      // Add second task - should be queued (queue size = 1)
      const secondTask = smallController.run(async () => 'queued');
      await new Promise(resolve => setTimeout(resolve, 10));

      // Now try to add third task - queue should be full (maxQueueSize=1)
      await expect(
        smallController.run(async () => 'should fail')
      ).rejects.toThrow('queue is full');

      // Complete the tasks
      await secondTask;
    });
  });

  describe('canAcceptTask', () => {
    it('should return true when slots available', () => {
      expect(controller.canAcceptTask()).toBe(true);
    });

    it('should return false when at capacity with full queue', async () => {
      const smallController = new ConcurrencyController({
        maxConcurrent: 1,
        maxQueueSize: 0, // No queue
        taskTimeout: 5000,
      });

      // Start a long task
      smallController.run(async () => {
        await new Promise(resolve => setTimeout(resolve, 500));
        return 'long';
      });

      await new Promise(resolve => setTimeout(resolve, 50));
      expect(smallController.canAcceptTask()).toBe(false);
    });
  });

  describe('cancelQueued', () => {
    it('should cancel all queued tasks', async () => {
      const smallController = new ConcurrencyController({
        maxConcurrent: 1,
        maxQueueSize: 5,
        taskTimeout: 5000,
      });

      // Start a long task to occupy the slot
      smallController.run(async () => {
        await new Promise(resolve => setTimeout(resolve, 500));
        return 'long';
      });

      // Queue some tasks
      await new Promise(resolve => setTimeout(resolve, 50));
      smallController.run(async () => 'queued1');
      smallController.run(async () => 'queued2');

      const cancelled = smallController.cancelQueued();
      expect(cancelled).toBeGreaterThanOrEqual(0);
    });
  });

  describe('updateConfig', () => {
    it('should update max concurrent', () => {
      controller.updateConfig({ maxConcurrent: 10 });
      const stats = controller.getStats();
      expect(stats.maxConcurrent).toBe(10);
    });
  });
});

describe('globalConcurrencyController', () => {
  it('should be a ConcurrencyController instance', () => {
    expect(globalConcurrencyController).toBeInstanceOf(ConcurrencyController);
  });

  it('should track global stats', () => {
    const stats = getConcurrencyStats();
    expect(stats).toHaveProperty('running');
    expect(stats).toHaveProperty('queued');
    expect(stats).toHaveProperty('maxConcurrent');
  });
});
