/**
 * 健康检查路由
 * 提供服务健康状态检查
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { LLMAnalyzer } from '../../core/llm-analyzer';
import type { HealthResponse } from '../../types';

const router = Router();

/** 包信息 */
const PACKAGE_VERSION = '1.0.0';

/**
 * GET /api/health
 * 健康检查
 */
router.get('/health', async (_req: Request, res: Response) => {
  const dependencies: HealthResponse['dependencies'] = {};

  // 检查 LLM 服务状态
  let llmService: HealthResponse['llmService'] = 'unavailable';
  try {
    const llmAnalyzer = new LLMAnalyzer();
    if (llmAnalyzer.isAvailable()) {
      llmService = 'available';
    } else {
      // 检查是否配置了 API key
      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (apiKey && apiKey.length > 0) {
        llmService = 'available';
      } else {
        llmService = 'rate_limited'; // 视为限流/未配置
      }
    }
  } catch {
    llmService = 'unavailable';
  }

  // 评估整体状态
  let status: HealthResponse['status'] = 'healthy';
  if (llmService === 'unavailable') {
    status = 'degraded';
  }

  const healthResponse: HealthResponse = {
    status,
    version: PACKAGE_VERSION,
    llmService,
    dependencies,
  };

  res.status(status === 'healthy' ? 200 : 503).json(healthResponse);
});

/**
 * GET /api/health/live
 * Kubernetes liveness probe
 */
router.get('/health/live', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'alive' });
});

/**
 * GET /api/health/ready
 * Kubernetes readiness probe
 */
router.get('/health/ready', async (_req: Request, res: Response) => {
  // 检查是否准备好接受请求
  // 目前只是简单检查服务是否运行
  res.status(200).json({ status: 'ready' });
});

export default router;
