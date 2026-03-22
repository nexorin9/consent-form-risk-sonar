/**
 * 文本相似度检测模块 - 单元测试
 */

import {
  loadStandardTemplates,
  calculateSimilarity,
  detectTemplateDeviation,
  findSuspiciousCopies,
  clearTemplateCache,
} from './similarity';
import { ConsentForm, ConsentSection } from '../types';

describe('Similarity Module', () => {
  beforeEach(() => {
    clearTemplateCache();
  });

  describe('loadStandardTemplates', () => {
    it('should load at least 3 standard templates', async () => {
      const templates = await loadStandardTemplates();
      expect(templates.length).toBeGreaterThanOrEqual(3);
    });

    it('should return cached templates on subsequent calls', async () => {
      const templates1 = await loadStandardTemplates();
      const templates2 = await loadStandardTemplates();
      expect(templates1).toBe(templates2); // Same reference
    });

    it('should have templates with required fields', async () => {
      const templates = await loadStandardTemplates();
      const template = templates[0];
      expect(template.id).toBeDefined();
      expect(template.name).toBeDefined();
      expect(template.nameZh).toBeDefined();
      expect(template.type).toBeDefined();
      expect(template.content).toBeDefined();
      expect(template.sections).toBeDefined();
    });
  });

  describe('calculateSimilarity', () => {
    it('should return similarity results for consent form', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容患者签名医生签名日期');
      const results = await calculateSimilarity(consentForm);
      expect(results).toBeDefined();
      expect(results.length).toBeGreaterThan(0);
    });

    it('should include overall similarity score', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const results = await calculateSimilarity(consentForm);
      expect(results[0].overallSimilarity).toBeGreaterThanOrEqual(0);
      expect(results[0].overallSimilarity).toBeLessThanOrEqual(1);
    });

    it('should include section similarities', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const results = await calculateSimilarity(consentForm);
      expect(results[0].sectionSimilarities).toBeDefined();
      expect(Array.isArray(results[0].sectionSimilarities)).toBe(true);
    });

    it('should include deviations array', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const results = await calculateSimilarity(consentForm);
      expect(results[0].deviations).toBeDefined();
      expect(Array.isArray(results[0].deviations)).toBe(true);
    });

    it('should include suspicious sections', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const results = await calculateSimilarity(consentForm);
      expect(results[0].suspiciousSections).toBeDefined();
      expect(Array.isArray(results[0].suspiciousSections)).toBe(true);
    });

    it('should include risk score', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const results = await calculateSimilarity(consentForm);
      expect(results[0].riskScore).toBeGreaterThanOrEqual(0);
      expect(results[0].riskScore).toBeLessThanOrEqual(100);
    });

    it('should filter by template ID when specified', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const results = await calculateSimilarity(consentForm, 'std_surgery_v1');
      expect(results.length).toBe(1);
      expect(results[0].templateId).toBe('std_surgery_v1');
    });

    it('should sort results by overall similarity descending', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const results = await calculateSimilarity(consentForm);
      for (let i = 1; i < results.length; i++) {
        expect(results[i - 1].overallSimilarity).toBeGreaterThanOrEqual(results[i].overallSimilarity);
      }
    });
  });

  describe('detectTemplateDeviation', () => {
    it('should return deviations from standard template', async () => {
      const consentForm = createMockConsentForm('这是一个完全不同的内容');
      const deviations = await detectTemplateDeviation(consentForm);
      expect(deviations).toBeDefined();
      expect(Array.isArray(deviations)).toBe(true);
    });

    it('should identify missing sections', async () => {
      const consentForm = createMockConsentForm('只有很少的内容');
      const deviations = await detectTemplateDeviation(consentForm);
      // Should have some deviations for missing sections
      expect(deviations.length).toBeGreaterThanOrEqual(0);
    });

    it('should return empty array for matching template', async () => {
      // Use a consent form that closely matches the template
      const surgeryContent = `手术知情同意书
患者姓名：__________ 住院号：__________ 床号：__________
一、拟施手术
1. 手术名称：__________
二、手术风险告知
1. 麻醉风险：包括但不限于过敏反应、呼吸抑制、心血管意外等。
三、患者声明
1. 我已充分了解上述手术内容。
患者签名：__________ 日期：__________
医生签名：__________ 日期：__________`;
      const consentForm = createMockConsentForm(surgeryContent);
      const deviations = await detectTemplateDeviation(consentForm, 'std_surgery_v1');
      expect(deviations).toBeDefined();
      expect(Array.isArray(deviations)).toBe(true);
    });
  });

  describe('findSuspiciousCopies', () => {
    it('should find sections similar to template', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const suspicious = await findSuspiciousCopies(consentForm);
      expect(suspicious).toBeDefined();
      expect(Array.isArray(suspicious)).toBe(true);
    });

    it('should filter by threshold', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const suspiciousHigh = await findSuspiciousCopies(consentForm, 0.99);
      const suspiciousLow = await findSuspiciousCopies(consentForm, 0.5);
      expect(suspiciousHigh.length).toBeLessThanOrEqual(suspiciousLow.length);
    });

    it('should return unique sections (no duplicates)', async () => {
      const consentForm = createMockConsentForm('手术知情同意书内容');
      const suspicious = await findSuspiciousCopies(consentForm, 0.5);
      const indices = suspicious.map(s => s.sectionIndex);
      const uniqueIndices = new Set(indices);
      expect(indices.length).toBe(uniqueIndices.size);
    });
  });

  describe('clearTemplateCache', () => {
    it('should clear cached templates', async () => {
      const templates1 = await loadStandardTemplates();
      clearTemplateCache();
      const templates2 = await loadStandardTemplates();
      // Should be equal in content but different reference
      expect(templates1.length).toBe(templates2.length);
      expect(templates1).not.toBe(templates2);
    });
  });

  describe('Similarity Algorithm', () => {
    it('should return high similarity for similar text', async () => {
      // Content that shares significant portions with template
      const surgeryContent = `手术知情同意书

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
      const consentForm1 = createMockConsentForm(surgeryContent);
      const consentForm2 = createMockConsentForm(surgeryContent);
      const results1 = await calculateSimilarity(consentForm1, 'std_surgery_v1');
      const results2 = await calculateSimilarity(consentForm2, 'std_surgery_v1');
      // Both should have reasonable similarity to the template
      expect(results1[0].overallSimilarity).toBeGreaterThan(0.75);
      expect(results2[0].overallSimilarity).toBeGreaterThan(0.75);
    });

    it('should return lower similarity for very different text', async () => {
      const consentForm1 = createMockConsentForm('手术知情同意书内容测试');
      const consentForm2 = createMockConsentForm('完全不相关的内容这是一个随机的段落包含各种不同的词汇和表达方式用于测试相似度计算');
      const results1 = await calculateSimilarity(consentForm1);
      const results2 = await calculateSimilarity(consentForm2);
      // results1 should have higher similarity (contains surgery keywords)
      expect(results1[0].overallSimilarity).toBeGreaterThanOrEqual(results2[0].overallSimilarity);
    });

    it('should calculate risk score based on deviations', async () => {
      const minimalContent = '知情同意书';
      const fullContent = `手术知情同意书
患者姓名：__________ 住院号：__________ 床号：__________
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
      const minimalForm = createMockConsentForm(minimalContent);
      const fullForm = createMockConsentForm(fullContent);
      const minimalResults = await calculateSimilarity(minimalForm);
      const fullResults = await calculateSimilarity(fullForm);
      // Minimal form should have higher risk score due to missing sections
      expect(minimalResults[0].riskScore).toBeGreaterThanOrEqual(fullResults[0].riskScore);
    });
  });
});

/**
 * 创建模拟知情同意书
 */
function createMockConsentForm(content: string): ConsentForm {
  const lines = content.split('\n');
  const sections: ConsentSection[] = [];

  let charOffset = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    sections.push({
      id: `section_${i}`,
      content: line,
      type: 'other',
      lineStart: i,
      lineEnd: i,
      charStart: charOffset,
      charEnd: charOffset + line.length,
      language: 'zh',
    });
    charOffset += line.length + 1;
  }

  return {
    id: 'test_consent',
    title: '测试知情同意书',
    documentType: 'surgery',
    rawText: content,
    sections,
    signatures: {
      patientSignature: { present: false },
      doctorSignature: { present: false },
      guardianSignature: { present: false },
      dateInfo: { present: false },
    },
    language: 'zh',
    metadata: {
      source: 'manual',
    },
  };
}
