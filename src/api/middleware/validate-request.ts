/**
 * 请求验证中间件
 * 验证 API 请求的参数和请求体
 */

import type { Request, Response, NextFunction } from 'express';
import type { AnalyzeRequest, BatchAnalyzeRequest } from '../../types';
import { AppError, createApiError } from './error-handler';

/** 验证分析请求 */
export function validateAnalyzeRequest(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const body = req.body as Partial<AnalyzeRequest>;

  // 必须提供 text 或 filePath 之一
  if (!body.text && !body.filePath) {
    throw new AppError(
      'Must provide either "text" or "filePath" in request body',
      400,
      'VALIDATION_ERROR',
      'Request body must contain either text (string) or filePath (string)'
    );
  }

  // 如果提供了 text，必须是字符串且不能为空
  if (body.text !== undefined) {
    if (typeof body.text !== 'string') {
      throw new AppError(
        '"text" must be a string',
        400,
        'VALIDATION_ERROR',
        `Expected string, got ${typeof body.text}`
      );
    }
    if (body.text.trim().length === 0) {
      throw new AppError(
        '"text" cannot be empty',
        400,
        'VALIDATION_ERROR',
        'Text content cannot be empty or whitespace only'
      );
    }
    // 限制文本大小（10MB）
    if (body.text.length > 10 * 1024 * 1024) {
      throw new AppError(
        '"text" exceeds maximum size (10MB)',
        400,
        'VALIDATION_ERROR',
        `Text length: ${body.text.length}, max: ${10 * 1024 * 1024}`
      );
    }
  }

  // 验证 documentType（如果提供）
  if (body.documentType !== undefined) {
    const validTypes = ['surgery', 'anesthesia', 'procedure', 'blood_transfusion', 'experimental', 'other'];
    if (!validTypes.includes(body.documentType)) {
      throw new AppError(
        `"documentType" must be one of: ${validTypes.join(', ')}`,
        400,
        'VALIDATION_ERROR',
        `Invalid documentType: ${body.documentType}`
      );
    }
  }

  // 验证 analysisMode（如果提供）
  if (body.analysisMode !== undefined) {
    const validModes = ['rule_only', 'llm_only', 'hybrid'];
    if (!validModes.includes(body.analysisMode)) {
      throw new AppError(
        `"analysisMode" must be one of: ${validModes.join(', ')}`,
        400,
        'VALIDATION_ERROR',
        `Invalid analysisMode: ${body.analysisMode}`
      );
    }
  }

  // 验证 riskThreshold（如果提供）
  if (body.riskThreshold !== undefined) {
    if (typeof body.riskThreshold !== 'number' || body.riskThreshold < 0 || body.riskThreshold > 100) {
      throw new AppError(
        '"riskThreshold" must be a number between 0 and 100',
        400,
        'VALIDATION_ERROR',
        `Invalid riskThreshold: ${body.riskThreshold}`
      );
    }
  }

  next();
}

/** 验证批量分析请求 */
export function validateBatchAnalyzeRequest(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const body = req.body as Partial<BatchAnalyzeRequest>;

  // 必须提供 filePaths 数组
  if (!body.filePaths) {
    throw new AppError(
      'Must provide "filePaths" array in request body',
      400,
      'VALIDATION_ERROR',
      'Request body must contain filePaths (string[])'
    );
  }

  if (!Array.isArray(body.filePaths)) {
    throw new AppError(
      '"filePaths" must be an array',
      400,
      'VALIDATION_ERROR',
      `Expected string[], got ${typeof body.filePaths}`
    );
  }

  if (body.filePaths.length === 0) {
    throw new AppError(
      '"filePaths" array cannot be empty',
      400,
      'VALIDATION_ERROR',
      'At least one file path is required'
    );
  }

  // 限制批量大小
  if (body.filePaths.length > 100) {
    throw new AppError(
      '"filePaths" array exceeds maximum size (100)',
      400,
      'VALIDATION_ERROR',
      `File count: ${body.filePaths.length}, max: 100`
    );
  }

  // 验证每个元素都是字符串
  for (let i = 0; i < body.filePaths.length; i++) {
    if (typeof body.filePaths[i] !== 'string') {
      throw new AppError(
        `"filePaths[${i}]" must be a string`,
        400,
        'VALIDATION_ERROR',
        `Expected string at index ${i}, got ${typeof body.filePaths[i]}`
      );
    }
  }

  // 验证 analysisMode（如果提供）
  if (body.analysisMode !== undefined) {
    const validModes = ['rule_only', 'llm_only', 'hybrid'];
    if (!validModes.includes(body.analysisMode)) {
      throw new AppError(
        `"analysisMode" must be one of: ${validModes.join(', ')}`,
        400,
        'VALIDATION_ERROR',
        `Invalid analysisMode: ${body.analysisMode}`
      );
    }
  }

  next();
}

/** 验证报告选项 */
export function validateReportOptions(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const { reportOptions } = req.body as { reportOptions?: AnalyzeRequest['reportOptions'] };

  if (reportOptions !== undefined) {
    // 验证 format
    if (reportOptions.format !== undefined) {
      const validFormats = ['json', 'markdown', 'html'];
      if (!validFormats.includes(reportOptions.format)) {
        throw new AppError(
          `"reportOptions.format" must be one of: ${validFormats.join(', ')}`,
          400,
          'VALIDATION_ERROR',
          `Invalid format: ${reportOptions.format}`
        );
      }
    }

    // 验证 language（如果提供）
    if (reportOptions.language !== undefined) {
      const validLanguages = ['zh', 'en'];
      if (!validLanguages.includes(reportOptions.language)) {
        throw new AppError(
          `"reportOptions.language" must be one of: ${validLanguages.join(', ')}`,
          400,
          'VALIDATION_ERROR',
          `Invalid language: ${reportOptions.language}`
        );
      }
    }
  }

  next();
}
