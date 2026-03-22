/**
 * 分析结果相关类型定义
 */

import type { ConsentForm, ConsentRisk, RiskLevel } from './consent-form';
import type { RiskDimension, DimensionScore } from './risk-indicator';

/** 完整分析结果 */
export interface AnalysisResult {
  /** 结果ID */
  id: string;
  /** 原始知情同意书 */
  consentForm: ConsentForm;
  /** 分析时间戳 */
  analyzedAt: string;
  /** 分析耗时（毫秒） */
  analysisDurationMs: number;
  /** 分析模式 */
  analysisMode: AnalysisMode;
  /** 风险评分结果 */
  riskScores: RiskScores;
  /** 检测到的风险列表 */
  risks: ConsentRisk[];
  /** 风险高亮列表 */
  highlights: RiskHighlight[];
  /** 雷达图数据 */
  radarChartData: RadarChartData;
  /** 总体建议 */
  suggestions: OverallSuggestion[];
  /** 分析元数据 */
  metadata: AnalysisMetadata;
}

/** 分析模式 */
export type AnalysisMode =
  | 'rule_only'    // 仅规则引擎
  | 'llm_only'     // 仅 LLM 分析
  | 'hybrid';      // 混合模式（规则 + LLM）

/** 风险评分结果 */
export interface RiskScores {
  /** 各维度评分 */
  dimensions: DimensionScore[];
  /** 综合风险评分 (0-100) */
  overall: number;
  /** 风险等级 */
  level: RiskLevel;
  /** 雷达图数据（用于兼容） */
  radar: RadarChartData;
}

/** 雷达图数据 */
export interface RadarChartData {
  /** 雷达图维度 */
  dimensions: RadarDimension[];
  /** 最大值 */
  maxValue: number;
  /** 数据项 */
  indicators: RadarIndicator[];
}

/** 雷达图维度 */
export interface RadarDimension {
  /** 维度ID */
  id: RiskDimension;
  /** 维度名称 */
  name: string;
  /** 中文名称 */
  nameZh: string;
  /** 当前值 */
  value: number;
}

/** 雷达图指标项 */
export interface RadarIndicator {
  /** 指标名称 */
  name: string;
  /** 值列表 */
  values: number[];
}

/** 风险高亮 */
export interface RiskHighlight {
  /** 高亮ID */
  id: string;
  /** 关联的风险ID */
  riskId: string;
  /** 高亮类型 */
  type: HighlightType;
  /** 高亮文本 */
  text: string;
  /** 位置信息 */
  location: HighlightLocation;
  /** 样式类名 */
  cssClass: string;
  /** 悬停提示 */
  tooltip?: string;
}

/** 高亮类型 */
export type HighlightType =
  | 'underline'   // 下划线
  | 'background'  // 背景色
  | 'border'      // 边框
  | 'tag';        // 标签

/** 高亮位置 */
export interface HighlightLocation {
  /** 段落ID */
  sectionId: string;
  /** 起始行 */
  lineStart: number;
  /** 结束行 */
  lineEnd: number;
  /** 起始字符 */
  charStart: number;
  /** 结束字符 */
  charEnd: number;
}

/** 总体建议 */
export interface OverallSuggestion {
  /** 建议类型 */
  type: SuggestionType;
  /** 建议内容 */
  content: string;
  /** 优先级 */
  priority: number;
  /** 关联的风险ID列表 */
  relatedRiskIds: string[];
}

/** 建议类型 */
export type SuggestionType =
  | 'critical_fix'   // 必须修复
  | 'improvement'    // 建议改进
  | 'review'         // 需人工复核
  | 'optimization';  // 优化建议

/** 分析元数据 */
export interface AnalysisMetadata {
  /** 规则引擎版本 */
  ruleEngineVersion: string;
  /** LLM 模型（如使用） */
  llmModel?: string;
  /** LLM 调用次数 */
  llmCalls?: number;
  /** 使用的规则数量 */
  rulesApplied: number;
  /** 分析来源 */
  source: 'cli' | 'api' | 'web';
}

/** 报告生成选项 */
export interface ReportOptions {
  /** 报告格式 */
  format: 'json' | 'markdown' | 'html';
  /** 是否包含雷达图数据 */
  includeRadarChart?: boolean;
  /** 是否包含高亮文本 */
  includeHighlights?: boolean;
  /** 是否包含修改建议 */
  includeSuggestions?: boolean;
  /** 语言 */
  language?: 'zh' | 'en';
}

/** 批量分析结果 */
export interface BatchAnalysisResult {
  /** 批次ID */
  batchId: string;
  /** 分析结果列表 */
  results: AnalysisResult[];
  /** 开始时间 */
  startedAt: string;
  /** 结束时间 */
  completedAt: string;
  /** 总耗时（毫秒） */
  totalDurationMs: number;
  /** 成功率 */
  successRate: number;
  /** 失败原因（如有） */
  failures?: AnalysisFailure[];
}

/** 分析失败记录 */
export interface AnalysisFailure {
  /** 文件索引 */
  index: number;
  /** 文件名 */
  fileName: string;
  /** 错误信息 */
  error: string;
}
