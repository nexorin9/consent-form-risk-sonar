/**
 * 错误处理中间件
 * Express 应用的全局错误处理
 */

import type { Request, Response, NextFunction } from 'express';
import type { ApiError } from '../../types';

/** 自定义应用错误类 */
export class AppError extends Error {
  public statusCode: number;
  public code: string;
  public details?: string;
  public requestId?: string;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = 'INTERNAL_ERROR',
    details?: string
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

/** 创建 API 错误响应 */
export function createApiError(
  code: string,
  message: string,
  details?: string,
  requestId?: string
): ApiError {
  return {
    code,
    message,
    details,
    requestId,
  };
}

/** 错误处理中间件 */
export function errorHandler(
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // 获取请求ID（如果有）
  const requestId = (req.headers['x-request-id'] as string) || undefined;

  // 如果已经发送响应，则不再处理
  if (res.headersSent) {
    return;
  }

  // 判断错误类型
  if (err instanceof AppError) {
    res.status(err.statusCode).json(
      createApiError(err.code, err.message, err.details, requestId)
    );
    return;
  }

  // 处理 JSON 解析错误
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json(
      createApiError(
        'VALIDATION_ERROR',
        'Invalid JSON in request body',
        err.message,
        requestId
      )
    );
    return;
  }

  // 未知错误
  console.error('Unhandled error:', err);
  res.status(500).json(
    createApiError(
      'INTERNAL_ERROR',
      'An unexpected error occurred',
      process.env.NODE_ENV === 'development' ? err.message : undefined,
      requestId
    )
  );
}

/** 404 处理中间件 */
export function notFoundHandler(req: Request, res: Response): void {
  const requestId = (req.headers['x-request-id'] as string) || undefined;

  res.status(404).json(
    createApiError(
      'NOT_FOUND',
      `Route ${req.method} ${req.path} not found`,
      undefined,
      requestId
    )
  );
}

/** 异步处理器包装 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
