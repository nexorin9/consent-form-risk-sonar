/**
 * LLM 风险分析模块测试
 */

import { LLMAnalyzer, createLLMAnalyzer } from './llm-analyzer';
import {
  generateSystemPrompt,
  generateUserPrompt,
  generateRiskExplanationPrompt,
  generateRemedyPrompt,
  generateFairnessPrompt,
  generateHiddenRiskPrompt,
  parseLLMResponse,
  DEFAULT_LLM_CONFIG,
} from '../prompts/consent-risk-prompt';
import type { ConsentForm, ConsentSection } from '../types';

// Mock consent form for testing
const createMockConsentForm = (): ConsentForm => ({
  id: 'test_consent_001',
  title: '手术知情同意书',
  documentType: 'surgery',
  rawText: '手术知情同意书\n\n患者姓名：XXX\n诊断：XXX\n\n一、手术目的\n手术治疗是一种重要的医疗手段...\n\n二、手术风险\n1. 麻醉风险：可能发生麻醉意外...\n2. 术中风险：可能发生出血、感染...\n\n三、单方面条款\n医院有权在必要时采取相应措施，患者必须配合。\n\n四、免责条款\n如有并发症，医院概不负责。\n\n五、签名区\n患者签名：__________\n医生签名：__________\n日期：____年__月__日',
  sections: [
    {
      id: 'section_1',
      title: '手术目的',
      content: '手术治疗是一种重要的医疗手段，用于...',
      type: 'proposed_treatment',
      lineStart: 1,
      lineEnd: 2,
      charStart: 0,
      charEnd: 50,
      language: 'zh',
    },
    {
      id: 'section_2',
      title: '手术风险',
      content: '1. 麻醉风险：可能发生麻醉意外...\n2. 术中风险：可能发生出血、感染...\n3. 必要时医生有权采取相应措施',
      type: 'risks_disclosure',
      lineStart: 3,
      lineEnd: 6,
      charStart: 50,
      charEnd: 200,
      language: 'zh',
    },
    {
      id: 'section_3',
      title: '单方面条款',
      content: '医院有权在必要时采取相应措施，患者必须配合。',
      type: 'other',
      lineStart: 7,
      lineEnd: 7,
      charStart: 200,
      charEnd: 250,
      language: 'zh',
    },
    {
      id: 'section_4',
      title: '免责条款',
      content: '如有并发症，医院概不负责。',
      type: 'other',
      lineStart: 8,
      lineEnd: 8,
      charStart: 250,
      charEnd: 280,
      language: 'zh',
    },
    {
      id: 'section_5',
      title: '签名区',
      content: '患者签名：__________\n医生签名：__________\n日期：____年__月__日',
      type: 'signature',
      lineStart: 9,
      lineEnd: 12,
      charStart: 280,
      charEnd: 350,
      language: 'zh',
    },
  ],
  signatures: {
    patientSignature: { present: true, lineNumber: 10 },
    doctorSignature: { present: true, lineNumber: 11 },
    dateInfo: { present: true, text: '2024年1月1日', lineNumber: 12 },
  },
  language: 'zh',
  metadata: {},
});

describe('LLMAnalyzer', () => {
  describe('constructor and configuration', () => {
    it('should create analyzer with default config', () => {
      const analyzer = new LLMAnalyzer();
      expect(analyzer).toBeInstanceOf(LLMAnalyzer);
      expect(analyzer.getConfig().model).toBe('claude-sonnet-4-20250514');
    });

    it('should create analyzer with custom config', () => {
      const analyzer = new LLMAnalyzer({
        model: 'claude-opus-4-20250514',
        maxTokens: 8192,
        mockMode: true,
      });
      const config = analyzer.getConfig();
      expect(config.model).toBe('claude-opus-4-20250514');
      expect(config.maxTokens).toBe(8192);
      expect(config.mockMode).toBe(true);
    });

    it('should update configuration', () => {
      const analyzer = new LLMAnalyzer();
      analyzer.updateConfig({ model: 'claude-opus-4-20250514', timeout: 30000 });
      const config = analyzer.getConfig();
      expect(config.model).toBe('claude-opus-4-20250514');
      expect(config.timeout).toBe(30000);
    });

    it('should report availability correctly', () => {
      const mockAnalyzer = new LLMAnalyzer({ mockMode: true });
      expect(mockAnalyzer.isAvailable()).toBe(false);

      const realAnalyzer = new LLMAnalyzer({ mockMode: false });
      // Without real API key, it will fall back to mock mode
      expect(realAnalyzer.isAvailable()).toBe(false);
    });
  });

  describe('analyzeWithLLM', () => {
    it('should return mock results in mock mode', async () => {
      const analyzer = new LLMAnalyzer({ mockMode: true });
      const consentForm = createMockConsentForm();

      const result = await analyzer.analyzeWithLLM(consentForm);

      expect(result.mockMode).toBe(true);
      expect(result.risks).toBeDefined();
      expect(result.hiddenRisks).toBeDefined();
      expect(result.overallSuggestions[0]).toContain('Mock');
    });

    it('should include fairness analysis when configured', async () => {
      const analyzer = new LLMAnalyzer({ mockMode: true });
      const consentForm = createMockConsentForm();

      const result = await analyzer.analyzeWithLLM(consentForm, {
        includeFairness: true,
      });

      expect(result.fairnessScore).toBeDefined();
      expect(result.fairnessAnalysis).toBeDefined();
    });

    it('should include hidden risks when configured', async () => {
      const analyzer = new LLMAnalyzer({ mockMode: true });
      const consentForm = createMockConsentForm();

      const result = await analyzer.analyzeWithLLM(consentForm, {
        includeHiddenRisks: true,
      });

      expect(result.hiddenRisks).toBeDefined();
      expect(result.hiddenRisks.length).toBeGreaterThan(0);
    });

    it('should return empty risks when only rules analysis requested', async () => {
      const analyzer = new LLMAnalyzer({ mockMode: true });
      const consentForm = createMockConsentForm();

      const result = await analyzer.analyzeWithLLM(consentForm, {
        includeFairness: false,
        includeHiddenRisks: false,
      });

      expect(result.risks).toEqual([]);
    });
  });

  describe('generateRiskExplanation', () => {
    it('should return mock explanation in mock mode', async () => {
      const analyzer = new LLMAnalyzer({ mockMode: true });

      const result = await analyzer.generateRiskExplanation(
        '模糊表述风险',
        '必要时医生有权...',
        'zh'
      );

      expect(result.explanation).toContain('模糊表述风险');
      expect(result.legalBasis).toBeDefined();
    });
  });

  describe('suggestRemedies', () => {
    it('should return mock remedy in mock mode', async () => {
      const analyzer = new LLMAnalyzer({ mockMode: true });

      const result = await analyzer.suggestRemedies(
        '模糊表述风险',
        '必要时医生有权...',
        'zh'
      );

      expect(result.originalText).toBe('必要时医生有权...');
      expect(result.suggestedText).toBeDefined();
      expect(result.reason).toBeDefined();
    });
  });

  describe('evaluateConsentFairness', () => {
    it('should return mock fairness evaluation in mock mode', async () => {
      const analyzer = new LLMAnalyzer({ mockMode: true });
      const consentForm = createMockConsentForm();

      const result = await analyzer.evaluateConsentFairness(
        consentForm,
        ['模糊表述', '单方面条款'],
        'zh'
      );

      expect(result.fairnessScore).toBe(75);
      expect(result.analysis).toBeDefined();
      expect(result.issues).toBeDefined();
      expect(result.recommendations).toBeDefined();
    });
  });

  describe('detectHiddenRisks', () => {
    it('should return mock hidden risks in mock mode', async () => {
      const analyzer = new LLMAnalyzer({ mockMode: true });
      const consentForm = createMockConsentForm();

      const result = await analyzer.detectHiddenRisks(consentForm, 'zh');

      expect(result.length).toBeGreaterThan(0);
      expect(result[0].description).toBeDefined();
      expect(result[0].reason).toBeDefined();
      expect(result[0].discoveryDifficulty).toBeDefined();
      expect(result[0].potentialImpact).toBeDefined();
      expect(result[0].severity).toBeDefined();
    });
  });
});

describe('Prompt generation functions', () => {
  describe('generateSystemPrompt', () => {
    it('should generate Chinese system prompt', () => {
      const prompt = generateSystemPrompt({ ...DEFAULT_LLM_CONFIG, language: 'zh' });
      expect(prompt).toContain('医疗法律顾问');
      expect(prompt).toContain('知情同意书');
    });

    it('should generate English system prompt', () => {
      const prompt = generateSystemPrompt({ ...DEFAULT_LLM_CONFIG, language: 'en' });
      expect(prompt).toContain('medical legal consultant');
      expect(prompt).toContain('informed consent');
    });
  });

  describe('generateUserPrompt', () => {
    it('should generate user prompt with consent form content', () => {
      const consentForm = createMockConsentForm();
      const prompt = generateUserPrompt(consentForm, DEFAULT_LLM_CONFIG);

      expect(prompt).toContain('手术知情同意书');
      expect(prompt).toContain('surgery');
      expect(prompt).toContain('手术目的');
    });

    it('should include fairness request when configured', () => {
      const consentForm = createMockConsentForm();
      const prompt = generateUserPrompt(consentForm, {
        ...DEFAULT_LLM_CONFIG,
        includeFairness: true,
      });

      expect(prompt).toContain('公平性');
      expect(prompt).toContain('fairness');
    });

    it('should include hidden risks request when configured', () => {
      const consentForm = createMockConsentForm();
      const prompt = generateUserPrompt(consentForm, {
        ...DEFAULT_LLM_CONFIG,
        includeHiddenRisks: true,
      });

      expect(prompt).toContain('隐藏风险');
    });
  });

  describe('generateRiskExplanationPrompt', () => {
    it('should generate risk explanation prompt in Chinese', () => {
      const prompt = generateRiskExplanationPrompt('测试风险', '原文引用', 'zh');
      expect(prompt).toContain('测试风险');
      expect(prompt).toContain('原文引用');
      expect(prompt).toContain('法律角度');
    });

    it('should generate risk explanation prompt in English', () => {
      const prompt = generateRiskExplanationPrompt('Test risk', 'Quote', 'en');
      expect(prompt).toContain('Test risk');
      expect(prompt).toContain('Quote');
      expect(prompt).toContain('legal perspective');
    });
  });

  describe('generateRemedyPrompt', () => {
    it('should generate remedy prompt', () => {
      const prompt = generateRemedyPrompt('测试风险', '原文引用', 'zh');
      expect(prompt).toContain('修改建议');
      expect(prompt).toContain('原文');
      expect(prompt).toContain('理由');
    });
  });

  describe('generateFairnessPrompt', () => {
    it('should generate fairness prompt', () => {
      const consentForm = createMockConsentForm();
      const prompt = generateFairnessPrompt(
        consentForm,
        ['风险1', '风险2'],
        'zh'
      );

      expect(prompt).toContain('公平性');
      expect(prompt).toContain('风险1');
      expect(prompt).toContain('风险2');
    });
  });

  describe('generateHiddenRiskPrompt', () => {
    it('should generate hidden risk prompt', () => {
      const consentForm = createMockConsentForm();
      const prompt = generateHiddenRiskPrompt(consentForm, 'zh');

      expect(prompt).toContain('隐藏风险');
      expect(prompt).toContain('特定条件');
      expect(prompt).toContain('语义陷阱');
    });
  });

  describe('parseLLMResponse', () => {
    it('should parse valid JSON', () => {
      const json = '{"risks": [], "hiddenRisks": []}';
      const result = parseLLMResponse<{ risks: unknown[]; hiddenRisks: unknown[] }>(json);
      expect(result).toEqual({ risks: [], hiddenRisks: [] });
    });

    it('should extract JSON from text with surrounding content', () => {
      const text = 'Here is the analysis: {"risks": [], "hiddenRisks": []} end of response';
      const result = parseLLMResponse<{ risks: unknown[]; hiddenRisks: unknown[] }>(text);
      expect(result).toEqual({ risks: [], hiddenRisks: [] });
    });

    it('should return null for invalid JSON', () => {
      const text = 'This is not JSON at all';
      const result = parseLLMResponse<{ risks: unknown[] }>(text);
      expect(result).toBeNull();
    });
  });
});

describe('createLLMAnalyzer', () => {
  it('should create analyzer with config', () => {
    const analyzer = createLLMAnalyzer({ mockMode: true });
    expect(analyzer).toBeInstanceOf(LLMAnalyzer);
    expect(analyzer.isAvailable()).toBe(false);
  });
});
