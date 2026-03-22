/**
 * 风险短语关键词库
 * 用于规则引擎检测知情同意书中的法律风险短语
 */

import type { RiskLevel, RiskCategory, ConsentSectionType } from '../../types';

/** 风险短语条目 */
export interface RiskPhraseEntry {
  /** 短语文本 */
  phrase: string;
  /** 所属类别 */
  category: RiskCategory;
  /** 风险等级 */
  level: RiskLevel;
  /** 风险描述 */
  description: string;
  /** 修改建议 */
  suggestion?: string;
  /** 法律依据（可选） */
  legalBasis?: string;
}

/**
 * 模糊表述 - 可能、必要时、视情况等不明确的表述
 */
export const vaguePhrases: RiskPhraseEntry[] = [
  {
    phrase: '可能',
    category: 'vague_language',
    level: 'medium',
    description: '使用"可能"等模糊词汇，未明确具体风险发生概率或范围',
    suggestion: '建议明确具体风险发生率或具体情形，如"发生率约5%"或"在高龄患者中发生率较高"',
  },
  {
    phrase: '必要时',
    category: 'vague_language',
    level: 'medium',
    description: '"必要时"表述模糊，未明确具体触发条件',
    suggestion: '建议明确具体触发条件，如"当患者出现XX症状时"或"经医生判断必须时"',
  },
  {
    phrase: '视情况',
    category: 'vague_language',
    level: 'medium',
    description: '"视情况"表述模糊，未明确具体情况判断标准',
    suggestion: '建议明确具体判断标准或由谁判断',
  },
  {
    phrase: '酌情',
    category: 'vague_language',
    level: 'medium',
    description: '"酌情"表述模糊，赋予医疗机构过大裁量权',
    suggestion: '建议明确具体裁量标准或范围',
  },
  {
    phrase: '必要时',
    category: 'vague_language',
    level: 'medium',
    description: '未明确必要的具体判断标准',
    suggestion: '建议明确具体的必要性判断标准',
  },
  {
    phrase: '可能发生',
    category: 'vague_language',
    level: 'low',
    description: '未明确具体概率或范围的"可能发生"',
    suggestion: '建议补充具体发生概率或范围',
  },
  {
    phrase: '一般',
    category: 'vague_language',
    level: 'low',
    description: '使用"一般"等模糊词汇描述',
    suggestion: '建议明确具体情形或概率',
  },
  {
    phrase: '通常',
    category: 'vague_language',
    level: 'low',
    description: '使用"通常"等模糊词汇描述',
    suggestion: '建议明确具体情形或数据支持',
  },
  {
    phrase: '必要时',
    category: 'vague_language',
    level: 'medium',
    description: '重复检测：必要的具体情形未明确',
    suggestion: '建议明确具体的必要性情形',
  },
  {
    phrase: '根据情况',
    category: 'vague_language',
    level: 'medium',
    description: '未明确具体根据什么情况',
    suggestion: '建议明确具体情况类型和判断标准',
  },
  {
    phrase: '经医生判断',
    category: 'vague_language',
    level: 'low',
    description: '仅提及医生判断但未明确判断标准',
    suggestion: '建议同时明确判断的具体医学标准',
  },
  {
    phrase: '若发生',
    category: 'vague_language',
    level: 'low',
    description: '未明确发生后的具体处理措施',
    suggestion: '建议补充具体的后续处理措施',
  },
  {
    phrase: '情况允许时',
    category: 'vague_language',
    level: 'medium',
    description: '未明确什么情况算"允许"',
    suggestion: '建议明确具体的允许情形或条件',
  },
  {
    phrase: '由医院决定',
    category: 'vague_language',
    level: 'medium',
    description: '"由医院决定"未明确决定的具体标准或程序',
    suggestion: '建议明确决定的具体标准、程序或通知义务',
  },
  {
    phrase: '由医生决定',
    category: 'vague_language',
    level: 'low',
    description: '"由医生决定"未明确是哪位医生或判断标准',
    suggestion: '建议明确具体医生的资质要求或判断标准',
  },
];

/**
 * 单方面条款 - 仅约束患者而对医院免责的条款
 */
export const oneSidedTerms: RiskPhraseEntry[] = [
  {
    phrase: '医院有权',
    category: 'unilateral_terms',
    level: 'high',
    description: '单方面赋予医院权利而未明确相应义务，可能损害患者权益',
    suggestion: '建议修改为双方权利义务对等的条款，或明确医院行使权利的条件和程序',
    legalBasis: '《民法典》第一百三十条 民事主体按照自己的意愿依法行使民事权利',
  },
  {
    phrase: '患者必须',
    category: 'unilateral_terms',
    level: 'high',
    description: '单方面规定患者义务而未明确医院相应义务',
    suggestion: '建议修改为双方义务对等的条款',
    legalBasis: '《民法典》第一百三十条 民事主体按照自己的意愿依法行使民事权利',
  },
  {
    phrase: '患者应当',
    category: 'unilateral_terms',
    level: 'medium',
    description: '单方面规定患者义务而未明确医院相应义务',
    suggestion: '建议修改为双方义务对等的条款',
    legalBasis: '《民法典》第一百三十条 民事主体按照自己的意愿依法行使民事权利',
  },
  {
    phrase: '患者同意',
    category: 'unilateral_terms',
    level: 'medium',
    description: '要求患者单方面同意但未明确医院的告知义务',
    suggestion: '建议同时明确医院的告知内容和告知标准',
  },
  {
    phrase: '患者承诺',
    category: 'unilateral_terms',
    level: 'high',
    description: '要求患者单方面承诺但未明确对等条款',
    suggestion: '建议修改为双方承诺对等的条款',
    legalBasis: '《民法典》第一百三十条 民事主体按照自己的意愿依法行使民事权利',
  },
  {
    phrase: '概由患者',
    category: 'unilateral_terms',
    level: 'high',
    description: '单方面将责任推给患者',
    suggestion: '建议明确责任分担原则，根据过错程度划分',
    legalBasis: '《民法典》第一千一百六十五条 过错责任原则',
  },
  {
    phrase: '患者自行承担',
    category: 'unilateral_terms',
    level: 'high',
    description: '单方面要求患者自行承担风险和责任',
    suggestion: '建议明确风险分担原则，除非医院已尽到告知义务且患者知情同意',
    legalBasis: '《民法典》第一千一百六十五条 过错责任原则',
  },
  {
    phrase: '与医院无关',
    category: 'unilateral_terms',
    level: 'critical',
    description: '单方面免除医院可能存在的过错责任',
    suggestion: '此条款可能违反法律强制性规定，建议删除或修改为合法条款',
    legalBasis: '《民法典》第一百九十七条 合同无效情形',
  },
  {
    phrase: '医院不承担',
    category: 'unilateral_terms',
    level: 'high',
    description: '单方面免除医院责任',
    suggestion: '如医院存在过错，此条款可能无效。建议删除或修改为合法条款',
    legalBasis: '《民法典》第一千一百六十五条 过错责任原则',
  },
  {
    phrase: '不得追究',
    category: 'unilateral_terms',
    level: 'critical',
    description: '单方面禁止患者行使合法权利',
    suggestion: '此条款可能违反法律强制性规定，建议删除',
    legalBasis: '《民法典》第一百九十七条 合同无效情形',
  },
  {
    phrase: '无权要求',
    category: 'unilateral_terms',
    level: 'high',
    description: '单方面限制患者的合法权利',
    suggestion: '建议修改为双方权利义务对等的条款',
    legalBasis: '《民法典》第一百三十条 民事主体按照自己的意愿依法行使民事权利',
  },
  {
    phrase: '仅限',
    category: 'unilateral_terms',
    level: 'medium',
    description: '单方面限制患者的选择权',
    suggestion: '建议明确限制的具体范围和合理性',
  },
  {
    phrase: '不得异议',
    category: 'unilateral_terms',
    level: 'critical',
    description: '单方面禁止患者提出异议或投诉',
    suggestion: '此条款侵犯患者合法权利，建议删除',
    legalBasis: '《医疗纠纷预防和处理条例》',
  },
  {
    phrase: '患者放弃',
    category: 'unilateral_terms',
    level: 'high',
    description: '要求患者单方面放弃权利',
    suggestion: '建议明确患者放弃权利的具体范围和生效条件',
    legalBasis: '《民法典》第一百三十条 民事主体按照自己的意愿依法行使民事权利',
  },
  {
    phrase: '签字确认后',
    category: 'unilateral_terms',
    level: 'medium',
    description: '以签字后为由单方面免除医院责任',
    suggestion: '建议明确签字仅表示知情同意，不免除医院依法应承担的责任',
  },
];

/**
 * 违法条款 - 明确违反法律强制性规定的表述
 */
export const illegalTerms: RiskPhraseEntry[] = [
  {
    phrase: '概不负责',
    category: 'illegal_terms',
    level: 'critical',
    description: '绝对化免责条款，违反法律强制性规定',
    suggestion: '此条款违反《民法典》强制性规定，应删除。医院依法应对其过错承担赔偿责任',
    legalBasis: '《民法典》第一百九十七条 合同中的下列免责条款无效：(一)造成对方人身损害的；(二)因故意或者重大过失造成对方财产损失的',
  },
  {
    phrase: '概不承担',
    category: 'illegal_terms',
    level: 'critical',
    description: '绝对化免责条款，违反法律强制性规定',
    suggestion: '此条款违反《民法典》强制性规定，应删除',
    legalBasis: '《民法典》第一百九十七条',
  },
  {
    phrase: '一律不负责',
    category: 'illegal_terms',
    level: 'critical',
    description: '绝对化免责条款，违反法律强制性规定',
    suggestion: '此条款违反《民法典》强制性规定，应删除',
    legalBasis: '《民法典》第一百九十七条',
  },
  {
    phrase: '无论何种情况',
    category: 'illegal_terms',
    level: 'critical',
    description: '绝对化免责表述，违反法律强制性规定',
    suggestion: '此条款违反《民法典》强制性规定，应删除',
    legalBasis: '《民法典》第一百九十七条',
  },
  {
    phrase: '不得起诉',
    category: 'illegal_terms',
    level: 'critical',
    description: '剥夺患者诉权的条款，违反法律强制性规定',
    suggestion: '此条款违反《民事诉讼法》关于诉权的基本规定，应删除',
    legalBasis: '《民事诉讼法》第八条 公民、法人和其他组织的诉权受法律保护',
  },
  {
    phrase: '放弃诉讼权利',
    category: 'illegal_terms',
    level: 'critical',
    description: '单方面要求患者放弃诉讼权利',
    suggestion: '此条款违反法律强制性规定，应删除',
    legalBasis: '《民事诉讼法》第八条',
  },
  {
    phrase: '自愿放弃',
    category: 'illegal_terms',
    level: 'high',
    description: '以"自愿"为由要求患者放弃法定权利',
    suggestion: '涉及法定权利的放弃须符合法律规定，建议慎用',
    legalBasis: '《民法典》第一百三十条',
  },
  {
    phrase: '如有争议',
    category: 'illegal_terms',
    level: 'medium',
    description: '在争议解决条款中单方面限制患者权利',
    suggestion: '建议修改为双方对等的争议解决条款',
    legalBasis: '《医疗纠纷预防和处理条例》',
  },
  {
    phrase: '仅此一次',
    category: 'illegal_terms',
    level: 'medium',
    description: '以"仅此一次"为由免除医院责任',
    suggestion: '建议明确具体含义，避免误解',
  },
  {
    phrase: '本协议为最终协议',
    category: 'illegal_terms',
    level: 'high',
    description: '排除患者依法变更或撤销合同的权利',
    suggestion: '此条款可能侵犯患者的合法权利，建议修改',
    legalBasis: '《民法典》第一百九十七条',
  },
  {
    phrase: '不得仲裁',
    category: 'illegal_terms',
    level: 'high',
    description: '单方面排除仲裁作为争议解决方式',
    suggestion: '建议修改为双方对等的争议解决条款',
    legalBasis: '《仲裁法》第四条 当事人采用仲裁方式解决纠纷，应当双方自愿',
  },
  {
    phrase: '强制仲裁',
    category: 'illegal_terms',
    level: 'medium',
    description: '单方面强制患者接受仲裁',
    suggestion: '仲裁须双方自愿，建议修改为可选条款',
    legalBasis: '《仲裁法》第四条',
  },
  {
    phrase: '排除适用',
    category: 'illegal_terms',
    level: 'high',
    description: '单方面排除法律规定适用',
    suggestion: '法律强制性规定不得通过合同排除适用',
    legalBasis: '《民法典》第一百九十七条',
  },
  {
    phrase: '以本协议为准',
    category: 'illegal_terms',
    level: 'low',
    description: '强调合同优先但未明确与法律的关系',
    suggestion: '建议明确本协议不得违反法律强制性规定',
  },
  {
    phrase: '最终解释权',
    category: 'illegal_terms',
    level: 'high',
    description: '单方面享有最终解释权',
    suggestion: '建议删除或修改为双方协商解释',
    legalBasis: '《民法典》第四百六十六条 当事人对合同条款的理解有争议的，应当依据民法典的规定确定其真实含义',
  },
];

/**
 * 缺失告知 - 知情同意书应包含但可能缺失的关键告知内容
 */
export const missingDisclosureCategories = {
  /** 风险告知缺失 */
  riskDisclosure: {
    name: '风险告知',
    description: '缺少对医疗风险的具体告知',
    requiredForTypes: ['surgery', 'anesthesia', 'procedure', 'blood_transfusion', 'experimental'],
    severity: 10,
  },
  /** 收益告知缺失 */
  benefitDisclosure: {
    name: '收益告知',
    description: '缺少对医疗收益的具体告知',
    requiredForTypes: ['surgery', 'anesthesia', 'procedure'],
    severity: 7,
  },
  /** 替代方案缺失 */
  alternativeDisclosure: {
    name: '替代方案告知',
    description: '缺少对替代医疗方案的选择告知',
    requiredForTypes: ['surgery', 'procedure', 'experimental'],
    severity: 8,
  },
  /** 并发症告知缺失 */
  complicationDisclosure: {
    name: '并发症告知',
    description: '缺少对可能并发症的具体告知',
    requiredForTypes: ['surgery', 'anesthesia'],
    severity: 9,
  },
  /** 麻醉方式告知缺失 */
  anesthesiaDisclosure: {
    name: '麻醉方式告知',
    description: '缺少对麻醉方式的具体告知',
    requiredForTypes: ['surgery'],
    severity: 8,
  },
  /** 输血风险告知缺失 */
  transfusionDisclosure: {
    name: '输血风险告知',
    description: '缺少对输血风险的具体告知',
    requiredForTypes: ['blood_transfusion'],
    severity: 9,
  },
  /** 试验性质告知缺失 */
  experimentalDisclosure: {
    name: '试验性质告知',
    description: '缺少对临床试验性质的具体告知',
    requiredForTypes: ['experimental'],
    severity: 10,
  },
};

/**
 * 知情同意书必要段落
 */
export interface RequiredSection {
  type: ConsentSectionType;
  name: string;
  required: boolean;
}

export interface RequiredSectionsConfig {
  name: string;
  sections: RequiredSection[];
}

export const requiredSections: Record<string, RequiredSectionsConfig> = {
  surgery: {
    name: '手术知情同意书',
    sections: [
      { type: 'header', name: '标题', required: true },
      { type: 'patient_info', name: '患者信息', required: true },
      { type: 'diagnosis', name: '诊断', required: true },
      { type: 'proposed_treatment', name: '拟施手术', required: true },
      { type: 'risks_disclosure', name: '手术风险', required: true },
      { type: 'benefits_disclosure', name: '手术收益', required: true },
      { type: 'alternatives', name: '替代方案', required: true },
      { type: 'confirmation', name: '确认声明', required: true },
      { type: 'signature', name: '签名', required: true },
      { type: 'date', name: '日期', required: true },
    ],
  },
  anesthesia: {
    name: '麻醉知情同意书',
    sections: [
      { type: 'header', name: '标题', required: true },
      { type: 'patient_info', name: '患者信息', required: true },
      { type: 'diagnosis', name: '诊断', required: true },
      { type: 'proposed_treatment', name: '拟施麻醉', required: true },
      { type: 'risks_disclosure', name: '麻醉风险', required: true },
      { type: 'risks_disclosure', name: '并发症', required: true },
      { type: 'confirmation', name: '确认声明', required: true },
      { type: 'signature', name: '签名', required: true },
      { type: 'date', name: '日期', required: true },
    ],
  },
  procedure: {
    name: '特殊检查/操作知情同意书',
    sections: [
      { type: 'header', name: '标题', required: true },
      { type: 'patient_info', name: '患者信息', required: true },
      { type: 'diagnosis', name: '诊断', required: true },
      { type: 'proposed_treatment', name: '拟施操作', required: true },
      { type: 'risks_disclosure', name: '风险', required: true },
      { type: 'alternatives', name: '替代方案', required: false },
      { type: 'confirmation', name: '确认声明', required: true },
      { type: 'signature', name: '签名', required: true },
      { type: 'date', name: '日期', required: true },
    ],
  },
  blood_transfusion: {
    name: '输血知情同意书',
    sections: [
      { type: 'header', name: '标题', required: true },
      { type: 'patient_info', name: '患者信息', required: true },
      { type: 'diagnosis', name: '诊断', required: true },
      { type: 'proposed_treatment', name: '输血原因', required: true },
      { type: 'risks_disclosure', name: '输血风险', required: true },
      { type: 'confirmation', name: '确认声明', required: true },
      { type: 'signature', name: '签名', required: true },
      { type: 'date', name: '日期', required: true },
    ],
  },
  experimental: {
    name: '临床试验知情同意书',
    sections: [
      { type: 'header', name: '标题', required: true },
      { type: 'patient_info', name: '受试者信息', required: true },
      { type: 'proposed_treatment', name: '试验内容', required: true },
      { type: 'risks_disclosure', name: '风险告知', required: true },
      { type: 'benefits_disclosure', name: '收益告知', required: true },
      { type: 'alternatives', name: '替代方案', required: true },
      { type: 'confirmation', name: '知情声明', required: true },
      { type: 'signature', name: '签名', required: true },
      { type: 'date', name: '日期', required: true },
    ],
  },
  other: {
    name: '知情同意书',
    sections: [
      { type: 'header', name: '标题', required: true },
      { type: 'patient_info', name: '患者信息', required: true },
      { type: 'confirmation', name: '确认声明', required: true },
      { type: 'signature', name: '签名', required: true },
      { type: 'date', name: '日期', required: true },
    ],
  },
};

/**
 * 格式规范性检查项
 */
export const formatCheckItems = {
  /** 签名栏检查 */
  signatureBlock: {
    name: '签名栏完整性',
    checks: [
      { item: 'patientSignature', name: '患者签名栏', required: true },
      { item: 'doctorSignature', name: '医生签名栏', required: true },
      { item: 'guardianSignature', name: '监护人签名栏', required: false }, // 未成年人等需要
      { item: 'dateInfo', name: '日期填写栏', required: true },
    ],
  },
  /** 日期格式检查 */
  dateFormat: {
    name: '日期格式规范性',
    patterns: [
      /^\d{4}年\d{1,2}月\d{1,2}日$/,  // 2024年1月1日
      /^\d{4}-\d{1,2}-\d{1,2}$/,       // 2024-1-1
      /^\d{4}\/\d{1,2}\/\d{1,2}$/,     // 2024/1/1
    ],
  },
  /** 必填信息检查 */
  requiredInfo: {
    name: '必填信息完整性',
    checks: [
      { item: 'patientName', name: '患者姓名', required: true },
      { item: 'doctorName', name: '医生姓名', required: true },
      { item: 'documentType', name: '文件类型', required: true },
    ],
  },
};

/**
 * 获取所有风险短语
 */
export function getAllRiskPhrases(): RiskPhraseEntry[] {
  return [...vaguePhrases, ...oneSidedTerms, ...illegalTerms];
}

/**
 * 按类别获取风险短语
 */
export function getRiskPhrasesByCategory(category: RiskCategory): RiskPhraseEntry[] {
  const all = getAllRiskPhrases();
  return all.filter(p => p.category === category);
}

/**
 * 按风险等级获取风险短语
 */
export function getRiskPhrasesByLevel(level: RiskLevel): RiskPhraseEntry[] {
  const all = getAllRiskPhrases();
  return all.filter(p => p.level === level);
}