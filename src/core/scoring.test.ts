/**
 * 风险评分算法单元测试
 */

import {
  calculateDimensionScore,
  calculateOverallRisk,
  normalizeScores,
  assignRiskLevel,
  calculateAllDimensionScores,
  calculateRiskScores,
  calculateRiskSummary,
  isDimensionAtRisk,
  ScoringEngine,
  DEFAULT_SCORING_CONFIG,
} from './scoring';
import type {
  ConsentForm,
  ConsentRisk,
  RiskLevel,
  RiskCategory,
  RiskDimension,
} from '../types';
import type { RuleCheckResult } from './rule-engine';

/**
 * 创建模拟知情同意书
 */
function createMockConsentForm(): ConsentForm {
  return {
    id: 'test-consent-001',
    title: '手术知情同意书',
    documentType: 'surgery',
    rawText: '手术知情同意书\n患者姓名：张三\n诊断：阑尾炎\n拟施手术：阑尾切除术\n风险告知：手术有风险，可能出现并发症。\n患者签名：\n医生签名：\n日期：',
    sections: [
      {
        id: 'section-1',
        title: '风险告知',
        content: '手术有风险，可能出现并发症。',
        type: 'risks_disclosure',
        lineStart: 1,
        lineEnd: 1,
        charStart: 0,
        charEnd: 50,
        language: 'zh',
      },
      {
        id: 'section-2',
        title: '患者信息',
        content: '患者姓名：张三',
        type: 'patient_info',
        lineStart: 2,
        lineEnd: 2,
        charStart: 0,
        charEnd: 20,
        language: 'zh',
      },
    ],
    signatures: {
      patientSignature: { present: true, text: '张三' },
      doctorSignature: { present: true, text: '李医生' },
      dateInfo: { present: true, text: '2024年1月1日' },
    },
    language: 'zh',
    metadata: {},
  };
}

/**
 * 创建模拟风险列表
 */
function createMockRisks(): ConsentRisk[] {
  return [
    {
      id: 'risk-001',
      sectionId: 'section-1',
      category: 'vague_language',
      level: 'medium',
      description: '存在模糊表述：可能',
      quote: '可能',
      location: { lineStart: 1, lineEnd: 1, charStart: 10, charEnd: 12 },
      suggestion: '建议明确具体风险内容和概率',
    },
    {
      id: 'risk-002',
      sectionId: 'section-1',
      category: 'missing_disclosure',
      level: 'high',
      description: '缺少具体风险内容告知',
      quote: '',
      location: { lineStart: 1, lineEnd: 1, charStart: 0, charEnd: 0 },
      suggestion: '应列出具体风险清单',
    },
  ];
}

/**
 * 创建模拟规则检查结果
 */
function createMockRuleCheckResult(): RuleCheckResult {
  return {
    risks: createMockRisks(),
    dimensionScores: {
      vague_language: 20,
      unilateral_terms: 0,
      missing_disclosure: 30,
      illegal_terms: 0,
      format_issues: 0,
      completeness: 30,
      unfair_terms: 0,
      hidden_risk: 0,
    },
    statistics: {
      totalChecks: 10,
      vaguePhraseHits: 1,
      oneSidedTermHits: 0,
      illegalTermHits: 0,
      completenessIssues: 1,
      formatIssues: 0,
      missingDisclosureIssues: 1,
    },
  };
}

describe('scoring', () => {
  describe('calculateDimensionScore', () => {
    it('应正确计算模糊度维度得分', () => {
      const risks = createMockRisks();
      const result = calculateDimensionScore('vagueness', risks);

      expect(result.dimension).toBe('vagueness');
      expect(result.weight).toBe(0.2);
      expect(result.deductions.length).toBeGreaterThan(0);
      expect(result.score).toBeLessThan(100);
    });

    it('应正确计算完整性维度得分', () => {
      const risks = createMockRisks();
      const result = calculateDimensionScore('completeness', risks);

      expect(result.dimension).toBe('completeness');
      expect(result.deductions.length).toBeGreaterThan(0);
    });

    it('应正确处理空风险列表', () => {
      const result = calculateDimensionScore('vagueness', []);

      expect(result.score).toBe(100);
      expect(result.deductions).toHaveLength(0);
    });

    it('得分不应低于0', () => {
      const risks: ConsentRisk[] = Array(20).fill(null).map((_, i) => ({
        id: `risk-${i}`,
        sectionId: 'section-1',
        category: 'vague_language',
        level: 'critical' as RiskLevel,
        description: '测试',
        quote: '测试',
        location: { lineStart: 1, lineEnd: 1, charStart: 0, charEnd: 10 },
      }));

      const result = calculateDimensionScore('vagueness', risks);
      expect(result.score).toBeGreaterThanOrEqual(0);
    });
  });

  describe('calculateOverallRisk', () => {
    it('应正确计算综合风险评分', () => {
      const dimensionScores = [
        { dimension: 'vagueness' as RiskDimension, score: 80, weight: 0.2, deductions: [] },
        { dimension: 'inequality' as RiskDimension, score: 90, weight: 0.2, deductions: [] },
        { dimension: 'completeness' as RiskDimension, score: 70, weight: 0.2, deductions: [] },
        { dimension: 'legality' as RiskDimension, score: 100, weight: 0.2, deductions: [] },
        { dimension: 'format' as RiskDimension, score: 100, weight: 0.1, deductions: [] },
        { dimension: 'semantic_risk' as RiskDimension, score: 100, weight: 0.1, deductions: [] },
      ];

      const overall = calculateOverallRisk(dimensionScores);

      // (20*0.2 + 10*0.2 + 30*0.2 + 0*0.2 + 0*0.1 + 0*0.1) = 4 + 2 + 6 + 0 + 0 + 0 = 12
      expect(overall).toBe(12);
    });

    it('应正确处理所有维度满分', () => {
      const dimensionScores = [
        { dimension: 'vagueness' as RiskDimension, score: 100, weight: 0.2, deductions: [] },
        { dimension: 'inequality' as RiskDimension, score: 100, weight: 0.2, deductions: [] },
        { dimension: 'completeness' as RiskDimension, score: 100, weight: 0.2, deductions: [] },
        { dimension: 'legality' as RiskDimension, score: 100, weight: 0.2, deductions: [] },
        { dimension: 'format' as RiskDimension, score: 100, weight: 0.1, deductions: [] },
        { dimension: 'semantic_risk' as RiskDimension, score: 100, weight: 0.1, deductions: [] },
      ];

      const overall = calculateOverallRisk(dimensionScores);
      expect(overall).toBe(0);
    });
  });

  describe('normalizeScores', () => {
    it('应正确归一化评分', () => {
      const dimensionScores = [
        { dimension: 'vagueness' as RiskDimension, score: 80, weight: 0.2, deductions: [] },
        { dimension: 'inequality' as RiskDimension, score: 60, weight: 0.2, deductions: [] },
      ];

      const result = normalizeScores(dimensionScores);

      expect(result.dimensions).toContain('vagueness');
      expect(result.dimensions).toContain('inequality');
      expect(result.values[0]).toBe(20); // 100 - 80
      expect(result.values[1]).toBe(40); // 100 - 60
    });
  });

  describe('assignRiskLevel', () => {
    it('应正确分配风险等级', () => {
      expect(assignRiskLevel(0)).toBe('low');
      expect(assignRiskLevel(24)).toBe('low');
      expect(assignRiskLevel(25)).toBe('medium');
      expect(assignRiskLevel(49)).toBe('medium');
      expect(assignRiskLevel(50)).toBe('high');
      expect(assignRiskLevel(74)).toBe('high');
      expect(assignRiskLevel(75)).toBe('critical');
      expect(assignRiskLevel(100)).toBe('critical');
    });
  });

  describe('calculateAllDimensionScores', () => {
    it('应计算所有6个维度', () => {
      const risks = createMockRisks();
      const result = calculateAllDimensionScores(risks);

      expect(result).toHaveLength(6);
      expect(result.map(d => d.dimension)).toEqual([
        'vagueness',
        'inequality',
        'completeness',
        'legality',
        'format',
        'semantic_risk',
      ]);
    });
  });

  describe('calculateRiskScores', () => {
    it('应返回完整的评分结果', () => {
      const consentForm = createMockConsentForm();
      const ruleCheckResult = createMockRuleCheckResult();

      const result = calculateRiskScores(consentForm, ruleCheckResult);

      expect(result.dimensions).toHaveLength(6);
      expect(result.overall).toBeGreaterThanOrEqual(0);
      expect(result.level).toBeDefined();
    });
  });

  describe('calculateRiskSummary', () => {
    it('应正确统计风险', () => {
      const risks = createMockRisks();
      const summary = calculateRiskSummary(risks);

      expect(summary.total).toBe(2);
      expect(summary.byLevel.medium).toBe(1);
      expect(summary.byLevel.high).toBe(1);
      expect(summary.byCategory.vague_language).toBe(1);
      expect(summary.byCategory.missing_disclosure).toBe(1);
      expect(summary.mostCritical?.level).toBe('high');
    });
  });

  describe('isDimensionAtRisk', () => {
    it('应正确判断维度风险状态', () => {
      const dimensionScore = {
        dimension: 'vagueness' as RiskDimension,
        score: 65, // 风险值 = 35
        weight: 0.2,
        deductions: [],
      };

      const result = isDimensionAtRisk(dimensionScore);

      // warningThreshold = 30, dangerThreshold = 60, criticalThreshold = 80
      expect(result.isWarning).toBe(true);
      expect(result.isDanger).toBe(false);
      expect(result.isCritical).toBe(false);
    });

    it('应正确判断高风险维度', () => {
      const dimensionScore = {
        dimension: 'vagueness' as RiskDimension,
        score: 30, // 风险值 = 70
        weight: 0.2,
        deductions: [],
      };

      const result = isDimensionAtRisk(dimensionScore);

      expect(result.isWarning).toBe(true);
      expect(result.isDanger).toBe(true);
      expect(result.isCritical).toBe(false);
    });
  });

  describe('ScoringEngine', () => {
    it('应正确实例化并使用', () => {
      const engine = new ScoringEngine();
      const consentForm = createMockConsentForm();
      const ruleCheckResult = createMockRuleCheckResult();

      const result = engine.score(consentForm, ruleCheckResult);

      expect(result.dimensions).toHaveLength(6);
      expect(result.overall).toBeGreaterThanOrEqual(0);
      expect(result.level).toBeDefined();
    });

    it('应正确更新配置', () => {
      const engine = new ScoringEngine();
      const newConfig = { enableSemanticRisk: false };
      engine.updateConfig(newConfig);

      const config = engine.getConfig();
      expect(config.enableSemanticRisk).toBe(false);
    });

    it('应正确生成雷达图数据', () => {
      const engine = new ScoringEngine();
      const dimensionScores = calculateAllDimensionScores([]);

      const radarData = engine.generateRadarData(dimensionScores);

      expect(radarData.dimensions).toHaveLength(6);
      expect(radarData.values).toHaveLength(6);
    });
  });
});
