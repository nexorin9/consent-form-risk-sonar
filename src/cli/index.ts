/**
 * CLI 入口
 * 知情同意书法律风险声纳命令行工具
 */

import { Command } from 'commander';
import { createAnalyzeCommand } from './commands/analyze';
import { createServeCommand } from './commands/serve';
import { createTemplatesCommand } from './commands/templates';
import { createVersionCommand } from './commands/version';
import { CLI_COLORS } from '../types/cli';

/**
 * 创建 CLI 程序
 */
function createCLI(): Command {
  const program = new Command();

  // 设置程序信息
  program
    .name('consent-form-risk-sonar')
    .description(`
${CLI_COLORS.cyan}╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   知情同意书法律风险声纳                                         ║
║   Consent Form Legal Risk Sonar CLI                           ║
║                                                               ║
║   用 NLP + LLM 分析知情同意书文本，                              ║
║   输出法律风险雷达图，定位高风险段落，提供修改建议。               ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝${CLI_COLORS.reset}
`)
    .version('1.0.0', '-v, --version', '显示版本信息')
    .helpOption('-h, --help', '显示帮助信息')
    .addHelpText('after', `
${CLI_COLORS.dim}示例:${CLI_COLORS.reset}
  ${CLI_COLORS.green}consent-form-risk-sonar analyze -i consent.txt${CLI_COLORS.reset}
  ${CLI_COLORS.green}consent-form-risk-sonar analyze -i consent.txt -f json -o report.json${CLI_COLORS.reset}
  ${CLI_COLORS.green}consent-form-risk-sonar analyze -i consent.txt --no-llm${CLI_COLORS.reset}
  ${CLI_COLORS.green}consent-form-risk-sonar templates${CLI_COLORS.reset}
  ${CLI_COLORS.green}consent-form-risk-sonar serve -p 3000${CLI_COLORS.reset}
`)
    .addHelpText('after', `
${CLI_COLORS.dim}文档:${CLI_COLORS.reset}
  https://github.com/example/consent-form-risk-sonar
`);

  // 添加子命令
  program.addCommand(createAnalyzeCommand());
  program.addCommand(createServeCommand());
  program.addCommand(createTemplatesCommand());
  program.addCommand(createVersionCommand());

  return program;
}

// 主入口
const program = createCLI();

program.parse(process.argv);
