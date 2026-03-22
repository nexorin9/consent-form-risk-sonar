/**
 * 配置管理系统
 * 支持配置文件、命令行参数、环境变量三层配置
 */

import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { RuleEngineConfig, DEFAULT_CONFIG as DEFAULT_RULE_ENGINE_CONFIG } from '../core/rule-engine';
import type { LLMAnalyzerConfig } from '../core/llm-analyzer';

// 加载环境变量
dotenv.config();

// ============================================================
// 配置类型定义
// ============================================================

/** 风险阈值配置 */
export interface RiskThresholdConfig {
  low: number;
  medium: number;
  high: number;
  critical: number;
}

/** LLM API 配置 */
export interface LLMConfig {
  apiKey?: string;
  model: string;
  maxTokens: number;
  timeout: number;
  maxRetries: number;
  baseRetryDelay: number;
  mockMode: boolean;
}

/** 自定义规则配置 */
export interface CustomRulesConfig {
  /** 启用的规则类别 */
  enabledCategories: string[];
  /** 自定义风险短语 */
  customRiskPhrases?: Array<{
    phrase: string;
    category: string;
    level: string;
    description: string;
    suggestion?: string;
    legalBasis?: string;
  }>;
  /** 排除的短语（不视为风险） */
  excludedPhrases?: string[];
}

/** 分析配置 */
export interface AnalysisConfig {
  /** 是否启用 LLM 分析 */
  enableLLM: boolean;
  /** 是否启用规则引擎 */
  enableRuleEngine: boolean;
  /** 是否启用相似度检测 */
  enableSimilarity: boolean;
  /** 是否启用高亮定位 */
  enableHighlighter: boolean;
  /** 是否生成 HTML 报告 */
  generateHTML: boolean;
  /** 是否生成 Markdown 报告 */
  generateMarkdown: boolean;
  /** 是否生成 JSON 报告 */
  generateJSON: boolean;
}

/** 服务器配置 */
export interface ServerConfig {
  port: number;
  host: string;
  corsEnabled: boolean;
  corsOrigins: string[];
  maxBodySize: string;
  enableCompression: boolean;
}

/** CLI 配置 */
export interface CLIConfig {
  defaultInputFormat: 'txt' | 'html' | 'json';
  defaultOutputFormat: 'json' | 'markdown' | 'html';
  defaultOutputPath?: string;
  verbose: boolean;
  quiet: boolean;
}

/** 完整应用配置 */
export interface AppConfig {
  /** 应用名称 */
  appName: string;
  /** 应用版本 */
  version: string;
  /** 环境模式 */
  mode: 'development' | 'production' | 'test';
  /** 风险阈值 */
  riskThresholds: RiskThresholdConfig;
  /** LLM 配置 */
  llm: LLMConfig;
  /** 自定义规则 */
  customRules: CustomRulesConfig;
  /** 分析配置 */
  analysis: AnalysisConfig;
  /** 服务器配置 */
  server: ServerConfig;
  /** CLI 配置 */
  cli: CLIConfig;
  /** 规则引擎配置 */
  ruleEngine: RuleEngineConfig;
  /** 调试模式 */
  debug: boolean;
  /** 日志级别 */
  logLevel: 'error' | 'warn' | 'info' | 'debug';
}

// ============================================================
// 默认配置
// ============================================================

/** 默认风险阈值 */
const DEFAULT_RISK_THRESHOLDS: RiskThresholdConfig = {
  low: 25,
  medium: 50,
  high: 75,
  critical: 90,
};

/** 默认 LLM 配置 */
const DEFAULT_LLM_CONFIG: LLMConfig = {
  model: 'claude-sonnet-4-20250514',
  maxTokens: 4096,
  timeout: 60000,
  maxRetries: 3,
  baseRetryDelay: 1000,
  mockMode: false,
};

/** 默认分析配置 */
const DEFAULT_ANALYSIS_CONFIG: AnalysisConfig = {
  enableLLM: true,
  enableRuleEngine: true,
  enableSimilarity: true,
  enableHighlighter: true,
  generateHTML: true,
  generateMarkdown: true,
  generateJSON: true,
};

/** 默认服务器配置 */
const DEFAULT_SERVER_CONFIG: ServerConfig = {
  port: 3000,
  host: '0.0.0.0',
  corsEnabled: true,
  corsOrigins: ['http://localhost:3000', 'http://localhost:8080'],
  maxBodySize: '10mb',
  enableCompression: true,
};

/** 默认 CLI 配置 */
const DEFAULT_CLI_CONFIG: CLIConfig = {
  defaultInputFormat: 'txt',
  defaultOutputFormat: 'json',
  verbose: false,
  quiet: false,
};

/** 默认自定义规则配置 */
const DEFAULT_CUSTOM_RULES_CONFIG: CustomRulesConfig = {
  enabledCategories: [
    'vague_language',
    'unilateral_terms',
    'missing_disclosure',
    'illegal_terms',
    'format_issues',
    'completeness',
    'unfair_terms',
    'hidden_risk',
  ],
};

/** 默认应用配置 */
export const DEFAULT_APP_CONFIG: AppConfig = {
  appName: 'consent-form-risk-sonar',
  version: '1.0.0',
  mode: 'development',
  riskThresholds: DEFAULT_RISK_THRESHOLDS,
  llm: DEFAULT_LLM_CONFIG,
  customRules: DEFAULT_CUSTOM_RULES_CONFIG,
  analysis: DEFAULT_ANALYSIS_CONFIG,
  server: DEFAULT_SERVER_CONFIG,
  cli: DEFAULT_CLI_CONFIG,
  ruleEngine: DEFAULT_RULE_ENGINE_CONFIG,
  debug: false,
  logLevel: 'info',
};

// ============================================================
// 配置加载器
// ============================================================

/** 配置加载器选项 */
export interface ConfigLoaderOptions {
  /** 配置文件路径 */
  configPath?: string;
  /** 是否允许缺失配置文件（使用默认配置） */
  allowMissingConfig?: boolean;
  /** 环境名称 */
  env?: 'development' | 'production' | 'test';
}

// 存储已加载的配置
let cachedConfig: AppConfig | null = null;

/**
 * 深度合并两个对象
 */
function deepMerge(
  target: Record<string, unknown>,
  source: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...target };

  for (const key of Object.keys(source)) {
    const sourceValue = source[key];
    const targetValue = target[key];

    if (
      sourceValue !== undefined &&
      targetValue !== undefined &&
      typeof sourceValue === 'object' &&
      typeof targetValue === 'object' &&
      !Array.isArray(sourceValue) &&
      !Array.isArray(targetValue) &&
      sourceValue !== null &&
      targetValue !== null
    ) {
      result[key] = deepMerge(targetValue as Record<string, unknown>, sourceValue as Record<string, unknown>);
    } else if (sourceValue !== undefined) {
      result[key] = sourceValue;
    }
  }

  return result;
}

/**
 * 将配置对象转换为 AppConfig（带类型断言）
 */
function toAppConfig(config: Record<string, unknown>): AppConfig {
  return config as unknown as AppConfig;
}

/**
 * 从环境变量加载配置覆盖
 */
function applyEnvOverrides(config: AppConfig): AppConfig {
  // LLM 配置覆盖
  if (process.env.ANTHROPIC_API_KEY) {
    config.llm.apiKey = process.env.ANTHROPIC_API_KEY;
  }
  if (process.env.LLM_MODEL) {
    config.llm.model = process.env.LLM_MODEL;
  }
  if (process.env.LLM_TIMEOUT) {
    config.llm.timeout = parseInt(process.env.LLM_TIMEOUT, 10);
  }
  if (process.env.LLM_MAX_RETRIES) {
    config.llm.maxRetries = parseInt(process.env.LLM_MAX_RETRIES, 10);
  }
  if (process.env.LLM_MOCK_MODE === 'true') {
    config.llm.mockMode = true;
  }

  // 服务器配置覆盖
  if (process.env.PORT) {
    config.server.port = parseInt(process.env.PORT, 10);
  }
  if (process.env.HOST) {
    config.server.host = process.env.HOST;
  }
  if (process.env.CORS_ENABLED === 'false') {
    config.server.corsEnabled = false;
  }
  if (process.env.CORS_ORIGINS) {
    config.server.corsOrigins = process.env.CORS_ORIGINS.split(',');
  }

  // 风险阈值覆盖
  if (process.env.RISK_THRESHOLD_LOW) {
    config.riskThresholds.low = parseInt(process.env.RISK_THRESHOLD_LOW, 10);
  }
  if (process.env.RISK_THRESHOLD_MEDIUM) {
    config.riskThresholds.medium = parseInt(process.env.RISK_THRESHOLD_MEDIUM, 10);
  }
  if (process.env.RISK_THRESHOLD_HIGH) {
    config.riskThresholds.high = parseInt(process.env.RISK_THRESHOLD_HIGH, 10);
  }
  if (process.env.RISK_THRESHOLD_CRITICAL) {
    config.riskThresholds.critical = parseInt(process.env.RISK_THRESHOLD_CRITICAL, 10);
  }

  // 规则引擎配置覆盖
  if (process.env.ENABLE_VAGUE_PHRASES === 'false') {
    config.ruleEngine.enableVaguePhrases = false;
  }
  if (process.env.ENABLE_ONE_SIDED_TERMS === 'false') {
    config.ruleEngine.enableOneSidedTerms = false;
  }
  if (process.env.ENABLE_ILLEGAL_TERMS === 'false') {
    config.ruleEngine.enableIllegalTerms = false;
  }
  if (process.env.ENABLE_COMPLETENESS === 'false') {
    config.ruleEngine.enableCompleteness = false;
  }
  if (process.env.ENABLE_FORMAT_COMPLIANCE === 'false') {
    config.ruleEngine.enableFormatCompliance = false;
  }
  if (process.env.ENABLE_MISSING_DISCLOSURE === 'false') {
    config.ruleEngine.enableMissingDisclosure = false;
  }

  // 分析配置覆盖
  if (process.env.ENABLE_LLM === 'false') {
    config.analysis.enableLLM = false;
  }
  if (process.env.ENABLE_RULE_ENGINE === 'false') {
    config.analysis.enableRuleEngine = false;
  }
  if (process.env.ENABLE_SIMILARITY === 'false') {
    config.analysis.enableSimilarity = false;
  }

  // 调试和日志覆盖
  if (process.env.DEBUG === 'true') {
    config.debug = true;
    config.logLevel = 'debug';
  }
  if (process.env.LOG_LEVEL) {
    config.logLevel = process.env.LOG_LEVEL as AppConfig['logLevel'];
  }

  // 模式覆盖
  if (process.env.NODE_ENV) {
    config.mode = process.env.NODE_ENV as AppConfig['mode'];
  }

  return config;
}

/**
 * 验证配置有效性
 */
export function validateConfig(config: AppConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 验证风险阈值（必须递增）
  const { low, medium, high, critical } = config.riskThresholds;
  if (low >= medium) {
    errors.push(`Risk threshold 'low' (${low}) must be less than 'medium' (${medium})`);
  }
  if (medium >= high) {
    errors.push(`Risk threshold 'medium' (${medium}) must be less than 'high' (${high})`);
  }
  if (high >= critical) {
    errors.push(`Risk threshold 'high' (${high}) must be less than 'critical' (${critical})`);
  }

  // 验证阈值范围
  if (low < 0 || low > 100 || medium < 0 || medium > 100 || high < 0 || high > 100 || critical < 0 || critical > 100) {
    errors.push('Risk thresholds must be between 0 and 100');
  }

  // 验证 LLM 配置
  if (config.llm.timeout < 1000) {
    errors.push('LLM timeout must be at least 1000ms');
  }
  if (config.llm.maxRetries < 0) {
    errors.push('LLM max retries must be non-negative');
  }
  if (config.llm.maxTokens < 100) {
    errors.push('LLM max tokens must be at least 100');
  }

  // 验证服务器配置
  if (config.server.port < 1 || config.server.port > 65535) {
    errors.push('Server port must be between 1 and 65535');
  }

  // 验证自定义规则
  if (config.customRules.enabledCategories.length === 0) {
    errors.push('At least one rule category must be enabled');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 加载配置文件
 */
export function loadConfigFile(configPath: string): Partial<AppConfig> | null {
  try {
    const absolutePath = path.resolve(configPath);

    if (!fs.existsSync(absolutePath)) {
      return null;
    }

    const content = fs.readFileSync(absolutePath, 'utf-8');
    const config = JSON.parse(content) as Partial<AppConfig>;

    return config;
  } catch (error) {
    console.error(`Failed to load config from ${configPath}:`, error);
    return null;
  }
}

/**
 * 加载配置
 */
export function loadConfig(options: ConfigLoaderOptions = {}): AppConfig {
  const {
    configPath,
    allowMissingConfig = true,
    env = process.env.NODE_ENV as AppConfig['mode'] || 'development',
  } = options;

  // 如果有缓存，直接返回
  if (cachedConfig) {
    return cachedConfig;
  }

  // 确定配置文件路径
  const defaultConfigPaths = [
    'config.json',
    'config.development.json',
    'config.production.json',
    'config.test.json',
  ];

  const configFilePath = configPath || defaultConfigPaths.find(p => fs.existsSync(path.resolve(p)));

  // 加载配置文件
  let fileConfig: Partial<AppConfig> = {};
  if (configFilePath) {
    const loaded = loadConfigFile(configFilePath);
    if (loaded) {
      fileConfig = loaded;
    } else if (!allowMissingConfig) {
      throw new Error(`Configuration file not found: ${configFilePath}`);
    }
  } else if (!allowMissingConfig) {
    throw new Error('No configuration file found');
  }

  // 合并配置：默认配置 <- 文件配置 <- 环境变量覆盖
  let merged = deepMerge(DEFAULT_APP_CONFIG as unknown as Record<string, unknown>, fileConfig as Record<string, unknown>);
  let config = applyEnvOverrides(toAppConfig(merged));

  // 设置环境
  config.mode = env;

  // 验证配置
  const validation = validateConfig(config);
  if (!validation.valid) {
    console.warn('Configuration validation warnings:', validation.errors);
  }

  // 缓存配置
  cachedConfig = config;

  return config;
}

/**
 * 重新加载配置（清除缓存）
 */
export function reloadConfig(options: ConfigLoaderOptions = {}): AppConfig {
  cachedConfig = null;
  return loadConfig(options);
}

/**
 * 获取当前配置（必须先调用 loadConfig）
 */
export function getConfig(): AppConfig {
  if (!cachedConfig) {
    return loadConfig();
  }
  return cachedConfig;
}

// ============================================================
// 配置访问便捷函数
// ============================================================

/**
 * 获取风险阈值配置
 */
export function getRiskThresholds(): RiskThresholdConfig {
  return getConfig().riskThresholds;
}

/**
 * 获取 LLM API 配置
 */
export function getLLMConfig(): LLMConfig {
  return getConfig().llm;
}

/**
 * 获取 LLM 分析器配置（用于 RuleEngine 等组件）
 */
export function getLLMAnalyzerConfig(): Partial<LLMAnalyzerConfig> {
  const llmConfig = getLLMConfig();
  return {
    apiKey: llmConfig.apiKey,
    model: llmConfig.model,
    maxTokens: llmConfig.maxTokens,
    timeout: llmConfig.timeout,
    maxRetries: llmConfig.maxRetries,
    baseRetryDelay: llmConfig.baseRetryDelay,
    mockMode: llmConfig.mockMode,
  };
}

/**
 * 获取自定义规则配置
 */
export function getCustomRules(): CustomRulesConfig {
  return getConfig().customRules;
}

/**
 * 获取分析配置
 */
export function getAnalysisConfig(): AnalysisConfig {
  return getConfig().analysis;
}

/**
 * 获取服务器配置
 */
export function getServerConfig(): ServerConfig {
  return getConfig().server;
}

/**
 * 获取 CLI 配置
 */
export function getCLIConfig(): CLIConfig {
  return getConfig().cli;
}

/**
 * 获取规则引擎配置
 */
export function getRuleEngineConfig(): RuleEngineConfig {
  return getConfig().ruleEngine;
}

/**
 * 检查是否启用 LLM
 */
export function isLLMEnabled(): boolean {
  return getConfig().analysis.enableLLM && !getConfig().llm.mockMode;
}

/**
 * 检查是否处于调试模式
 */
export function isDebugMode(): boolean {
  return getConfig().debug;
}

/**
 * 获取日志级别
 */
export function getLogLevel(): AppConfig['logLevel'] {
  return getConfig().logLevel;
}

// ============================================================
// 配置重置（用于测试）
// ============================================================

/**
 * 重置配置缓存（用于测试）
 */
export function resetConfig(): void {
  cachedConfig = null;
}

// ============================================================
// 配置导出（用于配置文件生成）
// ============================================================

/**
 * 导出默认配置为 JSON 字符串
 */
export function exportDefaultConfig(): string {
  return JSON.stringify(DEFAULT_APP_CONFIG, null, 2);
}

/**
 * 导出配置示例（不含敏感信息）
 */
export function exportExampleConfig(): AppConfig {
  const config: AppConfig = JSON.parse(JSON.stringify(DEFAULT_APP_CONFIG));
  // 清除敏感信息
  config.llm = { ...config.llm, apiKey: undefined };
  return config;
}

export default {
  loadConfig,
  reloadConfig,
  getConfig,
  validateConfig,
  getRiskThresholds,
  getLLMConfig,
  getLLMAnalyzerConfig,
  getCustomRules,
  getAnalysisConfig,
  getServerConfig,
  getCLIConfig,
  getRuleEngineConfig,
  isLLMEnabled,
  isDebugMode,
  getLogLevel,
  resetConfig,
  exportDefaultConfig,
  exportExampleConfig,
};
