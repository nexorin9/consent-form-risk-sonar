/**
 * LLM 风险分析模块
 * 使用 LLM 进行深度语义风险分析
 */

import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';
import type {
  ConsentForm,
  ConsentRisk,
  RiskCategory,
  RiskLevel,
} from '../types';
import {
  generateSystemPrompt,
  generateUserPrompt,
  generateRiskExplanationPrompt,
  generateRemedyPrompt,
  generateFairnessPrompt,
  generateHiddenRiskPrompt,
  parseLLMResponse,
  RISK_CATEGORY_MAP,
  RISK_LEVEL_MAP,
  type LLMAnalysisConfig,
  type RiskAnalysisMode,
  DEFAULT_LLM_CONFIG,
} from '../prompts/consent-risk-prompt';

// 加载环境变量
dotenv.config();

/** LLM 分析器配置 */
export interface LLMAnalyzerConfig {
  /** API 密钥 */
  apiKey?: string;
  /** 模型名称 */
  model?: string;
  /** 最大令牌数 */
  maxTokens?: number;
  /** 分析超时（毫秒） */
  timeout?: number;
  /** 最大重试次数 */
  maxRetries?: number;
  /** 基础重试延迟（毫秒） */
  baseRetryDelay?: number;
  /** 是否使用 mock 模式（无 API 密钥时） */
  mockMode?: boolean;
  /** 分析配置 */
  analysisConfig?: Partial<LLMAnalysisConfig>;
}

/** 默认 LLM 分析器配置 */
export const DEFAULT_LLM_ANALYZER_CONFIG: LLMAnalyzerConfig = {
  model: 'claude-sonnet-4-20250514',
  maxTokens: 4096,
  timeout: 60000,
  maxRetries: 3,
  baseRetryDelay: 1000,
  mockMode: false,
  analysisConfig: {},
};

/** LLM 风险分析结果 */
export interface LLMAnalysisResult {
  /** 分析到的风险列表 */
  risks: ConsentRisk[];
  /** 公平性评分（0-100） */
  fairnessScore?: number;
  /** 公平性分析 */
  fairnessAnalysis?: string;
  /** 隐藏风险列表 */
  hiddenRisks: HiddenRisk[];
  /** 总体建议 */
  overallSuggestions: string[];
  /** 使用的模型 */
  model: string;
  /** 分析耗时（毫秒） */
  durationMs: number;
  /** 是否使用 mock 模式 */
  mockMode: boolean;
}

/** 隐藏风险 */
export interface HiddenRisk {
  /** 描述 */
  description: string;
  /** 位置 */
  location?: string;
  /** 为什么是隐藏风险 */
  reason: string;
  /** 发现难度 */
  discoveryDifficulty: 'easy' | 'medium' | 'hard';
  /** 潜在影响 */
  potentialImpact: string;
  /** 严重程度 */
  severity: RiskLevel;
}

/** LLM 返回的风险数据 */
interface LLMRiskData {
  sectionId: string;
  category: string;
  level: string;
  description: string;
  quote: string;
  location?: {
    lineStart: number;
    lineEnd: number;
    charStart: number;
    charEnd: number;
  };
  explanation?: string;
  suggestion?: string;
}

/** LLM 返回的公平性数据 */
interface LLMFairnessData {
  fairnessScore: number;
  analysis: string;
  issues?: string[];
  recommendations?: string[];
}

/** LLM 返回的隐藏风险数据 */
interface LLMHiddenRiskData {
  description: string;
  location?: string;
  reason: string;
  discoveryDifficulty: 'easy' | 'medium' | 'hard';
  potentialImpact: string;
  severity: string;
}

/** LLM 完整响应 */
interface LLMFullResponse {
  risks: LLMRiskData[];
  fairnessScore?: number;
  fairnessAnalysis?: string;
  hiddenRisks?: LLMHiddenRiskData[];
  overallSuggestions?: string[];
}

/**
 * 生成唯一ID
 */
function generateId(): string {
  return `llm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 指数退避重试
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      // 如果是最后一次尝试，不再重试
      if (attempt === maxRetries - 1) break;

      // 指数退避延迟
      const delay = baseDelay * Math.pow(2, attempt);
      // 添加随机抖动（0-25%）
      const jitter = delay * Math.random() * 0.25;
      await new Promise(resolve => setTimeout(resolve, delay + jitter));
    }
  }

  throw lastError;
}

/**
 * 带超时的 LLM API 调用包装器
 */
async function callLLMWithTimeout(
  fn: () => Promise<string>,
  timeoutMs: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`LLM API 调用超时 (${timeoutMs}ms)`));
    }, timeoutMs);

    fn()
      .then((result) => {
        clearTimeout(timeout);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timeout);
        reject(error);
      });
  });
}

/**
 * 调用 LLM API
 */
async function callLLM(
  systemPrompt: string,
  userPrompt: string,
  config: LLMAnalyzerConfig
): Promise<string> {
  const apiKey = config.apiKey || process.env.ANTHROPIC_API_KEY;

  if (!apiKey || config.mockMode) {
    throw new Error('API key not available or mock mode enabled');
  }

  const client = new Anthropic({
    apiKey,
  });

  const timeout = config.timeout ?? DEFAULT_LLM_ANALYZER_CONFIG.timeout ?? 60000;

  const callApi = async (): Promise<string> => {
    const response = await client.messages.create({
      model: config.model ?? DEFAULT_LLM_ANALYZER_CONFIG.model!,
      max_tokens: config.maxTokens ?? DEFAULT_LLM_ANALYZER_CONFIG.maxTokens!,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    });

    return response.content[0].type === 'text' ? response.content[0].text : '';
  };

  return callLLMWithTimeout(callApi, timeout);
}

/**
 * 创建 LLM 风险分析器
 */
export class LLMAnalyzer {
  private config: LLMAnalyzerConfig;
  private client: Anthropic | null = null;

  constructor(config: Partial<LLMAnalyzerConfig> = {}) {
    this.config = { ...DEFAULT_LLM_ANALYZER_CONFIG, ...config };
    this.initClient();
  }

  /**
   * 初始化 LLM 客户端
   */
  private initClient(): void {
    if (this.config.mockMode) return;

    const apiKey = this.config.apiKey || process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.warn('Warning: No API key provided, running in mock mode');
      this.config.mockMode = true;
      return;
    }

    this.client = new Anthropic({
      apiKey,
      timeout: this.config.timeout,
    });
  }

  /**
   * 更新配置
   */
  public updateConfig(config: Partial<LLMAnalyzerConfig>): void {
    this.config = { ...this.config, ...config };
    this.initClient();
  }

  /**
   * 获取当前配置
   */
  public getConfig(): LLMAnalyzerConfig {
    return { ...this.config };
  }

  /**
   * 检查是否可用（非 mock 模式）
   */
  public isAvailable(): boolean {
    return !this.config.mockMode && !!this.client;
  }

  /**
   * 使用 LLM 分析知情同意书
   */
  public async analyzeWithLLM(
    consentForm: ConsentForm,
    config?: Partial<LLMAnalysisConfig>
  ): Promise<LLMAnalysisResult> {
    const startTime = Date.now();
    const analysisConfig: LLMAnalysisConfig = {
      ...DEFAULT_LLM_CONFIG,
      ...this.config.analysisConfig,
      ...config,
    };

    // Mock 模式返回模拟结果
    if (this.config.mockMode || !this.client) {
      return this.generateMockResult(consentForm, analysisConfig, startTime);
    }

    try {
      const systemPrompt = generateSystemPrompt(analysisConfig);
      const userPrompt = generateUserPrompt(consentForm, analysisConfig);

      const response = await retryWithBackoff(
        () => callLLM(systemPrompt, userPrompt, this.config),
        this.config.maxRetries,
        this.config.baseRetryDelay
      );

      return this.parseResponse(response, analysisConfig, startTime);
    } catch (error) {
      console.error('LLM analysis failed:', error);
      // 返回空结果而不是抛出异常
      return {
        risks: [],
        hiddenRisks: [],
        overallSuggestions: ['LLM analysis failed, please check API configuration'],
        model: this.config.model || 'unknown',
        durationMs: Date.now() - startTime,
        mockMode: false,
      };
    }
  }

  /**
   * 生成风险解释
   */
  public async generateRiskExplanation(
    riskDescription: string,
    riskQuote: string,
    language: 'zh' | 'en' = 'zh'
  ): Promise<{ explanation: string; legalBasis?: string }> {
    if (this.config.mockMode || !this.client) {
      return {
        explanation: `This risk point requires attention: ${riskDescription}`,
        legalBasis: 'Relevant medical malpractice laws and patient rights regulations',
      };
    }

    try {
      const prompt = generateRiskExplanationPrompt(riskDescription, riskQuote, language);
      const response = await retryWithBackoff(
        () => callLLM(generateSystemPrompt({ ...DEFAULT_LLM_CONFIG, language }), prompt, this.config),
        this.config.maxRetries,
        this.config.baseRetryDelay
      );

      const result = parseLLMResponse<{ explanation: string; legalBasis?: string }>(response);
      return result || { explanation: riskDescription };
    } catch (error) {
      console.error('Failed to generate risk explanation:', error);
      return { explanation: riskDescription };
    }
  }

  /**
   * 生成修改建议
   */
  public async suggestRemedies(
    riskDescription: string,
    riskQuote: string,
    language: 'zh' | 'en' = 'zh'
  ): Promise<{ originalText: string; suggestedText: string; reason: string }> {
    if (this.config.mockMode || !this.client) {
      return {
        originalText: riskQuote,
        suggestedText: `[Suggested modification for: ${riskDescription}]`,
        reason: 'Mock suggestion in demo mode',
      };
    }

    try {
      const prompt = generateRemedyPrompt(riskDescription, riskQuote, language);
      const response = await retryWithBackoff(
        () => callLLM(generateSystemPrompt({ ...DEFAULT_LLM_CONFIG, language }), prompt, this.config),
        this.config.maxRetries,
        this.config.baseRetryDelay
      );

      const result = parseLLMResponse<{ originalText: string; suggestedText: string; reason: string }>(response);
      return result || { originalText: riskQuote, suggestedText: riskQuote, reason: 'No suggestion available' };
    } catch (error) {
      console.error('Failed to generate remedy suggestion:', error);
      return { originalText: riskQuote, suggestedText: riskQuote, reason: 'Failed to generate suggestion' };
    }
  }

  /**
   * 评估知情同意书公平性
   */
  public async evaluateConsentFairness(
    consentForm: ConsentForm,
    existingRisks: string[] = [],
    language: 'zh' | 'en' = 'zh'
  ): Promise<{ fairnessScore: number; analysis: string; issues: string[]; recommendations: string[] }> {
    if (this.config.mockMode || !this.client) {
      return {
        fairnessScore: 75,
        analysis: 'Mock fairness analysis - document appears reasonably balanced',
        issues: ['Some terms may benefit from further review'],
        recommendations: ['Consider adding more explicit patient protections'],
      };
    }

    try {
      const prompt = generateFairnessPrompt(consentForm, existingRisks, language);
      const response = await retryWithBackoff(
        () => callLLM(generateSystemPrompt({ ...DEFAULT_LLM_CONFIG, language }), prompt, this.config),
        this.config.maxRetries,
        this.config.baseRetryDelay
      );

      const result = parseLLMResponse<LLMFairnessData>(response);
      if (result) {
        return {
          fairnessScore: result.fairnessScore || 50,
          analysis: result.analysis || '',
          issues: result.issues || [],
          recommendations: result.recommendations || [],
        };
      }
      return { fairnessScore: 50, analysis: 'Unable to parse fairness analysis', issues: [], recommendations: [] };
    } catch (error) {
      console.error('Failed to evaluate fairness:', error);
      return { fairnessScore: 50, analysis: 'Fairness evaluation failed', issues: [], recommendations: [] };
    }
  }

  /**
   * 检测隐藏风险
   */
  public async detectHiddenRisks(
    consentForm: ConsentForm,
    language: 'zh' | 'en' = 'zh'
  ): Promise<HiddenRisk[]> {
    if (this.config.mockMode || !this.client) {
      return [
        {
          description: 'Potential cumulative risk from multiple minor procedures',
          reason: 'Individual risks may seem minor but combined could be significant',
          discoveryDifficulty: 'hard',
          potentialImpact: 'Patient may not fully understand total risk exposure',
          severity: 'medium',
        },
      ];
    }

    try {
      const prompt = generateHiddenRiskPrompt(consentForm, language);
      const response = await retryWithBackoff(
        () => callLLM(generateSystemPrompt({ ...DEFAULT_LLM_CONFIG, language }), prompt, this.config),
        this.config.maxRetries,
        this.config.baseRetryDelay
      );

      const result = parseLLMResponse<{ hiddenRisks: LLMHiddenRiskData[] }>(response);
      if (result && result.hiddenRisks) {
        return result.hiddenRisks.map((hr, index) => ({
          description: hr.description,
          location: hr.location,
          reason: hr.reason,
          discoveryDifficulty: hr.discoveryDifficulty || 'medium',
          potentialImpact: hr.potentialImpact,
          severity: RISK_LEVEL_MAP[hr.severity] || 'medium',
        }));
      }
      return [];
    } catch (error) {
      console.error('Failed to detect hidden risks:', error);
      return [];
    }
  }

  /**
   * 解析 LLM 响应
   */
  private parseResponse(
    response: string,
    config: LLMAnalysisConfig,
    startTime: number
  ): LLMAnalysisResult {
    const parsed = parseLLMResponse<LLMFullResponse>(response);

    if (!parsed) {
      return {
        risks: [],
        hiddenRisks: [],
        overallSuggestions: ['Failed to parse LLM response'],
        model: this.config.model || 'unknown',
        durationMs: Date.now() - startTime,
        mockMode: false,
      };
    }

    // 转换风险数据
    const risks: ConsentRisk[] = (parsed.risks || []).map((r, index) => ({
      id: generateId(),
      sectionId: r.sectionId || `llm_risk_${index}`,
      category: this.mapCategory(r.category),
      level: RISK_LEVEL_MAP[r.level] || 'medium',
      description: r.description || '',
      quote: r.quote || '',
      location: r.location || { lineStart: 0, lineEnd: 0, charStart: 0, charEnd: 0 },
      suggestion: r.suggestion,
    }));

    // 转换隐藏风险
    const hiddenRisks: HiddenRisk[] = (parsed.hiddenRisks || []).map(hr => ({
      description: hr.description,
      location: hr.location,
      reason: hr.reason,
      discoveryDifficulty: hr.discoveryDifficulty || 'medium',
      potentialImpact: hr.potentialImpact,
      severity: RISK_LEVEL_MAP[hr.severity] || 'medium',
    }));

    return {
      risks,
      fairnessScore: parsed.fairnessScore,
      fairnessAnalysis: parsed.fairnessAnalysis,
      hiddenRisks,
      overallSuggestions: parsed.overallSuggestions || [],
      model: this.config.model || 'unknown',
      durationMs: Date.now() - startTime,
      mockMode: false,
    };
  }

  /**
   * 映射风险类别
   */
  private mapCategory(category: string): RiskCategory {
    return RISK_CATEGORY_MAP[category] as RiskCategory || 'hidden_risk';
  }

  /**
   * 生成 Mock 结果
   */
  private generateMockResult(
    consentForm: ConsentForm,
    config: LLMAnalysisConfig,
    startTime: number
  ): LLMAnalysisResult {
    const mockRisks: ConsentRisk[] = [
      {
        id: generateId(),
        sectionId: consentForm.sections[0]?.id || 'section_1',
        category: 'vague_language',
        level: 'medium',
        description: '检测到模糊表述：使用"必要时"等不确定措辞',
        quote: '必要时，医生有权采取相应措施',
        location: { lineStart: 1, lineEnd: 1, charStart: 0, charEnd: 20 },
        suggestion: '建议明确"必要时"的具体情形',
      },
    ];

    const mockHiddenRisks: HiddenRisk[] = [
      {
        description: '潜在的累积风险',
        reason: '多个小风险组合可能产生重大影响',
        discoveryDifficulty: 'hard',
        potentialImpact: '患者可能不完全理解总体风险暴露',
        severity: 'medium',
      },
    ];

    return {
      risks: config.includeFairness ? mockRisks : [],
      fairnessScore: config.includeFairness ? 72 : undefined,
      fairnessAnalysis: config.includeFairness ? 'Mock 公平性分析 - 文档整体较为平衡' : undefined,
      hiddenRisks: config.includeHiddenRisks ? mockHiddenRisks : [],
      overallSuggestions: ['这是 Mock 模式的建议，请配置真实 API 密钥以获取实际分析'],
      model: this.config.model || 'mock',
      durationMs: Date.now() - startTime,
      mockMode: true,
    };
  }
}

/**
 * 创建 LLM 分析器实例（便捷函数）
 */
export function createLLMAnalyzer(config?: Partial<LLMAnalyzerConfig>): LLMAnalyzer {
  return new LLMAnalyzer(config);
}

/**
 * 默认导出的 LLM 分析器实例
 */
export const defaultLLMAnalyzer = new LLMAnalyzer();
