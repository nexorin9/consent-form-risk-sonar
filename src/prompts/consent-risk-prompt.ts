/**
 * 知情同意书风险分析提示词模板
 * LLM 风险分析使用的 prompt 模板
 */

import type { ConsentForm, ConsentSection, RiskLevel } from '../types';

/** 风险分析模式 */
export type RiskAnalysisMode =
  | 'full'      // 完整分析
  | 'quick'     // 快速分析
  | 'focused';  // 聚焦分析（针对特定段落）

/** LLM 分析配置 */
export interface LLMAnalysisConfig {
  /** 分析模式 */
  mode: RiskAnalysisMode;
  /** 是否包含公平性评估 */
  includeFairness: boolean;
  /** 是否包含隐藏风险检测 */
  includeHiddenRisks: boolean;
  /** 是否生成修改建议 */
  includeRemedies: boolean;
  /** 语言 */
  language: 'zh' | 'en';
}

/** 默认 LLM 分析配置 */
export const DEFAULT_LLM_CONFIG: LLMAnalysisConfig = {
  mode: 'full',
  includeFairness: true,
  includeHiddenRisks: true,
  includeRemedies: true,
  language: 'zh',
};

/**
 * 生成知情同意书风险分析的系统提示词
 */
export function generateSystemPrompt(config: LLMAnalysisConfig = DEFAULT_LLM_CONFIG): string {
  const language = config.language === 'zh' ? 'zh' : 'en';
  const systemPrompts: Record<string, string> = {
    zh: `你是一位专业的医疗法律顾问，专注于分析知情同意书的法律风险。
你的任务是分析知情同意书文本，识别潜在的法律风险点，并提供专业的修改建议。

分析维度包括：
1. 模糊表述 - 检测含糊不清、可能引起误解的表述
2. 单方面条款 - 检测只保护医院/医生而未保护患者权益的条款
3. 缺失告知 - 检测应告知但未告知的风险信息
4. 违法条款 - 检测违反法律法规的条款（如"概不负责"等无效免责条款）
5. 格式问题 - 检测签名栏、日期等格式规范性问题
6. 完整性问题 - 检测必要段落缺失
7. 公平性 - 评估条款对医患双方是否公平
8. 隐藏风险 - 检测不易被发现的潜在风险

你必须以 JSON 格式输出分析结果。`,
    en: `You are a professional medical legal consultant specializing in analyzing legal risks in informed consent forms.
Your task is to analyze informed consent text, identify potential legal risk points, and provide professional modification suggestions.

Analysis dimensions include:
1. Vague language - detecting ambiguous or potentially misleading expressions
2. One-sided terms - detecting terms that only protect hospital/doctor while neglecting patient rights
3. Missing disclosure - detecting risk information that should be disclosed but isn't
4. Illegal terms - detecting terms that violate laws and regulations
5. Format issues - detecting signature, date format and other standardization issues
6. Completeness - detecting missing required sections
7. Fairness - evaluating whether terms are fair to both parties
8. Hidden risks - detecting potential risks that are not easily discovered

You must output analysis results in JSON format.`,
  };

  return systemPrompts[language];
}

/**
 * 生成知情同意书分析的用户提示词
 */
export function generateUserPrompt(
  consentForm: ConsentForm,
  config: LLMAnalysisConfig = DEFAULT_LLM_CONFIG
): string {
  const { mode, includeFairness, includeHiddenRisks, includeRemedies, language } = config;

  // 构建段落文本
  const sectionsText = consentForm.sections
    .map(section => {
      const title = section.title ? `【${section.title}】` : '';
      return `${title}${section.content}`;
    })
    .join('\n\n');

  // 构建基础提示词
  const basePromptZh = `请分析以下知情同意书的法律风险：

文档类型：${consentForm.documentType}
文档标题：${consentForm.title}

正文内容：
${sectionsText}

`;

  const basePromptEn = `Please analyze the legal risks of the following informed consent form:

Document type: ${consentForm.documentType}
Document title: ${consentForm.title}

Content:
${sectionsText}

`;

  const basePrompt = language === 'zh' ? basePromptZh : basePromptEn;

  // 构建分析要求
  let analysisRequests = '';

  if (mode === 'quick') {
    analysisRequests = language === 'zh'
      ? '请进行快速风险扫描，识别最明显的3-5个风险点。'
      : 'Please perform a quick risk scan and identify the 3-5 most obvious risk points.';
  } else if (mode === 'focused') {
    analysisRequests = language === 'zh'
      ? '请聚焦于高风险段落进行深入分析。'
      : 'Please focus on high-risk sections for in-depth analysis.';
  } else {
    analysisRequests = language === 'zh'
      ? '请进行全面风险分析，覆盖所有分析维度。'
      : 'Please conduct a comprehensive risk analysis covering all dimensions.';
  }

  // 添加可选分析维度
  const optionalRequests: string[] = [];

  if (includeFairness) {
    optionalRequests.push(language === 'zh'
      ? '- 评估知情同意书整体公平性（医患权利义务是否对等）'
      : '- Evaluate overall fairness of the consent form');
  }

  if (includeHiddenRisks) {
    optionalRequests.push(language === 'zh'
      ? '- 特别注意发现隐藏的潜在风险'
      : '- Pay special attention to discovering hidden potential risks');
  }

  if (includeRemedies) {
    optionalRequests.push(language === 'zh'
      ? '- 为每个风险点提供具体的修改建议'
      : '- Provide specific modification suggestions for each risk point');
  }

  const optionalSection = optionalRequests.length > 0
    ? `\n\n分析要求：\n${optionalRequests.join('\n')}`
    : '';

  // 添加输出格式说明
  const outputFormatZh = `

输出格式要求（JSON）：
{
  "risks": [
    {
      "sectionId": "段落ID",
      "category": "风险类别（vague_language/one_sided_terms/missing_disclosure/illegal_terms/format_issues/completeness/unfair_terms/hidden_risk）",
      "level": "风险等级（low/medium/high/critical）",
      "description": "风险描述",
      "quote": "原文摘录",
      "location": {"lineStart": 行号, "lineEnd": 行号, "charStart": 字符位置, "charEnd": 字符位置},
      "explanation": "风险解释（为什么这是一个风险）",
      "suggestion": "修改建议（如果includeRemedies为true）"
    }
  ],
  "fairnessScore": 公平性评分 0-100（如果includeFairness为true）,
  "fairnessAnalysis": "公平性详细分析（如果includeFairness为true）",
  "hiddenRisks": [
    {
      "description": "隐藏风险描述",
      "reason": "为什么这是隐藏风险",
      "potentialImpact": "潜在影响"
    }
  ]（如果includeHiddenRisks为true）,
  "overallSuggestions": ["总体修改建议"]
}`;

  const outputFormatEn = `

Output format requirements (JSON):
{
  "risks": [
    {
      "sectionId": "section ID",
      "category": "risk category (vague_language/one_sided_terms/missing_disclosure/illegal_terms/format_issues/completeness/unfair_terms/hidden_risk)",
      "level": "risk level (low/medium/high/critical)",
      "description": "risk description",
      "quote": "original text excerpt",
      "location": {"lineStart": line number, "lineEnd": line number, "charStart": char position, "charEnd": char position},
      "explanation": "risk explanation (why this is a risk)",
      "suggestion": "modification suggestion (if includeRemedies is true)"
    }
  ],
  "fairnessScore": fairness score 0-100 (if includeFairness is true),
  "fairnessAnalysis": "detailed fairness analysis (if includeFairness is true)",
  "hiddenRisks": [
    {
      "description": "hidden risk description",
      "reason": "why this is a hidden risk",
      "potentialImpact": "potential impact"
    }
  ] (if includeHiddenRisks is true),
  "overallSuggestions": ["overall modification suggestions"]
}`;

  const outputFormat = language === 'zh' ? outputFormatZh : outputFormatEn;

  return basePrompt + analysisRequests + optionalSection + outputFormat;
}

/**
 * 生成风险解释提示词
 */
export function generateRiskExplanationPrompt(
  riskDescription: string,
  riskQuote: string,
  language: 'zh' | 'en' = 'zh'
): string {
  const prompts: Record<string, string> = {
    zh: `请解释以下知情同意书风险点：

风险描述：${riskDescription}
原文摘录："${riskQuote}"

请从法律角度解释这个风险点的严重性和潜在后果。
要求输出 JSON 格式：{"explanation": "解释内容", "legalBasis": "相关法律依据"}`,
    en: `Please explain the following informed consent risk point:

Risk description: ${riskDescription}
Original text excerpt: "${riskQuote}"

Please explain the severity and potential consequences of this risk point from a legal perspective.
Output in JSON format: {"explanation": "explanation content", "legalBasis": "relevant legal basis"}`,
  };

  return prompts[language];
}

/**
 * 生成修改建议提示词
 */
export function generateRemedyPrompt(
  riskDescription: string,
  riskQuote: string,
  language: 'zh' | 'en' = 'zh'
): string {
  const prompts: Record<string, string> = {
    zh: `请为以下知情同意书风险点提供修改建议：

风险描述：${riskDescription}
原文摘录："${riskQuote}"

请提供具体的修改建议，包括：
1. 应该如何修改原文
2. 修改后的参考文本
3. 修改的理由

要求输出 JSON 格式：
{
  "originalText": "原文",
  "suggestedText": "建议修改后的文本",
  "reason": "修改理由"
}`,
    en: `Please provide modification suggestions for the following informed consent risk point:

Risk description: ${riskDescription}
Original text excerpt: "${riskQuote}"

Please provide specific modification suggestions including:
1. How the original text should be modified
2. Reference text after modification
3. Reason for modification

Output in JSON format:
{
  "originalText": "original text",
  "suggestedText": "suggested modified text",
  "reason": "reason for modification"
}`,
  };

  return prompts[language];
}

/**
 * 生成公平性评估提示词
 */
export function generateFairnessPrompt(
  consentForm: ConsentForm,
  existingRisks: string[],
  language: 'zh' | 'en' = 'zh'
): string {
  const sectionsText = consentForm.sections
    .map(section => {
      const title = section.title ? `【${section.title}】` : '';
      return `${title}${section.content}`;
    })
    .join('\n\n');

  const prompts: Record<string, string> = {
    zh: `请评估以下知情同意书的公平性：

文档类型：${consentForm.documentType}
文档标题：${consentForm.title}

正文内容：
${sectionsText}

已知风险点：
${existingRisks.join('\n')}

请评估：
1. 医患双方的权利义务是否对等
2. 是否有明显偏向医院/医生一方的条款
3. 患者的知情权、选择权、同意权是否得到保障
4. 整体条款是否公平合理

要求输出 JSON 格式：
{
  "fairnessScore": 0-100的评分,
  "analysis": "详细分析",
  "issues": ["发现的不公平条款列表"],
  "recommendations": ["改进建议"]
}`,
    en: `Please evaluate the fairness of the following informed consent form:

Document type: ${consentForm.documentType}
Document title: ${consentForm.title}

Content:
${sectionsText}

Known risk points:
${existingRisks.join('\n')}

Please evaluate:
1. Whether rights and obligations of both parties are balanced
2. Whether there are terms that clearly favor the hospital/doctor
3. Whether patient's right to know, choose, and consent are protected
4. Whether overall terms are fair and reasonable

Output in JSON format:
{
  "fairnessScore": score 0-100,
  "analysis": "detailed analysis",
  "issues": ["list of unfair terms found"],
  "recommendations": ["improvement suggestions"]
}`,
  };

  return prompts[language];
}

/**
 * 生成隐藏风险检测提示词
 */
export function generateHiddenRiskPrompt(
  consentForm: ConsentForm,
  language: 'zh' | 'en' = 'zh'
): string {
  const sectionsText = consentForm.sections
    .map(section => {
      const title = section.title ? `【${section.title}】` : '';
      return `${title}${section.content}`;
    })
    .join('\n\n');

  const prompts: Record<string, string> = {
    zh: `请仔细分析以下知情同意书，寻找不易被发现的隐藏风险：

文档类型：${consentForm.documentType}
文档标题：${consentForm.title}

正文内容：
${sectionsText}

请特别注意发现以下类型的隐藏风险：
1. 在特定条件下才会暴露的风险
2. 累积性风险（单独看没问题，但组合起来有风险）
3. 专业性强的风险（非医学专业难以理解）
4. 语义陷阱（表面看起来没问题，但实际有其他含义）
5. 缺失的关联风险（提到A但未提及与A相关的B风险）

要求输出 JSON 格式：
{
  "hiddenRisks": [
    {
      "description": "隐藏风险描述",
      "location": "在原文中的位置",
      "reason": "为什么这是隐藏风险",
      "discoveryDifficulty": "发现难度（easy/medium/hard）",
      "potentialImpact": "潜在影响",
      "severity": "严重程度（low/medium/high/critical）"
    }
  ]
}`,
    en: `Please carefully analyze the following informed consent form and look for hidden risks that are not easily discovered:

Document type: ${consentForm.documentType}
Document title: ${consentForm.title}

Content:
${sectionsText}

Please pay special attention to discovering the following types of hidden risks:
1. Risks that only become apparent under specific conditions
2. Cumulative risks (not problematic alone, but risky in combination)
3. Highly professional risks (difficult for non-medical professionals to understand)
4. Semantic traps (seemingly fine on the surface but have other meanings)
5. Missing related risks (mentions A but fails to mention risk B related to A)

Output in JSON format:
{
  "hiddenRisks": [
    {
      "description": "hidden risk description",
      "location": "location in original text",
      "reason": "why this is a hidden risk",
      "discoveryDifficulty": "discovery difficulty (easy/medium/hard)",
      "potentialImpact": "potential impact",
      "severity": "severity (low/medium/high/critical)"
    }
  ]
}`,
  };

  return prompts[language];
}

/**
 * 解析 LLM 返回的 JSON 响应
 */
export function parseLLMResponse<T>(response: string): T | null {
  try {
    // 尝试直接解析
    return JSON.parse(response) as T;
  } catch {
    // 尝试提取 JSON 部分
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * 风险类别映射（英文到中文）
 */
export const RISK_CATEGORY_MAP: Record<string, string> = {
  vague_language: 'vague_language',
  one_sided_terms: 'unilateral_terms',
  missing_disclosure: 'missing_disclosure',
  illegal_terms: 'illegal_terms',
  format_issues: 'format_issues',
  completeness: 'completeness',
  unfair_terms: 'unfair_terms',
  hidden_risk: 'hidden_risk',
};

/**
 * 风险等级映射
 */
export const RISK_LEVEL_MAP: Record<string, RiskLevel> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
  critical: 'critical',
};
