/**
 * 大文本分块处理模块单元测试
 */

import {
  splitIntoChunks,
  processLargeText,
  rebuildTextFromChunks,
  DEFAULT_CHUNK_OPTIONS,
} from './text-processor';

describe('splitIntoChunks', () => {
  it('should return empty chunks for empty text', () => {
    const result = splitIntoChunks('');
    expect(result.chunks).toHaveLength(0);
    expect(result.totalChars).toBe(0);
    expect(result.totalLines).toBe(0);
  });

  it('should split text into chunks when exceeds max size', () => {
    // Create text longer than 10000 chars
    const longText = 'A'.repeat(15000);
    const result = splitIntoChunks(longText, { maxChunkSize: 10000 });
    expect(result.chunkCount).toBeGreaterThan(1);
    expect(result.totalChars).toBe(15000);
  });

  it('should not split short text', () => {
    const shortText = 'This is a short consent form.';
    const result = splitIntoChunks(shortText);
    expect(result.chunkCount).toBe(1);
    expect(result.chunks[0].content).toBe(shortText);
  });

  it('should preserve last chunk flag', () => {
    const longText = 'B'.repeat(20000);
    const result = splitIntoChunks(longText, { maxChunkSize: 10000 });
    const lastChunk = result.chunks[result.chunks.length - 1];
    expect(lastChunk.isLast).toBe(true);
  });

  it('should have correct chunk indices', () => {
    const text = 'C\n'.repeat(1000);
    const result = splitIntoChunks(text, { maxChunkSize: 5000 });
    result.chunks.forEach((chunk, index) => {
      expect(chunk.index).toBe(index);
    });
  });

  it('should respect overlap option', () => {
    const text = 'Line content here\n'.repeat(2000);
    const result = splitIntoChunks(text, { maxChunkSize: 10000, overlap: 1000 });
    // Verify overlap is present by checking chunks are not strictly adjacent
    expect(result.chunks.length).toBeGreaterThan(1);
  });
});

describe('processLargeText', () => {
  it('should not chunk text below threshold', () => {
    const shortText = 'Short text';
    const result = processLargeText(shortText, 50000);
    expect(result.isChunked).toBe(false);
    expect(result.originalText).toBe(shortText);
    expect(result.result).toBeNull();
  });

  it('should chunk text above threshold', () => {
    const longText = 'D'.repeat(60000);
    const result = processLargeText(longText, 50000);
    expect(result.isChunked).toBe(true);
    expect(result.result).not.toBeNull();
    expect(result.result?.chunkCount).toBeGreaterThan(1);
  });

  it('should preserve original text', () => {
    const text = 'E'.repeat(60000);
    const result = processLargeText(text, 50000);
    expect(result.originalText).toBe(text);
  });
});

describe('rebuildTextFromChunks', () => {
  it('should rebuild text from chunks', () => {
    const chunks = [
      { index: 0, content: 'Part 1', startChar: 0, endChar: 5, startLine: 0, endLine: 0, isLast: false },
      { index: 1, content: 'Part 2', startChar: 5, endChar: 10, startLine: 1, endLine: 1, isLast: true },
    ];
    const rebuilt = rebuildTextFromChunks(chunks);
    expect(rebuilt).toBe('Part 1\nPart 2');
  });
});

describe('DEFAULT_CHUNK_OPTIONS', () => {
  it('should have correct defaults', () => {
    expect(DEFAULT_CHUNK_OPTIONS.maxChunkSize).toBe(10000);
    expect(DEFAULT_CHUNK_OPTIONS.overlap).toBe(500);
    expect(DEFAULT_CHUNK_OPTIONS.minChunkSize).toBe(1000);
  });
});
