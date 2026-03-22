/**
 * 风险指标相关类型定义
 */

import type { RiskCategory, RiskLevel } from './consent-form';

/** 风险指标定义 */
export interface RiskIndicator {
  /** 指标ID */
  id: string;
  /** 指标名称 */
  name: string;
  /** 指标描述 */
  description: string;
  /** 所属类别 */
  category: RiskCategory;
  /** 严重程度权重 (0-10) */
  severity: number;
  /** 是否启用 */
  enabled: boolean;
  /** 检查规则 */
  rules: RiskRule[];
  /** 关联的法律依据 */
  legalReferences?: string[];
}

/** 风险检查规则 */
export interface RiskRule {
  /** 规则ID */
  id: string;
  /** 规则类型 */
  type: 'keyword' | 'pattern' | 'llm' | 'composite';
  /** 规则表达式或关键词 */
  expression: string | string[];
  /** 匹配时返回的风险等级 */
  riskLevel: RiskLevel;
  /** 风险描述模板 */
  riskDescriptionTemplate: string;
  /** 是否区分大小写 */
  caseSensitive?: boolean;
  /** 排除词（排除假阳性） */
  excludeWords?: string[];
}

/** 风险维度评分 */
export interface DimensionScore {
  /** 维度名称 */
  dimension: RiskDimension;
  /** 得分 (0-100) */
  score: number;
  /** 权重 */
  weight: number;
  /** 扣分明细 */
  deductions: Deduction[];
}

/** 风险维度 */
export type RiskDimension =
  | 'vagueness'       // 模糊度
  | 'inequality'      // 不平等性
  | 'completeness'    // 完整性
  | 'legality'        // 法律合规性
  | 'format'          // 格式规范性
  | 'semantic_risk';  // 语义风险

/** 扣分明细 */
export interface Deduction {
  /** 规则ID */
  ruleId: string;
  /** 扣分原因 */
  reason: string;
  /** 扣分值 */
  deduction: number;
  /** 关联的风险段落 */
  sectionId?: string;
}

/** 风险阈值配置 */
export interface RiskThreshold {
  /** 维度名称 */
  dimension: RiskDimension;
  /** 警告阈值 */
  warningThreshold: number;
  /** 危险阈值 */
  dangerThreshold: number;
  /** 严重阈值 */
  criticalThreshold: number;
}

/** 风险等级阈值（Exclusive upper bounds for contiguous ranges）
 * Ranges: low=[0,24], medium=[25,49], high=[50,74], critical=[75,100]
 */
export const RISK_LEVEL_THRESHOLDS: Record<RiskLevel, number> = {
  low: 24,      // max low = 24, so 25 >= 25 = medium
  medium: 25,   // but then 25 >= 25 = medium means 25-49 is medium
  high: 50,     // max medium = 49, so 50 >= 50 = high means 50-74 is high
  critical: 75, // max high = 74, so 75 >= 75 = critical means 75-100 is critical
};

/** 维度权重配置 */
export const DIMENSION_WEIGHTS: Record<RiskDimension, number> = {
  vagueness: 0.20,
  inequality: 0.20,
  completeness: 0.20,
  legality: 0.20,
  format: 0.10,
  semantic_risk: 0.10,
};

/** 风险维度中文名称映射 */
export const DIMENSION_NAMES_ZH: Record<RiskDimension, string> = {
  vagueness: '模糊度',
  inequality: '不平等性',
  completeness: '完整性',
  legality: '法律合规性',
  format: '格式规范性',
  semantic_risk: '语义风险',
};

/** 风险类别中文名称映射 */
export const RISK_CATEGORY_NAMES_ZH: Record<RiskCategory, string> = {
  vague_language: '模糊表述',
  unilateral_terms: '单方面条款',
  missing_disclosure: '缺失告知',
  illegal_terms: '违法条款',
  format_issues: '格式问题',
  completeness: '完整性问题',
  unfair_terms: '不公平条款',
  hidden_risk: '隐藏风险',
};

/** 风险等级中文名称映射 */
export const RISK_LEVEL_NAMES_ZH: Record<RiskLevel, string> = {
  low: '低风险',
  medium: '中等风险',
  high: '高风险',
  critical: '极高风险',
};
