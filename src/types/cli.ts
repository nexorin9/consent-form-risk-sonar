/**
 * CLI 相关类型定义
 */

import type { ReportOptions } from './analysis-result';
import type { ConsentDocumentType } from './consent-form';

/** CLI 全局选项 */
export interface GlobalOptions {
  /** 配置文件路径 */
  config?: string;
  /** 调试模式 */
  debug: boolean;
  /** 安静模式（不输出日志） */
  quiet: boolean;
  /** 输出格式 */
  output?: string;
}

/** analyze 命令选项 */
export interface AnalyzeCommandOptions {
  /** 输入文件路径 */
  input: string;
  /** 输出文件路径 */
  output?: string;
  /** 输出格式 */
  format: 'json' | 'markdown' | 'html';
  /** 跳过 LLM 分析 */
  noLlm: boolean;
  /** 风险阈值 */
  threshold: number;
  /** 文档类型 */
  type?: ConsentDocumentType;
  /** 报告选项 */
  reportOptions?: ReportOptions;
}

/** serve 命令选项 */
export interface ServeCommandOptions {
  /** 端口号 */
  port: number;
  /** 主机地址 */
  host: string;
  /** 日志级别 */
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  /** 启用 CORS */
  cors: boolean;
  /** 允许的来源列表 */
  corsOrigins: string[];
}

/** templates 命令选项 */
export interface TemplatesCommandOptions {
  /** 输出格式 */
  format: 'table' | 'json' | 'markdown';
  /** 文档类型筛选 */
  type?: ConsentDocumentType;
  /** 显示模板路径 */
  showPath: boolean;
}

/** version 命令选项 */
export interface VersionCommandOptions {
  /** 显示详细版本信息 */
  verbose: boolean;
}

/** CLI 命令类型 */
export type CLICommand =
  | { name: 'analyze'; options: AnalyzeCommandOptions }
  | { name: 'serve'; options: ServeCommandOptions }
  | { name: 'templates'; options: TemplatesCommandOptions }
  | { name: 'version'; options: VersionCommandOptions };

/** CLI 输出消息类型 */
export interface CLIMessage {
  /** 消息类型 */
  type: 'info' | 'success' | 'warn' | 'error' | 'debug';
  /** 消息内容 */
  message: string;
  /** 时间戳 */
  timestamp: string;
  /** 额外数据 */
  data?: unknown;
}

/** CLI 分析进度 */
export interface CLIProgress {
  /** 当前阶段 */
  stage: CLIProgressStage;
  /** 进度百分比 */
  percent: number;
  /** 当前步骤 */
  currentStep: string;
  /** 步骤详情 */
  details?: string;
}

/** CLI 进度阶段 */
export type CLIProgressStage =
  | 'parsing'      // 解析文档
  | 'rule_analysis' // 规则分析
  | 'llm_analysis'  // LLM 分析
  | 'scoring'       // 评分
  | 'reporting'     // 生成报告
  | 'completed';    // 完成

/** CLI 帮助信息 */
export interface CLIHelpInfo {
  /** 命令名称 */
  command: string;
  /** 命令描述 */
  description: string;
  /** 使用示例 */
  examples: CLIExample[];
  /** 选项列表 */
  options: CLIOption[];
}

/** CLI 示例 */
export interface CLIExample {
  /** 示例命令 */
  command: string;
  /** 示例描述 */
  description: string;
}

/** CLI 选项 */
export interface CLIOption {
  /** 短选项 */
  short?: string;
  /** 长选项 */
  long: string;
  /** 选项描述 */
  description: string;
  /** 是否必需 */
  required?: boolean;
  /** 默认值 */
  default?: string | boolean | number;
  /** 可选值 */
  choices?: string[];
}

/** 默认 CLI 配置 */
export const DEFAULT_CLI_CONFIG = {
  analyze: {
    format: 'markdown' as const,
    noLlm: false,
    threshold: 0,
  },
  serve: {
    port: 3000,
    host: '0.0.0.0',
    logLevel: 'info' as const,
    cors: true,
    corsOrigins: ['*'],
  },
  templates: {
    format: 'table' as const,
    showPath: false,
  },
  version: {
    verbose: false,
  },
};

/** CLI 配色方案 */
export const CLI_COLORS = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
} as const;

/** CLI 风险等级颜色映射 */
export const RISK_LEVEL_COLORS: Record<string, string> = {
  low: CLI_COLORS.green,
  medium: CLI_COLORS.yellow,
  high: CLI_COLORS.red,
  critical: CLI_COLORS.magenta,
};
