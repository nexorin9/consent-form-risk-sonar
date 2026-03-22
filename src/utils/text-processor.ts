/**
 * 大文本分块处理模块
 * 用于处理大型知情同意书文本的分块分析
 */

export interface ChunkOptions {
  /** 每块的最大字符数 */
  maxChunkSize: number;
  /** 块之间的重叠字符数（用于保持上下文） */
  overlap: number;
  /** 最小块大小（小于此值时合并到上一个块） */
  minChunkSize: number;
}

export interface TextChunk {
  /** 块索引（从 0 开始） */
  index: number;
  /** 块内容 */
  content: string;
  /** 开始字符位置 */
  startChar: number;
  /** 结束字符位置 */
  endChar: number;
  /** 所在行号（开始） */
  startLine: number;
  /** 所在行号（结束） */
  endLine: number;
  /** 是否为最后一块 */
  isLast: boolean;
}

export interface ChunkResult {
  /** 分块结果 */
  chunks: TextChunk[];
  /** 总字符数 */
  totalChars: number;
  /** 总行数 */
  totalLines: number;
  /** 块数量 */
  chunkCount: number;
}

/** 默认分块选项 */
export const DEFAULT_CHUNK_OPTIONS: ChunkOptions = {
  maxChunkSize: 10000, // 10KB
  overlap: 500, // 500 字符重叠
  minChunkSize: 1000, // 最小 1KB
};

/**
 * 将文本分割成块
 */
export function splitIntoChunks(text: string, options: Partial<ChunkOptions> = {}): ChunkResult {
  const opts: ChunkOptions = { ...DEFAULT_CHUNK_OPTIONS, ...options };
  const chunks: TextChunk[] = [];

  if (!text || text.length === 0) {
    return { chunks: [], totalChars: 0, totalLines: 0, chunkCount: 0 };
  }

  // 如果文本本身超过 maxChunkSize，需要按字符数分割
  if (text.length > opts.maxChunkSize) {
    return splitLargeTextIntoChunks(text, opts);
  }

  const lines = text.split(/\r?\n/);
  let currentChunk = '';
  let currentStartChar = 0;
  let currentStartLine = 0;
  let currentChar = 0;
  let chunkIndex = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineWithNewline = (i < lines.length - 1 ? line + '\n' : line);
    const lineLength = lineWithNewline.length;

    // 检查如果添加这行是否会超过最大块大小
    if (currentChunk.length + lineLength > opts.maxChunkSize && currentChunk.length > 0) {
      // 保存当前块
      const endChar = currentChar;
      const endLine = i;

      chunks.push({
        index: chunkIndex,
        content: currentChunk.trim(),
        startChar: currentStartChar,
        endChar,
        startLine: currentStartLine,
        endLine: endLine - 1,
        isLast: false,
      });

      chunkIndex++;

      // 开始新块，保留重叠部分
      const overlapText = currentChunk.slice(-opts.overlap);
      currentChunk = overlapText;
      currentStartChar = endChar - overlapText.length;

      // 找到重叠文本在新块中的起始行
      let overlapLines = overlapText.split(/\r?\n/);
      currentStartLine = endLine - overlapLines.length + 1;
    }

    currentChunk += lineWithNewline;
    currentChar += lineLength;
  }

  // 添加最后一块
  if (currentChunk.trim().length > 0) {
    chunks.push({
      index: chunkIndex,
      content: currentChunk.trim(),
      startChar: currentStartChar,
      endChar: currentChar,
      startLine: currentStartLine,
      endLine: lines.length,
      isLast: true,
    });
  }

  // 合并过小的块
  const mergedChunks = mergeSmallChunks(chunks, opts.minChunkSize);

  // 更新 isLast 标志
  if (mergedChunks.length > 0) {
    mergedChunks[mergedChunks.length - 1].isLast = true;
  }

  return {
    chunks: mergedChunks,
    totalChars: text.length,
    totalLines: lines.length,
    chunkCount: mergedChunks.length,
  };
}

/**
 * 将大型文本分割成块（用于单行超过 maxChunkSize 的情况）
 */
function splitLargeTextIntoChunks(text: string, opts: ChunkOptions): ChunkResult {
  const chunks: TextChunk[] = [];
  let offset = 0;
  let chunkIndex = 0;

  while (offset < text.length) {
    const chunkSize = Math.min(opts.maxChunkSize, text.length - offset);
    const chunkText = text.slice(offset, offset + chunkSize);

    // 找到合适的断点（优先在换行符处断开）
    let breakPoint = chunkSize;
    const lastNewline = chunkText.lastIndexOf('\n');
    if (lastNewline > opts.minChunkSize / 2) {
      breakPoint = lastNewline + 1;
    }

    const actualChunk = chunkText.slice(0, breakPoint);
    const startChar = offset;
    const endChar = offset + actualChunk.length;

    // 计算行号
    const startLine = text.slice(0, offset).split(/\r?\n/).length - 1;
    const endLine = text.slice(0, endChar).split(/\r?\n/).length - 1;

    chunks.push({
      index: chunkIndex,
      content: actualChunk.trim(),
      startChar,
      endChar,
      startLine,
      endLine,
      isLast: offset + breakPoint >= text.length,
    });

    offset += breakPoint;
    chunkIndex++;

    // 如果没有找到合适的断点，需要继续向前移动
    if (breakPoint === chunkSize && offset < text.length) {
      offset = Math.min(offset, text.length);
    }
  }

  // 合并过小的块
  const mergedChunks = mergeSmallChunks(chunks, opts.minChunkSize);

  // 更新 isLast 标志
  if (mergedChunks.length > 0) {
    mergedChunks[mergedChunks.length - 1].isLast = true;
  }

  return {
    chunks: mergedChunks,
    totalChars: text.length,
    totalLines: text.split(/\r?\n/).length,
    chunkCount: mergedChunks.length,
  };
}

/**
 * 合并过小的块到前一个块
 */
function mergeSmallChunks(chunks: TextChunk[], minSize: number): TextChunk[] {
  if (chunks.length <= 1) return chunks;

  const result: TextChunk[] = [];
  let lastChunk: TextChunk | null = null;

  for (const chunk of chunks) {
    if (!lastChunk) {
      lastChunk = chunk;
      continue;
    }

    // 如果当前块过小，合并到上一个块
    if (chunk.content.length < minSize && !chunk.isLast) {
      lastChunk.content += '\n' + chunk.content;
      lastChunk.endChar = chunk.endChar;
      lastChunk.endLine = chunk.endLine;
    } else {
      // 上一个块已经确定，添加到结果
      if (lastChunk) {
        result.push(lastChunk);
      }
      lastChunk = chunk;
    }
  }

  // 添加最后一块
  if (lastChunk) {
    result.push(lastChunk);
  }

  return result;
}

/**
 * 处理大型文本（自动检测并分块）
 */
export function processLargeText(
  text: string,
  threshold: number = 50000,
  options: Partial<ChunkOptions> = {}
): { isChunked: boolean; result: ChunkResult | null; originalText: string } {
  if (text.length <= threshold) {
    // 不需要分块
    return {
      isChunked: false,
      result: null,
      originalText: text,
    };
  }

  // 需要分块
  const result = splitIntoChunks(text, options);
  return {
    isChunked: true,
    result,
    originalText: text,
  };
}

/**
 * 从分块结果重建文本
 */
export function rebuildTextFromChunks(chunks: TextChunk[]): string {
  return chunks.map(chunk => chunk.content).join('\n');
}
