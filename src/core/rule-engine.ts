/**
 * 法律风险规则引擎
 * 基于规则的法律风险检测引擎
 */

import type {
  ConsentForm,
  ConsentSection,
  ConsentRisk,
  RiskCategory,
  RiskLevel,
} from '../types';
import {
  vaguePhrases,
  oneSidedTerms,
  illegalTerms,
  missingDisclosureCategories,
  requiredSections,
  formatCheckItems,
  type RiskPhraseEntry,
} from './rules/risk-phrases';

/** 规则引擎配置 */
export interface RuleEngineConfig {
  /** 是否启用模糊表述检测 */
  enableVaguePhrases: boolean;
  /** 是否启用单方面条款检测 */
  enableOneSidedTerms: boolean;
  /** 是否启用违法条款检测 */
  enableIllegalTerms: boolean;
  /** 是否启用完整性检测 */
  enableCompleteness: boolean;
  /** 是否启用格式规范性检测 */
  enableFormatCompliance: boolean;
  /** 是否启用缺失告知检测 */
  enableMissingDisclosure: boolean;
  /** 风险等级阈值 */
  riskThresholds: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
}

/** 默认配置 */
export const DEFAULT_CONFIG: RuleEngineConfig = {
  enableVaguePhrases: true,
  enableOneSidedTerms: true,
  enableIllegalTerms: true,
  enableCompleteness: true,
  enableFormatCompliance: true,
  enableMissingDisclosure: true,
  riskThresholds: {
    low: 25,
    medium: 50,
    high: 75,
    critical: 90,
  },
};

/** 规则检查结果 */
export interface RuleCheckResult {
  /** 检测到的风险列表 */
  risks: ConsentRisk[];
  /** 各维度风险得分 */
  dimensionScores: Record<RiskCategory, number>;
  /** 规则执行统计 */
  statistics: {
    totalChecks: number;
    vaguePhraseHits: number;
    oneSidedTermHits: number;
    illegalTermHits: number;
    completenessIssues: number;
    formatIssues: number;
    missingDisclosureIssues: number;
  };
}

/**
 * 生成唯一ID
 */
function generateRiskId(): string {
  return `risk_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 计算风险等级
 */
function calculateRiskLevel(
  score: number,
  thresholds: RuleEngineConfig['riskThresholds']
): RiskLevel {
  if (score >= thresholds.critical) return 'critical';
  if (score >= thresholds.high) return 'high';
  if (score >= thresholds.medium) return 'medium';
  return 'low';
}

/**
 * 检测模糊表述
 */
export function checkVaguePhrases(
  consentForm: ConsentForm,
  config: RuleEngineConfig = DEFAULT_CONFIG
): ConsentRisk[] {
  if (!config.enableVaguePhrases) return [];

  const risks: ConsentRisk[] = [];

  for (const section of consentForm.sections) {
    for (const phraseEntry of vaguePhrases) {
      const matches = findPhraseMatches(
        section.content,
        phraseEntry.phrase,
        phraseEntry.description
      );

      for (const match of matches) {
        const risk: ConsentRisk = {
          id: generateRiskId(),
          sectionId: section.id,
          category: phraseEntry.category,
          level: phraseEntry.level,
          description: phraseEntry.description,
          quote: match.text,
          location: {
            lineStart: section.lineStart + match.lineOffset,
            lineEnd: section.lineStart + match.lineOffset,
            charStart: match.charStart,
            charEnd: match.charEnd,
          },
          suggestion: phraseEntry.suggestion,
          legalBasis: phraseEntry.legalBasis,
        };
        risks.push(risk);
      }
    }
  }

  return risks;
}

/**
 * 检测单方面条款
 */
export function checkOneSidedTerms(
  consentForm: ConsentForm,
  config: RuleEngineConfig = DEFAULT_CONFIG
): ConsentRisk[] {
  if (!config.enableOneSidedTerms) return [];

  const risks: ConsentRisk[] = [];

  for (const section of consentForm.sections) {
    for (const phraseEntry of oneSidedTerms) {
      const matches = findPhraseMatches(
        section.content,
        phraseEntry.phrase,
        phraseEntry.description
      );

      for (const match of matches) {
        const risk: ConsentRisk = {
          id: generateRiskId(),
          sectionId: section.id,
          category: phraseEntry.category,
          level: phraseEntry.level,
          description: phraseEntry.description,
          quote: match.text,
          location: {
            lineStart: section.lineStart + match.lineOffset,
            lineEnd: section.lineStart + match.lineOffset,
            charStart: match.charStart,
            charEnd: match.charEnd,
          },
          suggestion: phraseEntry.suggestion,
          legalBasis: phraseEntry.legalBasis,
        };
        risks.push(risk);
      }
    }
  }

  return risks;
}

/**
 * 检测违法条款
 */
export function checkIllegalTerms(
  consentForm: ConsentForm,
  config: RuleEngineConfig = DEFAULT_CONFIG
): ConsentRisk[] {
  if (!config.enableIllegalTerms) return [];

  const risks: ConsentRisk[] = [];

  for (const section of consentForm.sections) {
    for (const phraseEntry of illegalTerms) {
      const matches = findPhraseMatches(
        section.content,
        phraseEntry.phrase,
        phraseEntry.description
      );

      for (const match of matches) {
        const risk: ConsentRisk = {
          id: generateRiskId(),
          sectionId: section.id,
          category: phraseEntry.category,
          level: phraseEntry.level,
          description: phraseEntry.description,
          quote: match.text,
          location: {
            lineStart: section.lineStart + match.lineOffset,
            lineEnd: section.lineStart + match.lineOffset,
            charStart: match.charStart,
            charEnd: match.charEnd,
          },
          suggestion: phraseEntry.suggestion,
          legalBasis: phraseEntry.legalBasis,
        };
        risks.push(risk);
      }
    }
  }

  return risks;
}

/**
 * 检测缺失的风险告知
 */
export function checkMissingDisclosure(
  consentForm: ConsentForm,
  config: RuleEngineConfig = DEFAULT_CONFIG
): ConsentRisk[] {
  if (!config.enableMissingDisclosure) return [];

  const risks: ConsentRisk[] = [];
  const docType = consentForm.documentType;
  const content = consentForm.rawText.toLowerCase();

  // 检查各类型的必要告知内容
  for (const [key, disclosure] of Object.entries(missingDisclosureCategories)) {
    // 检查是否适用于当前文档类型
    if (!disclosure.requiredForTypes.includes(docType)) continue;

    // 检查是否包含相关关键词
    const hasDisclosure = checkDisclosurePresence(content, key);

    if (!hasDisclosure.found) {
      const risk: ConsentRisk = {
        id: generateRiskId(),
        sectionId: 'missing_disclosure',
        category: 'missing_disclosure',
        level: calculateRiskLevel(disclosure.severity, config.riskThresholds),
        description: `缺少${disclosure.name}：${disclosure.description}`,
        quote: '',
        location: { lineStart: 0, lineEnd: 0, charStart: 0, charEnd: 0 },
        suggestion: `建议添加${disclosure.name}，包括：具体风险内容、发生概率、预防措施、应对方案等`,
      };
      risks.push(risk);
    }
  }

  return risks;
}

/**
 * 检测格式规范性
 */
export function checkFormatCompliance(
  consentForm: ConsentForm,
  config: RuleEngineConfig = DEFAULT_CONFIG
): ConsentRisk[] {
  if (!config.enableFormatCompliance) return [];

  const risks: ConsentRisk[] = [];

  // 检查签名栏完整性
  const { signatures } = consentForm;
  const signatureChecks = formatCheckItems.signatureBlock.checks;

  for (const check of signatureChecks) {
    const hasSignature = checkSignaturePresence(signatures, check.item);

    if (!hasSignature && check.required) {
      const risk: ConsentRisk = {
        id: generateRiskId(),
        sectionId: 'format_compliance',
        category: 'format_issues',
        level: 'medium',
        description: `${check.name}缺失或为空`,
        quote: '',
        location: { lineStart: 0, lineEnd: 0, charStart: 0, charEnd: 0 },
        suggestion: `建议添加${check.name}栏位`,
      };
      risks.push(risk);
    }
  }

  // 检查日期格式规范性
  if (signatures.dateInfo?.text) {
    const dateText = signatures.dateInfo.text;
    const validDateFormat = formatCheckItems.dateFormat.patterns.some(
      pattern => pattern.test(dateText)
    );

    if (!validDateFormat) {
      const risk: ConsentRisk = {
        id: generateRiskId(),
        sectionId: 'format_compliance',
        category: 'format_issues',
        level: 'low',
        description: `日期格式不规范：${dateText}`,
        quote: dateText,
        location: {
          lineStart: signatures.dateInfo.lineNumber || 0,
          lineEnd: signatures.dateInfo.lineNumber || 0,
          charStart: 0,
          charEnd: dateText.length,
        },
        suggestion: '建议使用标准日期格式，如：2024年1月1日',
      };
      risks.push(risk);
    }
  }

  return risks;
}

/**
 * 检测知情同意书必要段落完整性
 */
export function checkCompleteness(
  consentForm: ConsentForm,
  config: RuleEngineConfig = DEFAULT_CONFIG
): ConsentRisk[] {
  if (!config.enableCompleteness) return [];

  const risks: ConsentRisk[] = [];
  const docType = consentForm.documentType;

  // 获取当前文档类型的要求段落
  const requiredSectionConfig = requiredSections[docType] || requiredSections.other;
  const requiredSectionTypes = requiredSectionConfig.sections
    .filter(s => s.required)
    .map(s => s.type);

  // 检查各段落类型是否存在
  const existingSectionTypes = new Set(consentForm.sections.map(s => s.type));

  for (const requiredType of requiredSectionTypes) {
    if (!existingSectionTypes.has(requiredType)) {
      const sectionInfo = requiredSectionConfig.sections.find(
        s => s.type === requiredType
      );

      const risk: ConsentRisk = {
        id: generateRiskId(),
        sectionId: 'completeness',
        category: 'completeness',
        level: 'high',
        description: `缺少必要段落：${sectionInfo?.name || requiredType}`,
        quote: '',
        location: { lineStart: 0, lineEnd: 0, charStart: 0, charEnd: 0 },
        suggestion: `建议添加${sectionInfo?.name || requiredType}段落`,
      };
      risks.push(risk);
    }
  }

  return risks;
}

/**
 * 查找短语匹配
 */
function findPhraseMatches(
  text: string,
  phrase: string,
  description: string
): Array<{
  text: string;
  lineOffset: number;
  charStart: number;
  charEnd: number;
}> {
  const matches: Array<{
    text: string;
    lineOffset: number;
    charStart: number;
    charEnd: number;
  }> = [];

  const lines = text.split(/\r?\n/);
  let charOffset = 0;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const lowerLine = line.toLowerCase();
    const lowerPhrase = phrase.toLowerCase();

    let searchStart = 0;
    let pos: number;

    while ((pos = lowerLine.indexOf(lowerPhrase, searchStart)) !== -1) {
      const matchedText = line.substring(pos, pos + phrase.length);

      // 检查排除词
      const context = line.substring(
        Math.max(0, pos - 10),
        Math.min(line.length, pos + phrase.length + 10)
      );

      matches.push({
        text: matchedText,
        lineOffset: lineIdx,
        charStart: charOffset + pos,
        charEnd: charOffset + pos + phrase.length,
      });

      searchStart = pos + phrase.length;
    }

    charOffset += line.length + 1; // +1 for newline
  }

  return matches;
}

/**
 * 检查告知内容是否存在
 */
function checkDisclosurePresence(
  content: string,
  disclosureKey: string
): { found: boolean; evidence?: string } {
  const keywords: Record<string, string[]> = {
    riskDisclosure: [
      '风险', '并发症', '后遗症', '不良后果', '术中风险', '术后风险',
      '麻醉风险', '可能发生', '发生率', '死亡率', '成功率',
    ],
    benefitDisclosure: [
      '收益', '好处', '预期效果', '治疗目的', '预期收益', '改善',
    ],
    alternativeDisclosure: [
      '替代', '其他方案', '可选', '保守治疗', '手术治疗', '备选', '替代方案',
    ],
    complicationDisclosure: [
      '并发症', '并发症', '后遗症', '不良反应', '术中并发症', '术后并发症',
    ],
    anesthesiaDisclosure: [
      '麻醉', '全麻', '局麻', '硬膜外', '腰麻', '静脉麻醉', '气管插管',
    ],
    transfusionDisclosure: [
      '输血', '血液', '红细胞', '血浆', '血小板', '输血风险', '输血反应',
    ],
    experimentalDisclosure: [
      '试验', '临床试验', '研究', '受试者', '试验方案', '随机', '对照组',
    ],
  };

  const relevantKeywords = keywords[disclosureKey] || [];

  for (const keyword of relevantKeywords) {
    if (content.includes(keyword)) {
      return { found: true, evidence: keyword };
    }
  }

  return { found: false };
}

/**
 * 检查签名是否存在
 */
function checkSignaturePresence(
  signatures: ConsentForm['signatures'],
  item: string
): boolean {
  switch (item) {
    case 'patientSignature':
      return signatures.patientSignature?.present ?? false;
    case 'doctorSignature':
      return signatures.doctorSignature?.present ?? false;
    case 'guardianSignature':
      return signatures.guardianSignature?.present ?? false;
    case 'dateInfo':
      return signatures.dateInfo?.present ?? false;
    default:
      return false;
  }
}

/**
 * 运行完整规则检查
 */
export function runRuleChecks(
  consentForm: ConsentForm,
  config: RuleEngineConfig = DEFAULT_CONFIG
): RuleCheckResult {
  const allRisks: ConsentRisk[] = [];

  // 运行各项检查
  const vagueRisks = checkVaguePhrases(consentForm, config);
  allRisks.push(...vagueRisks);

  const oneSidedRisks = checkOneSidedTerms(consentForm, config);
  allRisks.push(...oneSidedRisks);

  const illegalRisks = checkIllegalTerms(consentForm, config);
  allRisks.push(...illegalRisks);

  const missingRisks = checkMissingDisclosure(consentForm, config);
  allRisks.push(...missingRisks);

  const formatRisks = checkFormatCompliance(consentForm, config);
  allRisks.push(...formatRisks);

  const completenessRisks = checkCompleteness(consentForm, config);
  allRisks.push(...completenessRisks);

  // 计算各维度得分
  const dimensionScores = calculateDimensionScores(allRisks, consentForm);

  // 统计
  const statistics = {
    totalChecks:
      vagueRisks.length +
      oneSidedRisks.length +
      illegalRisks.length +
      missingRisks.length +
      formatRisks.length +
      completenessRisks.length,
    vaguePhraseHits: vagueRisks.length,
    oneSidedTermHits: oneSidedRisks.length,
    illegalTermHits: illegalRisks.length,
    completenessIssues: completenessRisks.length,
    formatIssues: formatRisks.length,
    missingDisclosureIssues: missingRisks.length,
  };

  return {
    risks: allRisks,
    dimensionScores,
    statistics,
  };
}

/**
 * 计算各维度风险得分
 */
function calculateDimensionScores(
  risks: ConsentRisk[],
  _consentForm: ConsentForm
): Record<RiskCategory, number> {
  // 初始化各维度得分为0（表示无风险）
  const dimensionScores: Record<RiskCategory, number> = {
    vague_language: 0,
    unilateral_terms: 0,
    missing_disclosure: 0,
    illegal_terms: 0,
    format_issues: 0,
    completeness: 0,
    unfair_terms: 0,
    hidden_risk: 0,
  };

  // 风险等级权重
  const levelWeights: Record<RiskLevel, number> = {
    low: 1,
    medium: 2,
    high: 3,
    critical: 5,
  };

  // 按类别分组计算得分
  for (const risk of risks) {
    const weight = levelWeights[risk.level];
    dimensionScores[risk.category] = Math.min(
      100,
      dimensionScores[risk.category] + weight * 10
    );
  }

  return dimensionScores;
}

/**
 * 创建规则引擎实例
 */
export class RuleEngine {
  private config: RuleEngineConfig;

  constructor(config: Partial<RuleEngineConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 更新配置
   */
  public updateConfig(config: Partial<RuleEngineConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 获取当前配置
   */
  public getConfig(): RuleEngineConfig {
    return { ...this.config };
  }

  /**
   * 分析知情同意书
   */
  public analyze(consentForm: ConsentForm): RuleCheckResult {
    return runRuleChecks(consentForm, this.config);
  }

  /**
   * 检测模糊表述
   */
  public checkVaguePhrases(consentForm: ConsentForm): ConsentRisk[] {
    return checkVaguePhrases(consentForm, this.config);
  }

  /**
   * 检测单方面条款
   */
  public checkOneSidedTerms(consentForm: ConsentForm): ConsentRisk[] {
    return checkOneSidedTerms(consentForm, this.config);
  }

  /**
   * 检测违法条款
   */
  public checkIllegalTerms(consentForm: ConsentForm): ConsentRisk[] {
    return checkIllegalTerms(consentForm, this.config);
  }

  /**
   * 检测缺失告知
   */
  public checkMissingDisclosure(consentForm: ConsentForm): ConsentRisk[] {
    return checkMissingDisclosure(consentForm, this.config);
  }

  /**
   * 检测格式规范性
   */
  public checkFormatCompliance(consentForm: ConsentForm): ConsentRisk[] {
    return checkFormatCompliance(consentForm, this.config);
  }

  /**
   * 检测完整性
   */
  public checkCompleteness(consentForm: ConsentForm): ConsentRisk[] {
    return checkCompleteness(consentForm, this.config);
  }
}