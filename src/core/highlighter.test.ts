/**
 * 高亮定位模块单元测试
 */

import {
  highlightRisks,
  getRiskLocations,
  formatRiskReport,
  generateMarkdownReport,
  generateJSONReport,
  generateHighlightedHTML,
  exportRiskLines,
} from './highlighter';
import type { ConsentForm, ConsentRisk, AnalysisResult } from '../types';

/** 创建测试用知情同意书 */
function createMockConsentForm(): ConsentForm {
  return {
    id: 'test-consent-001',
    title: '手术知情同意书',
    documentType: 'surgery',
    rawText: `手术知情同意书
患者姓名：张三
诊断：胆囊结石

一、拟施手术
腹腔镜胆囊切除术

二、手术目的
切除病变胆囊，治疗胆囊结石

三、手术风险
1. 术中可能发生出血
2. 可能损伤周围组织
3. 术后可能发生感染
4. 可能转为开腹手术

五、患者声明
本人已充分了解手术风险，同意接受手术。

患者签名：张三
日期：2024年1月1日
医生签名：李医生`,
    sections: [
      {
        id: 'section-1',
        title: '标题',
        content: '手术知情同意书',
        type: 'header',
        lineStart: 1,
        lineEnd: 1,
        charStart: 0,
        charEnd: 8,
        language: 'zh',
      },
      {
        id: 'section-2',
        title: '患者信息',
        content: '患者姓名：张三\n诊断：胆囊结石',
        type: 'patient_info',
        lineStart: 2,
        lineEnd: 3,
        charStart: 0,
        charEnd: 24,
        language: 'zh',
      },
      {
        id: 'section-3',
        title: '手术风险',
        content: '三、手术风险\n1. 术中可能发生出血\n2. 可能损伤周围组织\n3. 术后可能发生感染\n4. 可能转为开腹手术',
        type: 'risks_disclosure',
        lineStart: 8,
        lineEnd: 12,
        charStart: 0,
        charEnd: 60,
        language: 'zh',
      },
      {
        id: 'section-4',
        title: '患者声明',
        content: '五、患者声明\n本人已充分了解手术风险，同意接受手术。',
        type: 'confirmation',
        lineStart: 14,
        lineEnd: 15,
        charStart: 0,
        charEnd: 38,
        language: 'zh',
      },
      {
        id: 'section-5',
        title: '签名',
        content: '患者签名：张三\n日期：2024年1月1日\n医生签名：李医生',
        type: 'signature',
        lineStart: 16,
        lineEnd: 18,
        charStart: 0,
        charEnd: 32,
        language: 'zh',
      },
    ],
    signatures: {
      patientSignature: {
        text: '张三',
        lineNumber: 16,
        startChar: 5,
        endChar: 7,
        present: true,
      },
      doctorSignature: {
        text: '李医生',
        lineNumber: 18,
        startChar: 5,
        endChar: 8,
        present: true,
      },
      dateInfo: {
        text: '2024年1月1日',
        lineNumber: 17,
        present: true,
      },
    },
    language: 'zh',
    metadata: {},
  };
}

/** 创建测试用风险列表 */
function createMockRisks(): ConsentRisk[] {
  return [
    {
      id: 'risk-001',
      sectionId: 'section-3',
      category: 'vague_language',
      level: 'medium',
      description: '风险描述过于模糊，使用"可能"等模糊词语',
      quote: '可能损伤周围组织',
      location: {
        lineStart: 9,
        lineEnd: 9,
        charStart: 8,
        charEnd: 16,
      },
      suggestion: '建议明确具体损伤可能性和后果',
    },
    {
      id: 'risk-002',
      sectionId: 'section-4',
      category: 'unilateral_terms',
      level: 'high',
      description: '缺少患者拒绝治疗的选择说明',
      quote: '本人已充分了解手术风险，同意接受手术',
      location: {
        lineStart: 15,
        lineEnd: 15,
        charStart: 0,
        charEnd: 22,
      },
      suggestion: '建议增加患者拒绝治疗的权利说明',
    },
  ];
}

/** 创建测试用分析结果 */
function createMockAnalysisResult(): AnalysisResult {
  const consentForm = createMockConsentForm();
  const risks = createMockRisks();

  return {
    id: 'analysis-001',
    consentForm,
    analyzedAt: '2024-01-01T10:00:00Z',
    analysisDurationMs: 1500,
    analysisMode: 'hybrid',
    riskScores: {
      dimensions: [
        { dimension: 'vagueness', score: 45, weight: 0.2, deductions: [] },
        { dimension: 'inequality', score: 60, weight: 0.2, deductions: [] },
        { dimension: 'completeness', score: 70, weight: 0.2, deductions: [] },
        { dimension: 'legality', score: 55, weight: 0.2, deductions: [] },
        { dimension: 'format', score: 80, weight: 0.1, deductions: [] },
        { dimension: 'semantic_risk', score: 40, weight: 0.1, deductions: [] },
      ],
      overall: 55,
      level: 'high',
      radar: {
        dimensions: [
          { id: 'vagueness', name: 'Vagueness', nameZh: '模糊度', value: 45 },
          { id: 'inequality', name: 'Inequality', nameZh: '不平等性', value: 60 },
          { id: 'completeness', name: 'Completeness', nameZh: '完整性', value: 70 },
          { id: 'legality', name: 'Legality', nameZh: '法律合规性', value: 55 },
          { id: 'format', name: 'Format', nameZh: '格式规范性', value: 80 },
          { id: 'semantic_risk', name: 'Semantic Risk', nameZh: '语义风险', value: 40 },
        ],
        maxValue: 100,
        indicators: [],
      },
    },
    risks,
    highlights: [],
    radarChartData: {
      dimensions: [
        { id: 'vagueness', name: 'Vagueness', nameZh: '模糊度', value: 45 },
        { id: 'inequality', name: 'Inequality', nameZh: '不平等性', value: 60 },
        { id: 'completeness', name: 'Completeness', nameZh: '完整性', value: 70 },
        { id: 'legality', name: 'Legality', nameZh: '法律合规性', value: 55 },
        { id: 'format', name: 'Format', nameZh: '格式规范性', value: 80 },
        { id: 'semantic_risk', name: 'Semantic Risk', nameZh: '语义风险', value: 40 },
      ],
      maxValue: 100,
      indicators: [],
    },
    suggestions: [
      {
        type: 'critical_fix',
        content: '必须修复不平等的条款，增加患者拒绝治疗的权利说明',
        priority: 1,
        relatedRiskIds: ['risk-002'],
      },
      {
        type: 'improvement',
        content: '建议明确手术风险的具体可能性和后果',
        priority: 2,
        relatedRiskIds: ['risk-001'],
      },
    ],
    metadata: {
      ruleEngineVersion: '1.0.0',
      llmModel: 'claude-3-5-sonnet',
      llmCalls: 2,
      rulesApplied: 15,
      source: 'cli',
    },
  };
}

describe('highlighter', () => {
  describe('highlightRisks', () => {
    test('应为每个风险创建高亮', () => {
      const consentForm = createMockConsentForm();
      const risks = createMockRisks();

      const highlights = highlightRisks(consentForm, risks);

      expect(highlights).toHaveLength(2);
      expect(highlights[0].riskId).toBe('risk-001');
      expect(highlights[1].riskId).toBe('risk-002');
    });

    test('应为高风险使用正确的 CSS 类', () => {
      const consentForm = createMockConsentForm();
      const risks = createMockRisks();

      const highlights = highlightRisks(consentForm, risks);

      const highRiskHighlight = highlights.find(h => h.riskId === 'risk-002');
      expect(highRiskHighlight?.cssClass).toBe('risk-high');
      expect(highRiskHighlight?.type).toBe('underline');
    });

    test('应为中等风险使用正确的 CSS 类', () => {
      const consentForm = createMockConsentForm();
      const risks = createMockRisks();

      const highlights = highlightRisks(consentForm, risks);

      const mediumRiskHighlight = highlights.find(h => h.riskId === 'risk-001');
      expect(mediumRiskHighlight?.cssClass).toBe('risk-medium');
      expect(mediumRiskHighlight?.type).toBe('border');
    });

    test('应包含工具提示信息', () => {
      const consentForm = createMockConsentForm();
      const risks = createMockRisks();

      const highlights = highlightRisks(consentForm, risks);

      for (const hl of highlights) {
        expect(hl.tooltip).toBeDefined();
        expect(hl.tooltip).toContain('风险');
      }
    });

    test('应保留正确的位置信息', () => {
      const consentForm = createMockConsentForm();
      const risks = createMockRisks();

      const highlights = highlightRisks(consentForm, risks);

      const hl = highlights[0];
      expect(hl.location.lineStart).toBe(risks[0].location.lineStart);
      expect(hl.location.lineEnd).toBe(risks[0].location.lineEnd);
      expect(hl.location.charStart).toBe(risks[0].location.charStart);
      expect(hl.location.charEnd).toBe(risks[0].location.charEnd);
    });
  });

  describe('getRiskLocations', () => {
    test('应返回所有风险的位置信息', () => {
      const consentForm = createMockConsentForm();
      const risks = createMockRisks();

      const locations = getRiskLocations(consentForm, risks);

      expect(locations).toHaveLength(2);
    });

    test('应包含段落标题', () => {
      const consentForm = createMockConsentForm();
      const risks = createMockRisks();

      const locations = getRiskLocations(consentForm, risks);

      const loc = locations.find(l => l.sectionId === 'section-3');
      expect(loc?.sectionTitle).toBe('手术风险');
    });

    test('应包含完整的风险描述', () => {
      const consentForm = createMockConsentForm();
      const risks = createMockRisks();

      const locations = getRiskLocations(consentForm, risks);

      for (const loc of locations) {
        expect(loc.riskDescription).toBeDefined();
        expect(loc.riskLevel).toBeDefined();
      }
    });
  });

  describe('formatRiskReport', () => {
    test('应生成包含基本信息的报告', () => {
      const result = createMockAnalysisResult();
      const report = formatRiskReport(result);

      expect(report).toContain('知情同意书法律风险分析报告');
      expect(report).toContain('手术知情同意书');
      expect(report).toContain('综合风险评分: 55/100');
      expect(report).toContain('高风险');
    });

    test('应包含风险列表', () => {
      const result = createMockAnalysisResult();
      const report = formatRiskReport(result);

      expect(report).toContain('风险列表');
      expect(report).toContain('可能损伤周围组织');
      expect(report).toContain('本人已充分了解手术风险');
    });

    test('应包含修改建议', () => {
      const result = createMockAnalysisResult();
      const report = formatRiskReport(result);

      expect(report).toContain('修改建议');
      expect(report).toContain('必须修复');
    });
  });

  describe('generateMarkdownReport', () => {
    test('应生成 Markdown 格式报告', () => {
      const result = createMockAnalysisResult();
      const report = generateMarkdownReport(result);

      expect(report).toContain('# 知情同意书法律风险分析报告');
      expect(report).toContain('## 📊 风险评分摘要');
      expect(report).toContain('## 🚨 风险详情');
    });

    test('默认应包含雷达图数据', () => {
      const result = createMockAnalysisResult();
      const report = generateMarkdownReport(result);

      expect(report).toContain('## 📈 风险雷达图');
    });

    test('不应包含雷达图当 includeRadarChart 为 false', () => {
      const result = createMockAnalysisResult();
      const report = generateMarkdownReport(result, { includeRadarChart: false });

      expect(report).not.toContain('## 📈 风险雷达图');
    });

    test('不应包含高亮当 includeHighlights 为 false', () => {
      const result = createMockAnalysisResult();
      const report = generateMarkdownReport(result, { includeHighlights: false });

      expect(report).not.toContain('## 🎨 风险高亮文本');
    });

    test('不应包含建议当 includeSuggestions 为 false', () => {
      const result = createMockAnalysisResult();
      const report = generateMarkdownReport(result, { includeSuggestions: false });

      expect(report).not.toContain('## 💡 修改建议');
    });

    test('应按风险等级分组', () => {
      const result = createMockAnalysisResult();
      const report = generateMarkdownReport(result);

      expect(report).toContain('### 🟠 高风险');
      expect(report).toContain('### 🟡 中等风险');
    });
  });

  describe('generateJSONReport', () => {
    test('应生成有效的 JSON', () => {
      const result = createMockAnalysisResult();
      const report = generateJSONReport(result);

      expect(() => JSON.parse(report)).not.toThrow();
    });

    test('应包含文档基本信息', () => {
      const result = createMockAnalysisResult();
      const report = generateJSONReport(result);
      const parsed = JSON.parse(report);

      expect(parsed.document.id).toBe('test-consent-001');
      expect(parsed.document.title).toBe('手术知情同意书');
    });

    test('应包含风险评估', () => {
      const result = createMockAnalysisResult();
      const report = generateJSONReport(result);
      const parsed = JSON.parse(report);

      expect(parsed.riskAssessment.overallScore).toBe(55);
      expect(parsed.riskAssessment.riskLevel).toBe('high');
      expect(parsed.riskAssessment.dimensions).toHaveLength(6);
    });

    test('应包含风险列表', () => {
      const result = createMockAnalysisResult();
      const report = generateJSONReport(result);
      const parsed = JSON.parse(report);

      expect(parsed.risks).toHaveLength(2);
      expect(parsed.risks[0].id).toBe('risk-001');
    });

    test('不应包含雷达图当 includeRadarChart 为 false', () => {
      const result = createMockAnalysisResult();
      const report = generateJSONReport(result, { includeRadarChart: false });
      const parsed = JSON.parse(report);

      expect(parsed.radarChart).toBeUndefined();
    });

    test('不应包含高亮当 includeHighlights 为 false', () => {
      const result = createMockAnalysisResult();
      const report = generateJSONReport(result, { includeHighlights: false });
      const parsed = JSON.parse(report);

      expect(parsed.highlights).toBeUndefined();
    });
  });

  describe('generateHighlightedHTML', () => {
    test('应生成带高亮的 HTML', () => {
      const consentForm = createMockConsentForm();
      const risks = createMockRisks();
      const highlights = highlightRisks(consentForm, risks);

      const html = generateHighlightedHTML(consentForm, highlights);

      expect(html).toContain('<mark class="risk-medium"');
      expect(html).toContain('<mark class="risk-high"');
    });

    test('应对普通文本进行 HTML 转义', () => {
      const consentForm = createMockConsentForm();
      const html = generateHighlightedHTML(consentForm, []);

      expect(html).toContain('手术知情同意书');
    });

    test('应保留换行', () => {
      const consentForm = createMockConsentForm();
      const html = generateHighlightedHTML(consentForm, []);

      expect(html).toContain('\n');
    });
  });

  describe('exportRiskLines', () => {
    test('应返回包含所有风险行号的数组', () => {
      const risks = createMockRisks();
      const lines = exportRiskLines(risks);

      expect(lines).toContain(9);  // risk-001 行
      expect(lines).toContain(15); // risk-002 行
    });

    test('应去除重复行号', () => {
      const risks: ConsentRisk[] = [
        {
          id: 'risk-multi',
          sectionId: 'section-3',
          category: 'vague_language',
          level: 'medium',
          description: 'Test',
          quote: 'test',
          location: { lineStart: 5, lineEnd: 7, charStart: 0, charEnd: 10 },
        },
      ];

      const lines = exportRiskLines(risks);

      expect(lines.filter(l => l === 5)).toHaveLength(1);
      expect(lines.filter(l => l === 6)).toHaveLength(1);
      expect(lines.filter(l => l === 7)).toHaveLength(1);
    });

    test('应返回排序后的数组', () => {
      const risks: ConsentRisk[] = [
        {
          id: 'risk-2',
          sectionId: 'section-1',
          category: 'vague_language',
          level: 'medium',
          description: 'Test',
          quote: 'test',
          location: { lineStart: 10, lineEnd: 10, charStart: 0, charEnd: 5 },
        },
        {
          id: 'risk-1',
          sectionId: 'section-2',
          category: 'vague_language',
          level: 'low',
          description: 'Test',
          quote: 'test',
          location: { lineStart: 5, lineEnd: 5, charStart: 0, charEnd: 5 },
        },
      ];

      const lines = exportRiskLines(risks);

      expect(lines[0]).toBe(5);
      expect(lines[1]).toBe(10);
    });
  });
});
