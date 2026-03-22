/**
 * serve 命令
 * 启动 API 服务器
 */

import { Command } from 'commander';
import { startServer, gracefulShutdown } from '../../api/server';
import { CLI_COLORS } from '../../types/cli';

interface ServeOptions {
  port: string;
  host: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  cors: boolean;
  corsOrigins: string;
}

/**
 * 创建 serve 命令
 */
export function createServeCommand(): Command {
  const cmd = new Command('serve');
  cmd
    .description('启动 API 服务器')
    .option('-p, --port <number>', '端口号', '3000')
    .option('-h, --host <address>', '主机地址', '0.0.0.0')
    .option('--log-level <level>', '日志级别: debug, info, warn, error', 'info')
    .option('--no-cors', '禁用 CORS')
    .option('--cors-origins <origins>', 'CORS 允许的来源（逗号分隔）', '*')
    .action(async (options: ServeOptions) => {
      await startApiServer(options);
    });

  return cmd;
}

/**
 * 启动 API 服务器
 */
async function startApiServer(options: ServeOptions): Promise<void> {
  const port = parseInt(String(options.port), 10);
  const host = options.host;
  const corsOrigins = options.corsOrigins === '*'
    ? ['*']
    : options.corsOrigins.split(',').map(s => s.trim());

  console.log(`
${CLI_COLORS.cyan}╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   知情同意书法律风险声纳 API 服务                               ║
║   Consent Form Legal Risk Sonar API                            ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝${CLI_COLORS.reset}
  `);

  console.log(`${CLI_COLORS.dim}启动配置:${CLI_COLORS.reset}`);
  console.log(`  ${CLI_COLORS.green}端口:${CLI_COLORS.reset} ${port}`);
  console.log(`  ${CLI_COLORS.green}主机:${CLI_COLORS.reset} ${host}`);
  console.log(`  ${CLI_COLORS.green}CORS:${CLI_COLORS.reset} ${options.cors ? '启用' : '禁用'}`);
  if (options.cors && corsOrigins.length > 0) {
    console.log(`  ${CLI_COLORS.green}允许来源:${CLI_COLORS.reset} ${corsOrigins.join(', ')}`);
  }
  console.log('');

  try {
    const { server } = await startServer(port, host, {
      cors: {
        enabled: options.cors,
        origins: corsOrigins,
      },
    });

    // 优雅关闭处理
    process.on('SIGTERM', () => gracefulShutdown(server));
    process.on('SIGINT', () => gracefulShutdown(server));

  } catch (error) {
    console.error(`${CLI_COLORS.red}启动服务器失败:${CLI_COLORS.reset}`, error);
    process.exit(1);
  }
}
