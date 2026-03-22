/**
 * version 命令
 * 显示版本信息
 */

import { Command } from 'commander';
import { CLI_COLORS } from '../../types/cli';

interface VersionOptions {
  verbose: boolean;
}

/**
 * 创建 version 命令
 */
export function createVersionCommand(): Command {
  const cmd = new Command('version');
  cmd
    .description('显示版本信息')
    .option('-v, --verbose', '显示详细版本信息', false)
    .action(async (options: VersionOptions) => {
      await showVersion(options.verbose);
    });

  return cmd;
}

/**
 * 显示版本信息
 */
async function showVersion(verbose: boolean): Promise<void> {
   
  const packageJson = require('../../../package.json') as { version?: string; name?: string } | null;
  const version = packageJson?.version || '1.0.0';
  const name = packageJson?.name || 'consent-form-risk-sonar';

  console.log(`
${CLI_COLORS.cyan}╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   ${CLI_COLORS.white}知情同意书法律风险声纳 CLI${CLI_COLORS.cyan}                            ║
║   ${CLI_COLORS.white}Consent Form Legal Risk Sonar${CLI_COLORS.cyan}                       ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝${CLI_COLORS.reset}

  ${CLI_COLORS.bright}${CLI_COLORS.green}${name}${CLI_COLORS.reset} ${CLI_COLORS.dim}v${version}${CLI_COLORS.reset}
`);

  if (verbose) {
    console.log(`${CLI_COLORS.dim}详细版本信息:${CLI_COLORS.reset}`);
    console.log(`  Node.js: ${process.version}`);
    console.log(`  Platform: ${process.platform} ${process.arch}`);
    console.log(`  TypeScript: ${getTypeScriptVersion()}`);
    console.log(`  Executable: ${process.execPath}`);
  }
}

/**
 * 获取 TypeScript 版本
 */
function getTypeScriptVersion(): string {
  try {
     
    const ts = require('typescript');
    return ts.version;
  } catch {
    return 'unknown';
  }
}
