/**
 * Express REST API 服务器入口
 * 知情同意书法律风险声纳 API 服务
 */

import express, { type Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';

// 加载环境变量
dotenv.config();

// 导入路由
import consentRoutes from './routes/consent.routes';
import healthRoutes from './routes/health.routes';

// 导入中间件
import { errorHandler, notFoundHandler } from './middleware/error-handler';

// 导入类型
import type { ApiRouteConfig } from '../types';

// 服务器状态
let isShuttingDown = false;

// 默认 API 配置
const DEFAULT_API_CONFIG: ApiRouteConfig = {
  prefix: '/api',
  timeoutMs: 60000,
  maxBodySize: '10mb',
  cors: {
    enabled: true,
    origins: ['*'],
  },
};

/**
 * 创建 Express 应用
 */
export function createApp(config: Partial<ApiRouteConfig> = {}): Express {
  const appConfig = { ...DEFAULT_API_CONFIG, ...config };
  const app = express();

  // 基础中间件
  app.use(express.json({ limit: appConfig.maxBodySize }));
  app.use(express.urlencoded({ extended: true, limit: appConfig.maxBodySize }));

  // CORS 配置
  if (appConfig.cors.enabled) {
    app.use(cors({
      origin: appConfig.cors.origins,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
      credentials: true,
    }));
  }

  // 请求 ID 中间件
  app.use((req, _res, next) => {
    const requestId = req.headers['x-request-id'] as string ||
      `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    req.headers['x-request-id'] = requestId;
    next();
  });

  // 请求日志中间件
  app.use((req, _res, next) => {
    const start = Date.now();
    _res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - ${_res.statusCode} (${duration}ms)`);
    });
    next();
  });

  // 关闭状态检查中间件
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (isShuttingDown) {
      res.status(503).json({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: '服务正在关闭中，请稍后重试',
          details: 'Server is shutting down. Please retry after a few seconds.',
        },
      });
      return;
    }
    next();
  });

  // 健康检查路由（无需前缀）
  app.use(appConfig.prefix, healthRoutes);

  // API 路由
  app.use(appConfig.prefix, consentRoutes);

  // 404 处理
  app.use(notFoundHandler);

  // 错误处理
  app.use(errorHandler);

  return app;
}

/**
 * 启动服务器
 */
export async function startServer(
  port: number = 3000,
  host: string = '0.0.0.0',
  config: Partial<ApiRouteConfig> = {}
): Promise<{ app: Express; server: ReturnType<typeof import('http').createServer> }> {
  const mergedConfig = { ...DEFAULT_API_CONFIG, ...config };
  const app = createApp(config);

  return new Promise((resolve, reject) => {
    try {
      const server = app.listen(port, host, () => {
        console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║   知情同意书法律风险声纳 API 服务                            ║
║   Consent Form Legal Risk Sonar API                        ║
║                                                            ║
║   Server running at: http://${host}:${port}                  ║
║   API prefix: ${mergedConfig.prefix}                             ║
║                                                            ║
║   Endpoints:                                               ║
║   - POST ${mergedConfig.prefix}/analyze        分析知情同意书            ║
║   - POST ${mergedConfig.prefix}/analyze/batch  批量分析             ║
║   - GET  ${mergedConfig.prefix}/templates       获取模板列表          ║
║   - GET  ${mergedConfig.prefix}/health          健康检查            ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
        `);
        resolve({ app, server });
      });

      // 超时配置
      server.timeout = config.timeoutMs || DEFAULT_API_CONFIG.timeoutMs;

      // 错误处理
      server.on('error', (error: NodeJS.ErrnoException) => {
        if (error.code === 'EADDRINUSE') {
          console.error(`Port ${port} is already in use`);
        } else {
          console.error('Server error:', error);
        }
        reject(error);
      });
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * 优雅关闭
 */
export function gracefulShutdown(server: ReturnType<typeof import('http').createServer>): void {
  if (isShuttingDown) {
    console.log('Shutdown already in progress...');
    return;
  }

  isShuttingDown = true;
  console.log('\n========================================');
  console.log('收到关闭信号，开始优雅关闭...');
  console.log('========================================\n');

  // 第一步：停止接受新请求
  server.close((err) => {
    if (err) {
      console.error('Error closing server:', err);
    }
    console.log('✓ HTTP 服务器已关闭，不再接受新请求');
  });

  // 第二步：等待现有请求完成（最多 30 秒）
  const gracefulTimeout = setTimeout(() => {
    console.log('\n⚠ 优雅关闭超时，强制退出...');
    process.exit(1);
  }, 30000);

  gracefulTimeout.unref();

  // 第三步：清理资源
  const cleanup = async () => {
    try {
      // 清空分析缓存
      const { clearAnalysisCache } = await import('../utils/cache');
      clearAnalysisCache();
      console.log('✓ 分析缓存已清空');

      // 取消等待中的任务
      const { getConcurrencyController } = await import('../utils/concurrency');
      const controller = getConcurrencyController();
      const cancelled = controller.cancelQueued();
      if (cancelled > 0) {
        console.log(`✓ 已取消 ${cancelled} 个等待中的任务`);
      }

      console.log('\n========================================');
      console.log('优雅关闭完成');
      console.log('========================================\n');
      process.exit(0);
    } catch (error) {
      console.error('清理资源时出错:', error);
      process.exit(1);
    }
  };

  // 等待一段时间后清理资源
  setTimeout(cleanup, 5000);
}

/**
 * 检查服务器是否正在关闭
 */
export function isServerShuttingDown(): boolean {
  return isShuttingDown;
}

// 主入口
if (require.main === module) {
  const port = parseInt(process.env.PORT || '3000', 10);
  const host = process.env.HOST || '0.0.0.0';

  startServer(port, host)
    .then(({ server }) => {
      // 优雅关闭处理
      process.on('SIGTERM', () => gracefulShutdown(server));
      process.on('SIGINT', () => gracefulShutdown(server));
    })
    .catch((error) => {
      console.error('Failed to start server:', error);
      process.exit(1);
    });
}
