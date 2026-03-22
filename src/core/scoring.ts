/**
 * 风险评分算法
 * 多维度风险量化评分算法
 */

import type {
  ConsentForm,
  ConsentRisk,
  RiskLevel,
  RiskCategory,
} from '../types';
import type {
  RiskDimension,
  DimensionScore,
  Deduction,
  RiskThreshold,
} from '../types/risk-indicator';
import {
  RISK_LEVEL_THRESHOLDS,
  DIMENSION_WEIGHTS,
  DIMENSION_NAMES_ZH,
  type RiskIndicator,
} from '../types/risk-indicator';
import type { RuleCheckResult } from './rule-engine';

/** 评分配置 */
export interface ScoringConfig {
  /** 是否使用语义风险维度 */
  enableSemanticRisk: boolean;
  /** 各维度阈值 */
  dimensionThresholds: Record<RiskDimension, RiskThreshold>;
  /** 是否启用权重调整 */
  enableDynamicWeighting: boolean;
}

/** 默认评分配置 */
export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  enableSemanticRisk: true,
  dimensionThresholds: {
    vagueness: { dimension: 'vagueness', warningThreshold: 30, dangerThreshold: 60, criticalThreshold: 80 },
    inequality: { dimension: 'inequality', warningThreshold: 30, dangerThreshold: 60, criticalThreshold: 80 },
    completeness: { dimension: 'completeness', warningThreshold: 25, dangerThreshold: 50, criticalThreshold: 75 },
    legality: { dimension: 'legality', warningThreshold: 20, dangerThreshold: 50, criticalThreshold: 70 },
    format: { dimension: 'format', warningThreshold: 30, dangerThreshold: 50, criticalThreshold: 70 },
    semantic_risk: { dimension: 'semantic_risk', warningThreshold: 35, dangerThreshold: 65, criticalThreshold: 85 },
  },
  enableDynamicWeighting: false,
};

/** 风险类别到维度的映射 */
const CATEGORY_TO_DIMENSION: Record<RiskCategory, RiskDimension> = {
  vague_language: 'vagueness',
  unilateral_terms: 'inequality',
  missing_disclosure: 'completeness',
  illegal_terms: 'legality',
  format_issues: 'format',
  completeness: 'completeness',
  unfair_terms: 'inequality',
  hidden_risk: 'semantic_risk',
};

/**
 * 计算单个维度的风险得分
 */
export function calculateDimensionScore(
  dimension: RiskDimension,
  risks: ConsentRisk[],
  config: ScoringConfig = DEFAULT_SCORING_CONFIG
): DimensionScore {
  const weight = DIMENSION_WEIGHTS[dimension];
  const deductions: Deduction[] = [];

  // 风险等级权重
  const levelWeights: Record<RiskLevel, number> = {
    low: 1,
    medium: 2,
    high: 3,
    critical: 5,
  };

  // 计算该维度的风险
  let totalDeduction = 0;

  for (const risk of risks) {
    const riskDimension = CATEGORY_TO_DIMENSION[risk.category];
    if (riskDimension === dimension) {
      const deduction = levelWeights[risk.level] * 10;
      totalDeduction += deduction;

      deductions.push({
        ruleId: risk.id,
        reason: risk.description,
        deduction,
        sectionId: risk.sectionId,
      });
    }
  }

  // 得分 = 100 - 扣分，最高100，最低0
  const score = Math.max(0, Math.min(100, 100 - totalDeduction));

  return {
    dimension,
    score,
    weight,
    deductions,
  };
}

/**
 * 计算综合风险评分
 */
export function calculateOverallRisk(
  dimensionScores: DimensionScore[]
): number {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const ds of dimensionScores) {
    // 综合风险评分用的是风险度，即 100 - 得分
    const riskValue = 100 - ds.score;
    weightedSum += riskValue * ds.weight;
    totalWeight += ds.weight;
  }

  if (totalWeight === 0) return 0;

  // 综合风险评分
  const overallRisk = weightedSum / totalWeight;
  return Math.round(overallRisk);
}

/**
 * 归一化评分，生成雷达图数据
 */
export function normalizeScores(
  dimensionScores: DimensionScore[]
): { dimensions: RiskDimension[]; values: number[] } {
  const dimensions: RiskDimension[] = [];
  const values: number[] = [];

  for (const ds of dimensionScores) {
    // 转换为风险值（0-100，越高风险越大）
    const riskValue = 100 - ds.score;
    dimensions.push(ds.dimension);
    values.push(riskValue);
  }

  return { dimensions, values };
}

/**
 * 根据评分分配风险等级
 */
export function assignRiskLevel(score: number): RiskLevel {
  if (score >= RISK_LEVEL_THRESHOLDS.critical) return 'critical';
  if (score >= RISK_LEVEL_THRESHOLDS.high) return 'high';
  if (score >= RISK_LEVEL_THRESHOLDS.medium) return 'medium';
  return 'low';
}

/**
 * 计算所有维度的得分
 */
export function calculateAllDimensionScores(
  risks: ConsentRisk[],
  config: ScoringConfig = DEFAULT_SCORING_CONFIG
): DimensionScore[] {
  const dimensions: RiskDimension[] = [
    'vagueness',
    'inequality',
    'completeness',
    'legality',
    'format',
    'semantic_risk',
  ];

  return dimensions.map(dimension =>
    calculateDimensionScore(dimension, risks, config)
  );
}

/**
 * 完整的风险评分计算
 */
export function calculateRiskScores(
  consentForm: ConsentForm,
  ruleCheckResult: RuleCheckResult,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG
): {
  dimensions: DimensionScore[];
  overall: number;
  level: RiskLevel;
} {
  // 计算各维度得分
  const dimensionScores = calculateAllDimensionScores(
    ruleCheckResult.risks,
    config
  );

  // 计算综合风险评分
  const overall = calculateOverallRisk(dimensionScores);

  // 分配风险等级
  const level = assignRiskLevel(overall);

  return {
    dimensions: dimensionScores,
    overall,
    level,
  };
}

/**
 * 获取维度的中文名称
 */
export function getDimensionNameZh(dimension: RiskDimension): string {
  return DIMENSION_NAMES_ZH[dimension];
}

/**
 * 获取维度的权重
 */
export function getDimensionWeight(dimension: RiskDimension): number {
  return DIMENSION_WEIGHTS[dimension];
}

/**
 * 获取风险阈值
 */
export function getRiskThreshold(
  dimension: RiskDimension,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG
): RiskThreshold {
  return config.dimensionThresholds[dimension];
}

/**
 * 判断维度是否超过阈值
 */
export function isDimensionAtRisk(
  dimensionScore: DimensionScore,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG
): {
  isWarning: boolean;
  isDanger: boolean;
  isCritical: boolean;
} {
  const threshold = config.dimensionThresholds[dimensionScore.dimension];
  const riskValue = 100 - dimensionScore.score;

  return {
    isWarning: riskValue >= threshold.warningThreshold,
    isDanger: riskValue >= threshold.dangerThreshold,
    isCritical: riskValue >= threshold.criticalThreshold,
  };
}

/**
 * 计算风险统计摘要
 */
export function calculateRiskSummary(
  risks: ConsentRisk[]
): {
  total: number;
  byLevel: Record<RiskLevel, number>;
  byCategory: Record<RiskCategory, number>;
  mostCritical: ConsentRisk | null;
} {
  const byLevel: Record<RiskLevel, number> = {
    low: 0,
    medium: 0,
    high: 0,
    critical: 0,
  };

  const byCategory: Record<RiskCategory, number> = {
    vague_language: 0,
    unilateral_terms: 0,
    missing_disclosure: 0,
    illegal_terms: 0,
    format_issues: 0,
    completeness: 0,
    unfair_terms: 0,
    hidden_risk: 0,
  };

  let mostCritical: ConsentRisk | null = null;

  for (const risk of risks) {
    byLevel[risk.level]++;
    byCategory[risk.category]++;

    if (!mostCritical || risk.level === 'critical') {
      mostCritical = risk;
    } else if (risk.level === 'high' && mostCritical.level !== 'critical') {
      mostCritical = risk;
    }
  }

  return {
    total: risks.length,
    byLevel,
    byCategory,
    mostCritical,
  };
}

/**
 * 创建评分引擎实例
 */
export class ScoringEngine {
  private config: ScoringConfig;

  constructor(config: Partial<ScoringConfig> = {}) {
    this.config = { ...DEFAULT_SCORING_CONFIG, ...config };
  }

  /**
   * 更新配置
   */
  public updateConfig(config: Partial<ScoringConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 获取当前配置
   */
  public getConfig(): ScoringConfig {
    return { ...this.config };
  }

  /**
   * 计算风险评分
   */
  public score(
    consentForm: ConsentForm,
    ruleCheckResult: RuleCheckResult
  ): {
    dimensions: DimensionScore[];
    overall: number;
    level: RiskLevel;
  } {
    return calculateRiskScores(consentForm, ruleCheckResult, this.config);
  }

  /**
   * 计算单个维度得分
   */
  public scoreDimension(
    dimension: RiskDimension,
    risks: ConsentRisk[]
  ): DimensionScore {
    return calculateDimensionScore(dimension, risks, this.config);
  }

  /**
   * 计算所有维度得分
   */
  public scoreAllDimensions(risks: ConsentRisk[]): DimensionScore[] {
    return calculateAllDimensionScores(risks, this.config);
  }

  /**
   * 计算综合风险
   */
  public calculateOverall(dimensionScores: DimensionScore[]): number {
    return calculateOverallRisk(dimensionScores);
  }

  /**
   * 分配风险等级
   */
  public assignLevel(score: number): RiskLevel {
    return assignRiskLevel(score);
  }

  /**
   * 生成雷达图数据
   */
  public generateRadarData(
    dimensionScores: DimensionScore[]
  ): { dimensions: RiskDimension[]; values: number[] } {
    return normalizeScores(dimensionScores);
  }

  /**
   * 风险摘要统计
   */
  public summarize(risks: ConsentRisk[]) {
    return calculateRiskSummary(risks);
  }
}
