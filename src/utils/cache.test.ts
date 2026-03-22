/**
 * 缓存模块单元测试
 */

import { MemoryCache, generateCacheKey, generateTextHash, analysisCache, clearAnalysisCache, getAnalysisCacheStats } from './cache';

describe('MemoryCache', () => {
  let cache: MemoryCache<string>;

  beforeEach(() => {
    cache = new MemoryCache<string>({
      maxSize: 3,
      defaultTtl: 1000,
    });
  });

  describe('get/set', () => {
    it('should store and retrieve values', () => {
      cache.set('key1', 'value1');
      expect(cache.get('key1')).toBe('value1');
    });

    it('should return undefined for missing keys', () => {
      expect(cache.get('nonexistent')).toBeUndefined();
    });

    it('should track hits and misses', () => {
      cache.set('key1', 'value1');
      cache.get('key1');
      cache.get('key2');
      const stats = cache.getStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
    });
  });

  describe('TTL', () => {
    it('should expire entries after TTL', async () => {
      cache = new MemoryCache<string>({
        maxSize: 10,
        defaultTtl: 50,
      });
      cache.set('key1', 'value1');
      await new Promise(resolve => setTimeout(resolve, 100));
      expect(cache.get('key1')).toBeUndefined();
    });

    it('should not expire entries with TTL=0', async () => {
      cache = new MemoryCache<string>({
        maxSize: 10,
        defaultTtl: 0,
      });
      cache.set('key1', 'value1');
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(cache.get('key1')).toBe('value1');
    });
  });

  describe('LRU eviction', () => {
    it('should evict oldest entry when cache is full', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.set('key3', 'value3');
      cache.set('key4', 'value4'); // Should evict key1

      expect(cache.get('key1')).toBeUndefined();
      expect(cache.get('key2')).toBe('value2');
      expect(cache.get('key3')).toBe('value3');
      expect(cache.get('key4')).toBe('value4');
    });
  });

  describe('delete', () => {
    it('should delete entries', () => {
      cache.set('key1', 'value1');
      cache.delete('key1');
      expect(cache.get('key1')).toBeUndefined();
    });
  });

  describe('clear', () => {
    it('should clear all entries', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.clear();
      expect(cache.size()).toBe(0);
    });
  });

  describe('has', () => {
    it('should check if key exists', () => {
      cache.set('key1', 'value1');
      expect(cache.has('key1')).toBe(true);
      expect(cache.has('key2')).toBe(false);
    });
  });

  describe('getHitRate', () => {
    it('should calculate hit rate correctly', () => {
      cache.set('key1', 'value1');
      cache.get('key1');
      cache.get('key1');
      cache.get('key2');
      expect(cache.getHitRate()).toBeCloseTo(66.67, 1);
    });
  });

  describe('keys', () => {
    it('should return all keys', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      const keys = cache.keys();
      expect(keys).toContain('key1');
      expect(keys).toContain('key2');
    });
  });
});

describe('generateCacheKey', () => {
  it('should generate consistent keys for same input', () => {
    const key1 = generateCacheKey('test input');
    const key2 = generateCacheKey('test input');
    expect(key1).toBe(key2);
  });

  it('should generate different keys for different inputs', () => {
    const key1 = generateCacheKey('input1');
    const key2 = generateCacheKey('input2');
    expect(key1).not.toBe(key2);
  });

  it('should use custom prefix', () => {
    const key = generateCacheKey('input', { prefix: 'custom' });
    expect(key.startsWith('custom_')).toBe(true);
  });
});

describe('generateTextHash', () => {
  it('should normalize text before hashing', () => {
    const hash1 = generateTextHash('  Hello   World  ');
    const hash2 = generateTextHash('hello world');
    expect(hash1).toBe(hash2);
  });

  it('should generate different hashes for different texts', () => {
    const hash1 = generateTextHash('text1');
    const hash2 = generateTextHash('text2');
    expect(hash1).not.toBe(hash2);
  });
});

describe('analysisCache', () => {
  beforeEach(() => {
    clearAnalysisCache();
  });

  it('should be a MemoryCache instance', () => {
    expect(analysisCache).toBeInstanceOf(MemoryCache);
  });

  it('should track stats', () => {
    const stats = getAnalysisCacheStats();
    expect(stats).toHaveProperty('hits');
    expect(stats).toHaveProperty('misses');
    expect(stats).toHaveProperty('size');
    expect(stats).toHaveProperty('maxSize');
  });
});
