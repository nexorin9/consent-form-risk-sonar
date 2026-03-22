/**
 * 文本相似度检测模块
 * 检测知情同意书与标准模板的偏离度，发现可疑的复制内容
 */

import { ConsentForm, ConsentSection } from '../types';

/** 标准模板条目 */
export interface StandardTemplate {
  id: string;
  name: string;
  nameZh: string;
  type: 'surgery' | 'anesthesia' | 'procedure' | 'blood_transfusion' | 'experimental' | 'other';
  version: string;
  content: string;
  sections: TemplateSection[];
  createdAt: string;
  hash: string;
}

/** 模板段落 */
export interface TemplateSection {
  title?: string;
  content: string;
  type: string;
  language: 'zh' | 'en' | 'mixed';
}

/** 相似度分析结果 */
export interface SimilarityResult {
  templateId: string;
  templateName: string;
  overallSimilarity: number;
  sectionSimilarities: SectionSimilarity[];
  deviations: Deviation[];
  suspiciousSections: SuspiciousSection[];
  riskScore: number;
}

/** 段落相似度 */
export interface SectionSimilarity {
  sectionIndex: number;
  sectionType: string;
  originalContent: string;
  templateContent: string;
  similarity: number;
  method: 'exact' | 'fuzzy' | 'semantic';
}

/** 偏离详情 */
export interface Deviation {
  sectionIndex: number;
  sectionType: string;
  type: DeviationType;
  description: string;
  severity: 'low' | 'medium' | 'high';
  originalText?: string;
  suggestedText?: string;
}

/** 偏离类型 */
export type DeviationType =
  | 'added'           // 新增内容
  | 'removed'         // 缺失内容
  | 'modified'        // 修改内容
  | 'reordered';      // 顺序调整

/** 可疑段落 */
export interface SuspiciousSection {
  sectionIndex: number;
  sectionType: string;
  reason: string;
  similarity: number;
  copiedFrom?: string;
}

/** 模板库 */
interface TemplateLibrary {
  templates: StandardTemplate[];
  lastLoaded: string;
}

/** 内部状态 */
const templateLibrary: TemplateLibrary = {
  templates: [],
  lastLoaded: '',
};

/**
 * 计算两个字符串的 Jaccard 相似度（基于词集合）
 */
function jaccardSimilarity(text1: string, text2: string): number {
  if (!text1 || !text2) return 0;

  const tokens1 = tokenize(text1);
  const tokens2 = tokenize(text2);

  if (tokens1.length === 0 && tokens2.length === 0) return 1;
  if (tokens1.length === 0 || tokens2.length === 0) return 0;

  const set1 = new Set(tokens1);
  const set2 = new Set(tokens2);

  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);

  return intersection.size / union.size;
}

/**
 * 计算两个字符串的余弦相似度（基于 n-gram）
 */
function cosineSimilarity(text1: string, text2: string, n: number = 2): number {
  if (!text1 || !text2) return 0;

  const ngrams1 = getNGrams(text1, n);
  const ngrams2 = getNGrams(text2, n);

  if (ngrams1.length === 0 && ngrams2.length === 0) return 1;
  if (ngrams1.length === 0 || ngrams2.length === 0) return 0;

  const vector1 = buildNGramVector(ngrams1);
  const vector2 = buildNGramVector(ngrams2);

  // 计算点积
  let dotProduct = 0;
  for (const key of Object.keys(vector1)) {
    if (vector2[key]) {
      dotProduct += vector1[key] * vector2[key];
    }
  }

  // 计算模
  const magnitude1 = Math.sqrt(Object.values(vector1).reduce((sum, v) => sum + v * v, 0));
  const magnitude2 = Math.sqrt(Object.values(vector2).reduce((sum, v) => sum + v * v, 0));

  if (magnitude1 === 0 || magnitude2 === 0) return 0;

  return dotProduct / (magnitude1 * magnitude2);
}

/**
 * 计算 Levenshtein 相似度（编辑距离）
 */
function levenshteinSimilarity(text1: string, text2: string): number {
  if (!text1 && !text2) return 1;
  if (!text1 || !text2) return 0;
  if (text1 === text2) return 1;

  const len1 = text1.length;
  const len2 = text2.length;

  // 优化：对于过长文本，使用快速失败
  const maxLen = Math.max(len1, len2);
  if (maxLen > 1000) {
    // 对长文本使用采样
    const sample1 = sampleText(text1, 100);
    const sample2 = sampleText(text2, 100);
    return levenshteinSimilarity(sample1, sample2);
  }

  const matrix: number[][] = [];

  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = text1[i - 1] === text2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // 删除
        matrix[i][j - 1] + 1,      // 插入
        matrix[i - 1][j - 1] + cost // 替换
      );
    }
  }

  const distance = matrix[len1][len2];
  return 1 - distance / maxLen;
}

/**
 * 对长文本进行采样
 */
function sampleText(text: string, sampleSize: number): string {
  if (text.length <= sampleSize) return text;

  // 均匀采样
  const step = Math.floor(text.length / sampleSize);
  let sampled = '';
  for (let i = 0; i < sampleSize; i++) {
    sampled += text.charAt(i * step);
  }
  return sampled;
}

/**
 * 分词（简单的中文按字符，英文按单词）
 */
function tokenize(text: string): string[] {
  const tokens: string[] = [];

  // 中文：按字符
  const chineseChars = text.match(/[\u4e00-\u9fff]/g) || [];
  tokens.push(...chineseChars);

  // 英文：按单词
  const englishWords = text.match(/[a-zA-Z]+/g) || [];
  tokens.push(...englishWords.map(w => w.toLowerCase()));

  return tokens;
}

/**
 * 获取 n-gram
 */
function getNGrams(text: string, n: number): string[] {
  const tokens = tokenize(text);
  const ngrams: string[] = [];

  for (let i = 0; i <= tokens.length - n; i++) {
    ngrams.push(tokens.slice(i, i + n).join('_'));
  }

  return ngrams;
}

/**
 * 构建 n-gram 向量
 */
function buildNGramVector(ngrams: string[]): Record<string, number> {
  const vector: Record<string, number> = {};

  for (const gram of ngrams) {
    vector[gram] = (vector[gram] || 0) + 1;
  }

  return vector;
}

/**
 * 计算综合相似度（结合多种方法）
 */
function calculateComprehensiveSimilarity(text1: string, text2: string): { similarity: number; method: 'exact' | 'fuzzy' | 'semantic' } {
  // 快速检查：完全相同
  if (text1 === text2) {
    return { similarity: 1, method: 'exact' };
  }

  // 检查：包含关系（可能是修改版本）
  if (text1.includes(text2) || text2.includes(text1)) {
    const shorter = text1.length < text2.length ? text1 : text2;
    const longer = text1.length < text2.length ? text2 : text1;
    const ratio = shorter.length / longer.length;
    return { similarity: ratio * 0.95, method: 'fuzzy' };
  }

  // 计算多种相似度
  const jaccard = jaccardSimilarity(text1, text2);
  const cosine = cosineSimilarity(text1, text2);
  const levenshtein = levenshteinSimilarity(text1, text2);

  // 加权平均：余弦相似度通常更可靠
  const combined = (jaccard * 0.2 + cosine * 0.5 + levenshtein * 0.3);

  return {
    similarity: Math.min(combined, 0.99), // 避免 100% 匹配（除非完全相同）
    method: combined > 0.8 ? 'fuzzy' : 'semantic',
  };
}

/**
 * 加载标准模板
 */
export async function loadStandardTemplates(): Promise<StandardTemplate[]> {
  // 如果已经加载，直接返回缓存
  if (templateLibrary.templates.length > 0) {
    return templateLibrary.templates;
  }

  // 动态导入内置模板
  const templates = await loadBuiltInTemplates();
  templateLibrary.templates = templates;
  templateLibrary.lastLoaded = new Date().toISOString();

  return templates;
}

/**
 * 加载内置标准模板
 */
async function loadBuiltInTemplates(): Promise<StandardTemplate[]> {
  // 手术知情同意书标准模板
  const surgeryTemplate: StandardTemplate = {
    id: 'std_surgery_v1',
    name: 'Standard Surgery Consent',
    nameZh: '手术知情同意书标准模板',
    type: 'surgery',
    version: '1.0',
    content: getSurgeryTemplateContent(),
    sections: parseTemplateSections(getSurgeryTemplateContent()),
    createdAt: '2024-01-01T00:00:00Z',
    hash: hashString(getSurgeryTemplateContent()),
  };

  // 麻醉知情同意书标准模板
  const anesthesiaTemplate: StandardTemplate = {
    id: 'std_anesthesia_v1',
    name: 'Standard Anesthesia Consent',
    nameZh: '麻醉知情同意书标准模板',
    type: 'anesthesia',
    version: '1.0',
    content: getAnesthesiaTemplateContent(),
    sections: parseTemplateSections(getAnesthesiaTemplateContent()),
    createdAt: '2024-01-01T00:00:00Z',
    hash: hashString(getAnesthesiaTemplateContent()),
  };

  // 特殊检查/操作知情同意书标准模板
  const procedureTemplate: StandardTemplate = {
    id: 'std_procedure_v1',
    name: 'Standard Procedure Consent',
    nameZh: '特殊检查/操作知情同意书标准模板',
    type: 'procedure',
    version: '1.0',
    content: getProcedureTemplateContent(),
    sections: parseTemplateSections(getProcedureTemplateContent()),
    createdAt: '2024-01-01T00:00:00Z',
    hash: hashString(getProcedureTemplateContent()),
  };

  return [surgeryTemplate, anesthesiaTemplate, procedureTemplate];
}

/**
 * 获取手术知情同意书标准模板内容
 */
function getSurgeryTemplateContent(): string {
  return `手术知情同意书

患者姓名：__________ 住院号：__________ 床号：__________
科室：__________ 诊断：__________

一、拟施手术
1. 手术名称：__________
2. 手术方式：__________
3. 手术目的：__________
4. 手术日期：__________
5. 主刀医生：__________

二、手术风险告知
1. 麻醉风险：包括但不限于过敏反应、呼吸抑制、心血管意外等。
2. 术中风险：包括但不限于出血、感染、脏器损伤、神经损伤等。
3. 术后风险：包括但不限于切口感染、切口裂开、肺部感染、深静脉血栓等。
4. 其他不可预见的风险。

三、替代方案
1. 保守治疗：__________
2. 微创手术：__________
3. 其他治疗方案：__________

四、手术收益
1. 预期治疗效果：__________
2. 可能的生活质量改善：__________

五、患者声明
1. 我已充分了解上述手术内容，包括手术目的、方式、风险及替代方案。
2. 我理解手术存在一定风险，可能发生上述并发症甚至危及生命。
3. 我自愿接受手术，并授权医师在紧急情况下采取必要救治措施。
4. 我确认所提供的患者信息真实准确。

患者签名：__________ 日期：__________
监护人签名（如适用）：__________ 日期：__________

医生签名：__________ 日期：__________
医生声明：我已向患者及监护人详细说明手术相关情况，患者表示理解并同意手术。`;
}

/**
 * 获取麻醉知情同意书标准模板内容
 */
function getAnesthesiaTemplateContent(): string {
  return `麻醉知情同意书

患者姓名：__________ 住院号：__________ 床号：__________
科室：__________ 诊断：__________

一、拟施麻醉
1. 麻醉方式：全身麻醉/椎管内麻醉/神经阻滞麻醉/局部麻醉
2. 麻醉目的：__________
3. 手术名称：__________
4. 麻醉医生：__________

二、麻醉风险告知
1. 全身麻醉风险：包括但不限于过敏反应、恶性高热、呼吸抑制、牙齿损伤、喉痉挛、支气管痉挛、肺炎、认知功能障碍等。
2. 椎管内麻醉风险：包括但不限于头痛、神经损伤、感染、出血、低血压、尿潴留等。
3. 神经阻滞麻醉风险：包括但不限于神经损伤、出血、感染、气胸、局麻药中毒等。
4. 局部麻醉风险：包括但不限于过敏反应、局麻药中毒等。
5. 其他风险：包括但不限于麻醉后恶心呕吐、咽喉疼痛、声音嘶哑等。

三、既往病史及过敏史
1. 高血压：有无__________
2. 心脏病：有无__________
3. 糖尿病：有无__________
4. 哮喘/肺部疾病：有无__________
5. 麻醉史：__________
6. 药物过敏史：__________

四、患者声明
1. 我已充分了解上述麻醉内容，包括麻醉方式及可能的风险。
2. 我理解麻醉存在一定风险，可能发生上述并发症。
3. 我自愿接受麻醉，并授权麻醉医师在必要时调整麻醉方案。
4. 我确认所提供的病史信息真实准确。

患者签名：__________ 日期：__________
监护人签名（如适用）：__________ 日期：__________

麻醉医生签名：__________ 日期：__________
麻醉医生声明：我已向患者及监护人详细说明麻醉相关情况，患者表示理解并同意麻醉。`;
}

/**
 * 获取特殊检查/操作知情同意书标准模板内容
 */
function getProcedureTemplateContent(): string {
  return `特殊检查/操作知情同意书

患者姓名：__________ 住院号：__________ 床号：__________
科室：__________ 诊断：__________

一、拟施检查/操作
1. 检查/操作名称：__________
2. 检查/操作目的：__________
3. 检查/操作方式：__________
4. 主诊医生：__________

二、检查/操作风险告知
1. 直接相关风险：__________
2. 麻醉/镇静相关风险（如适用）：__________
3. 并发症：__________
4. 罕见但严重的风险：__________

三、注意事项
1. 检查前准备：__________
2. 检查后注意事项：__________
3. 可能的不适：__________

四、替代方案
1. 无创替代方案：__________
2. 其他可选项：__________

五、患者声明
1. 我已充分了解上述检查/操作内容。
2. 我理解检查/操作存在一定风险。
3. 我自愿接受检查/操作。
4. 我确认所提供的患者信息真实准确。

患者签名：__________ 日期：__________
监护人签名（如适用）：__________ 日期：__________

医生签名：__________ 日期：__________
医生声明：我已向患者及监护人详细说明检查/操作相关情况，患者表示理解并同意。`;
}

/**
 * 解析模板内容为段落
 */
function parseTemplateSections(content: string): TemplateSection[] {
  const lines = content.split(/\r?\n/);
  const sections: TemplateSection[] = [];
  let currentSection: TemplateSection | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // 检测段落标题
    const isHeading = /^[一二三四五六七八九十\d]+[.、:：)）]/.test(trimmed) ||
                      /^[（(][一二三四五六七八九十\d]+[）)]/.test(trimmed);

    if (isHeading && currentSection) {
      // 保存当前段落
      sections.push(currentSection);
      currentSection = {
        content: trimmed,
        type: detectSectionType(trimmed),
        language: 'zh',
      };
    } else if (isHeading) {
      currentSection = {
        content: trimmed,
        type: detectSectionType(trimmed),
        language: 'zh',
      };
    } else if (currentSection) {
      currentSection.content += '\n' + trimmed;
    } else {
      currentSection = {
        content: trimmed,
        type: 'other',
        language: 'zh',
      };
    }
  }

  if (currentSection) {
    sections.push(currentSection);
  }

  return sections;
}

/**
 * 检测段落类型
 */
function detectSectionType(text: string): string {
  if (/拟施|手术|检查|操作/.test(text)) return 'proposed_treatment';
  if (/风险|并发症|不良/.test(text)) return 'risks_disclosure';
  if (/替代|其他方案|备选/.test(text)) return 'alternatives';
  if (/收益|好处|效果/.test(text)) return 'benefits_disclosure';
  if (/声明|确认|理解|同意|自愿/.test(text)) return 'confirmation';
  if (/签名|签字/.test(text)) return 'signature';
  if (/日期/.test(text)) return 'date';
  if (/患者|姓名|住院/.test(text)) return 'patient_info';
  return 'other';
}

/**
 * 简单哈希函数
 */
function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16);
}

/**
 * 计算知情同意书与标准模板的相似度
 */
export async function calculateSimilarity(
  consentForm: ConsentForm,
  templateId?: string
): Promise<SimilarityResult[]> {
  const templates = await loadStandardTemplates();

  // 选择目标模板
  const targetTemplates = templateId
    ? templates.filter(t => t.id === templateId)
    : templates.filter(t => t.type === consentForm.documentType || t.type === 'other');

  const results: SimilarityResult[] = [];

  for (const template of targetTemplates) {
    const result = analyzeSimilarity(consentForm, template);
    results.push(result);
  }

  // 按相似度降序排序
  results.sort((a, b) => b.overallSimilarity - a.overallSimilarity);

  return results;
}

/**
 * 分析相似度
 */
function analyzeSimilarity(consentForm: ConsentForm, template: StandardTemplate): SimilarityResult {
  const sectionSimilarities: SectionSimilarity[] = [];
  const deviations: Deviation[] = [];
  const suspiciousSections: SuspiciousSection[] = [];

  const originalSections = consentForm.sections;
  const templateSections = template.sections;

  // 计算整体文本相似度
  const overallTextSimilarity = calculateComprehensiveSimilarity(
    consentForm.rawText,
    template.content
  );

  // 段落级别相似度分析
  let totalSimilarity = 0;
  let matchedCount = 0;

  for (let i = 0; i < originalSections.length; i++) {
    const section = originalSections[i];

    // 查找最相似的模板段落
    let bestMatch: { similarity: number; method: 'exact' | 'fuzzy' | 'semantic'; templateSection: TemplateSection } | null = null;

    for (const tmplSection of templateSections) {
      const sim = calculateComprehensiveSimilarity(section.content, tmplSection.content);
      if (!bestMatch || sim.similarity > bestMatch.similarity) {
        bestMatch = { similarity: sim.similarity, method: sim.method, templateSection: tmplSection };
      }
    }

    if (bestMatch) {
      sectionSimilarities.push({
        sectionIndex: i,
        sectionType: section.type,
        originalContent: section.content.substring(0, 100),
        templateContent: bestMatch.templateSection.content.substring(0, 100),
        similarity: bestMatch.similarity,
        method: bestMatch.method,
      });

      totalSimilarity += bestMatch.similarity;
      matchedCount++;

      // 检测可疑复制
      if (bestMatch.similarity > 0.95) {
        suspiciousSections.push({
          sectionIndex: i,
          sectionType: section.type,
          reason: '与标准模板几乎完全相同',
          similarity: bestMatch.similarity,
          copiedFrom: template.nameZh,
        });
      } else if (bestMatch.similarity < 0.3 && section.content.length > 50) {
        // 内容差异大且长度较长，可能是新增内容
        deviations.push({
          sectionIndex: i,
          sectionType: section.type,
          type: 'added',
          description: '与标准模板差异较大，可能是新增内容',
          severity: 'low',
          originalText: section.content.substring(0, 50),
        });
      }
    }
  }

  // 检测缺失的段落（标准模板有但知情同意书没有）
  for (let i = 0; i < templateSections.length; i++) {
    const tmplSection = templateSections[i];
    const found = originalSections.find(
      s => calculateComprehensiveSimilarity(s.content, tmplSection.content).similarity > 0.5
    );

    if (!found) {
      deviations.push({
        sectionIndex: -1,
        sectionType: detectSectionType(tmplSection.content),
        type: 'removed',
        description: `标准模板中包含但当前文档缺失：${tmplSection.content.substring(0, 30)}...`,
        severity: 'medium',
        suggestedText: tmplSection.content,
      });
    }
  }

  // 计算综合相似度
  const avgSimilarity = matchedCount > 0 ? totalSimilarity / matchedCount : 0;
  const overallSimilarity = (overallTextSimilarity.similarity * 0.4 + avgSimilarity * 0.6);

  // 计算风险评分（基于偏离度和可疑复制）
  let riskScore = 0;

  // 偏离度高增加风险
  const deviationCount = deviations.length;
  riskScore += Math.min(deviationCount * 5, 25);

  // 可疑复制增加风险
  const suspiciousCount = suspiciousSections.length;
  riskScore += Math.min(suspiciousCount * 10, 25);

  // 相似度低于阈值增加风险
  if (overallSimilarity < 0.7) {
    riskScore += 20;
  } else if (overallSimilarity < 0.85) {
    riskScore += 10;
  }

  // 段落差异过多
  const lowSimilaritySections = sectionSimilarities.filter(s => s.similarity < 0.5).length;
  riskScore += Math.min(lowSimilaritySections * 5, 15);

  return {
    templateId: template.id,
    templateName: template.nameZh,
    overallSimilarity: Math.round(overallSimilarity * 100) / 100,
    sectionSimilarities,
    deviations,
    suspiciousSections,
    riskScore: Math.min(Math.round(riskScore), 100),
  };
}

/**
 * 检测偏离标准模板的段落
 */
export async function detectTemplateDeviation(
  consentForm: ConsentForm,
  templateId?: string
): Promise<Deviation[]> {
  const results = await calculateSimilarity(consentForm, templateId);

  if (results.length === 0) {
    return [];
  }

  // 返回偏离度最高（风险最大）的模板的偏离详情
  const highestRiskResult = results.reduce((max, r) => r.riskScore > max.riskScore ? r : max);

  return highestRiskResult.deviations;
}

/**
 * 发现可疑的复制内容
 */
export async function findSuspiciousCopies(
  consentForm: ConsentForm,
  threshold: number = 0.95
): Promise<SuspiciousSection[]> {
  const results = await calculateSimilarity(consentForm);

  const allSuspicious: SuspiciousSection[] = [];

  for (const result of results) {
    const filtered = result.suspiciousSections.filter(s => s.similarity >= threshold);
    allSuspicious.push(...filtered);
  }

  // 去重（基于段落索引）
  const seen = new Set<number>();
  return allSuspicious.filter(s => {
    if (seen.has(s.sectionIndex)) return false;
    seen.add(s.sectionIndex);
    return true;
  });
}

/**
 * 清除模板缓存（用于重新加载）
 */
export function clearTemplateCache(): void {
  templateLibrary.templates = [];
  templateLibrary.lastLoaded = '';
}
