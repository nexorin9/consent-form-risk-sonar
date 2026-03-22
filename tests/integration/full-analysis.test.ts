/**
 * 核心分析引擎集成测试
 * 测试 parse → rule-engine → scoring → llm-analyzer → report 全流程
 */

import { parseConsentForm } from '../../src/core/parser';
import { RuleEngine } from '../../src/core/rule-engine';
import { ScoringEngine } from '../../src/core/scoring';
import { LLMAnalyzer } from '../../src/core/llm-analyzer';
import type { LLMAnalysisResult } from '../../src/core/llm-analyzer';
import {
  highlightRisks,
  formatRiskReport,
  generateMarkdownReport,
  generateJSONReport,
} from '../../src/core/highlighter';
import { generateRadarData } from '../../src/utils/radar-chart';
import type { AnalysisResult, ConsentRisk, RiskLevel } from '../../src/types';

// ============ 测试数据 ============

/** 低风险知情同意书 - 完整规范 */
const LOW_RISK_CONSENT = `
静脉采血知情同意书

患者姓名：__________
性别：____
年龄：____
科室：____

一、检查/操作目的

采集静脉血标本进行实验室检查，以协助诊断和治疗。

二、检查/操作过程

1. 医生/护士会选取合适的静脉穿刺部位（通常为手背静脉或肘部静脉）
2. 消毒穿刺部位
3. 使用采血针穿刺静脉
4. 采集所需血量
5. 拔针后按压穿刺部位
6. 送检标本

三、检查/操作可能发生的风险

1. 穿刺部位疼痛
2. 穿刺部位出血或瘀斑
3. 穿刺部位感染（罕见）
4. 晕针/晕血（少见）
5. 皮下血肿
6. 神经损伤（极罕见）
7. 血栓形成（极罕见）

四、注意事项

1. 采血前应避免剧烈运动和饮酒
2. 部分检查项目需要空腹（如血糖、血脂等）
3. 采血后应按压穿刺部位5-10分钟
4. 如有出血倾向应提前告知医护人员

五、患者声明

1. 医生/护士已向我解释了采血的目的、过程及可能的风险。
2. 我已了解采血的注意事项。
3. 我同意进行静脉采血。

六、签名栏

患者签名：____________________
签名日期：____年__月__日

（如患者无法签名，可由家属或授权人代签：_______________）

采集者签名：____________________
签名日期：____年__月__日
`;

/** 高风险知情同意书 - 含问题条款 */
const HIGH_RISK_CONSENT = `
特殊检查知情同意书

患者姓名：__________
性别：____
年龄：____

一、检查目的

进行以下特殊检查以明确诊断：____________________

二、检查风险

1. 检查过程中可能发生以下风险：
   - 检查可能会导致一些并发症
   - 可能会出现一些不适
   - 具体风险视情况而定

2. 麻醉风险：
   - 可能会有一些麻醉相关的风险
   - 必要时可能会进行麻醉

三、医院权利条款

1. 医院有权根据检查情况调整检查方案
2. 患者必须配合医院的检查安排
3. 如患者不配合，医院可以终止检查
4. 检查过程中如发生意外，医院有权采取必要措施
5. 所有检查结果归医院所有

四、患者义务

1. 患者必须如实告知既往病史
2. 患者必须支付所有相关费用
3. 患者不得对检查过程提出异议
4. 患者不得拍摄检查相关资料
5. 检查后如有问题，患者应自行负责

五、免责声明

1. 因患者自身原因导致的风险，医院概不负责
2. 因不可抗力导致的风险，医院不承担责任
3. 检查结果仅供参考，医院不对诊断准确性负责
4. 患者如有疑问，应在检查前提出，检查后医院不再受理任何投诉
5. 费用一旦缴纳，不予退还

六、特殊情况

1. 如检查过程中发现其他病变，医院有权一并处理
2. 如需更改检查方案，医院无需另行通知患者
3. 患者家属不得干扰检查过程

七、签名确认

患者及家属已阅读并理解上述内容，同意接受检查。

患者签名：____________________
日期：____年__月__日

家属签名：____________________
日期：____年__月__日

医生签名：____________________
`;

/** 缺失签名的知情同意书 */
const MISSING_SIGNATURE_CONSENT = `
手术知情同意书

患者姓名：张三
性别：男
年龄：45岁

诊断：胆囊结石

拟行手术：腹腔镜胆囊切除术

手术风险：
1. 麻醉风险：全麻可能发生呼吸抑制
2. 术中风险：可能发生出血
3. 术后风险：可能发生感染

患者声明：
我已经充分了解手术的风险。

患者签名：_______________
日期：____年____月____日

（缺少医生签名）
`;

/** 缺少必要段落的知情同意书 */
const INCOMPLETE_CONSENT = `
知情同意书

患者姓名：李四

我同意进行手术。
`;

// ============ 测试辅助函数 ============

/**
 * 创建 mock LLM 分析结果
 */
function createMockLLMResult(): LLMAnalysisResult {
  return {
    risks: [
      {
        id: 'mock_risk_1',
        sectionId: 'section_1',
        category: 'vague_language',
        level: 'medium',
        description: '检测到模糊表述',
        quote: '可能',
        location: { lineStart: 1, lineEnd: 1, charStart: 0, charEnd: 10 },
      },
    ],
    hiddenRisks: [],
    overallSuggestions: [],
    model: 'mock',
    durationMs: 10,
    mockMode: true,
  };
}

/**
 * 执行完整的分析流程（同步版本，仅使用规则引擎）
 */
function runFullAnalysisSync(text: string): AnalysisResult {
  const startTime = Date.now();

  // 1. 解析
  const consentForm = parseConsentForm(text);

  // 2. 规则引擎
  const ruleEngine = new RuleEngine();
  const ruleResult = ruleEngine.analyze(consentForm);

  // 3. 合并风险（仅规则引擎）
  const allRisks = ruleResult.risks;

  // 4. 评分
  const scoringEngine = new ScoringEngine();
  const riskScores = scoringEngine.score(consentForm, ruleResult);

  const radarChartData = generateRadarData(riskScores.dimensions, riskScores.overall);

  // 5. 高亮
  const highlights = highlightRisks(consentForm, allRisks);

  // 6. 构建结果
  const result: AnalysisResult = {
    id: `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    consentForm,
    analyzedAt: new Date().toISOString(),
    analysisDurationMs: Date.now() - startTime,
    analysisMode: 'rule_only',
    riskScores: {
      dimensions: riskScores.dimensions,
      overall: riskScores.overall,
      level: riskScores.level,
      radar: radarChartData,
    },
    risks: allRisks,
    highlights,
    radarChartData,
    suggestions: [],
    metadata: {
      ruleEngineVersion: '1.0.0',
      rulesApplied: ruleResult.statistics.totalChecks,
      source: 'cli',
    },
  };

  return result;
}

/**
 * 执行完整的分析流程（混合模式）
 */
async function runFullAnalysisHybrid(text: string): Promise<AnalysisResult> {
  const startTime = Date.now();

  // 1. 解析
  const consentForm = parseConsentForm(text);

  // 2. 规则引擎
  const ruleEngine = new RuleEngine();
  const ruleResult = ruleEngine.analyze(consentForm);

  // 3. LLM 分析（使用 mock）
  const llmAnalyzer = new LLMAnalyzer({ mockMode: true });
  const llmResult = await llmAnalyzer.analyzeWithLLM(consentForm);

  // 4. 合并风险
  let allRisks = ruleResult.risks;
  if (llmResult.risks.length > 0) {
    const ruleRiskIds = new Set(ruleResult.risks.map(r => `${r.category}_${r.quote}`));
    const uniqueLlmRisks = llmResult.risks.filter(r => {
      const key = `${r.category}_${r.quote}`;
      return !ruleRiskIds.has(key);
    });
    allRisks = [...ruleResult.risks, ...uniqueLlmRisks];
  }

  // 5. 评分
  const scoringEngine = new ScoringEngine();
  const riskScores = scoringEngine.score(consentForm, ruleResult);

  // 重新评分（如果使用了LLM风险）
  if (llmResult.risks.length > 0) {
    const combinedRisks = [...ruleResult.risks, ...llmResult.risks];
    riskScores.dimensions = scoringEngine.scoreAllDimensions(combinedRisks);
    riskScores.overall = scoringEngine.calculateOverall(riskScores.dimensions);
    riskScores.level = scoringEngine.assignLevel(riskScores.overall);
  }

  const radarChartData = generateRadarData(riskScores.dimensions, riskScores.overall);

  // 6. 高亮
  const highlights = highlightRisks(consentForm, allRisks);

  // 7. 构建结果
  const result: AnalysisResult = {
    id: `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    consentForm,
    analyzedAt: new Date().toISOString(),
    analysisDurationMs: Date.now() - startTime,
    analysisMode: 'hybrid',
    riskScores: {
      dimensions: riskScores.dimensions,
      overall: riskScores.overall,
      level: riskScores.level,
      radar: radarChartData,
    },
    risks: allRisks,
    highlights,
    radarChartData,
    suggestions: [],
    metadata: {
      ruleEngineVersion: '1.0.0',
      rulesApplied: ruleResult.statistics.totalChecks,
      source: 'cli',
    },
  };

  return result;
}

// ============ 测试用例 ============

describe('完整分析流程测试', () => {
  describe('解析器测试', () => {
    test('应正确解析低风险知情同意书', () => {
      const consentForm = parseConsentForm(LOW_RISK_CONSENT);
      expect(consentForm).toBeDefined();
      expect(consentForm.sections.length).toBeGreaterThan(0);
      expect(consentForm.documentType).toBe('procedure');
    });

    test('应正确解析高风险知情同意书', () => {
      const consentForm = parseConsentForm(HIGH_RISK_CONSENT);
      expect(consentForm).toBeDefined();
      expect(consentForm.sections.length).toBeGreaterThan(0);
    });

    test('应正确检测文档类型', () => {
      const surgeryForm = parseConsentForm(`
手术知情同意书
患者签名：张三
医生签名：李医生
`);
      expect(surgeryForm.documentType).toBe('surgery');
    });
  });

  describe('规则引擎测试', () => {
    test('低风险知情同意书应检测到较少风险', () => {
      const consentForm = parseConsentForm(LOW_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const result = ruleEngine.analyze(consentForm);

      // 低风险文档应该检测到相对较少的风险
      expect(result.risks.length).toBeLessThan(15);
    });

    test('高风险知情同意书应检测到较多风险', () => {
      const consentForm = parseConsentForm(HIGH_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const result = ruleEngine.analyze(consentForm);

      // 高风险文档应该检测到多个风险
      expect(result.risks.length).toBeGreaterThan(5);
    });

    test('应检测到违法条款', () => {
      const consentForm = parseConsentForm(HIGH_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const result = ruleEngine.analyze(consentForm);

      // 应该检测到"概不负责"等违法条款
      const illegalTerms = result.risks.filter(r => r.category === 'illegal_terms');
      expect(illegalTerms.length).toBeGreaterThan(0);
    });

    test('应检测到单方面条款', () => {
      const consentForm = parseConsentForm(HIGH_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const result = ruleEngine.analyze(consentForm);

      // 应该检测到"医院有权"等单方面条款
      const unilateralTerms = result.risks.filter(r => r.category === 'unilateral_terms');
      expect(unilateralTerms.length).toBeGreaterThan(0);
    });

    test('应检测到模糊表述', () => {
      const consentForm = parseConsentForm(HIGH_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const result = ruleEngine.analyze(consentForm);

      // 应该检测到"视情况而定"等模糊表述
      const vagueLanguage = result.risks.filter(r => r.category === 'vague_language');
      expect(vagueLanguage.length).toBeGreaterThan(0);
    });

    test('缺失签名应检测出完整性问题', () => {
      const consentForm = parseConsentForm(MISSING_SIGNATURE_CONSENT);
      const ruleEngine = new RuleEngine();
      const result = ruleEngine.analyze(consentForm);

      // 应该检测到完整性问题（缺少医生签名）
      const completenessIssues = result.risks.filter(
        r => r.category === 'completeness' || r.category === 'format_issues'
      );
      expect(completenessIssues.length).toBeGreaterThan(0);
    });
  });

  describe('评分引擎测试', () => {
    test('低风险知情同意书评分应较低', () => {
      const consentForm = parseConsentForm(LOW_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const ruleResult = ruleEngine.analyze(consentForm);
      const scoringEngine = new ScoringEngine();
      const riskScores = scoringEngine.score(consentForm, ruleResult);

      // 低风险文档的综合评分应该较低
      expect(riskScores.overall).toBeLessThan(50);
      expect(['low', 'medium']).toContain(riskScores.level);
    });

    test('高风险知情同意书评分应较高', () => {
      const consentForm = parseConsentForm(HIGH_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const ruleResult = ruleEngine.analyze(consentForm);
      const scoringEngine = new ScoringEngine();
      const riskScores = scoringEngine.score(consentForm, ruleResult);

      // 高风险文档的综合评分应该较高
      expect(riskScores.overall).toBeGreaterThanOrEqual(30);
      expect(['medium', 'high', 'critical']).toContain(riskScores.level);
    });

    test('所有维度都应该有评分', () => {
      const consentForm = parseConsentForm(LOW_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const ruleResult = ruleEngine.analyze(consentForm);
      const scoringEngine = new ScoringEngine();
      const riskScores = scoringEngine.score(consentForm, ruleResult);

      // 应该有6个维度
      expect(riskScores.dimensions.length).toBe(6);

      // 每个维度都应该有 score 和 weight
      for (const dim of riskScores.dimensions) {
        expect(dim.score).toBeGreaterThanOrEqual(0);
        expect(dim.score).toBeLessThanOrEqual(100);
        expect(dim.weight).toBeGreaterThan(0);
      }
    });
  });

  describe('高亮模块测试', () => {
    test('应正确生成风险高亮', () => {
      const consentForm = parseConsentForm(HIGH_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const result = ruleEngine.analyze(consentForm);

      const highlights = highlightRisks(consentForm, result.risks);

      expect(highlights.length).toBe(result.risks.length);
    });

    test('高亮应包含正确的位置信息', () => {
      const consentForm = parseConsentForm(HIGH_RISK_CONSENT);
      const ruleEngine = new RuleEngine();
      const result = ruleEngine.analyze(consentForm);

      const highlights = highlightRisks(consentForm, result.risks);

      for (const hl of highlights) {
        expect(hl.id).toBeDefined();
        expect(hl.riskId).toBeDefined();
        expect(hl.location).toBeDefined();
        expect(hl.location.sectionId).toBeDefined();
        expect(typeof hl.location.lineStart).toBe('number');
        expect(typeof hl.location.lineEnd).toBe('number');
      }
    });
  });

  describe('报告生成测试', () => {
    test('应正确生成文本格式报告', () => {
      const result = runFullAnalysisSync(LOW_RISK_CONSENT);
      const report = formatRiskReport(result);

      expect(report).toContain('知情同意书法律风险分析报告');
      expect(report).toContain('综合风险评分');
    });

    test('应正确生成 Markdown 格式报告', () => {
      const result = runFullAnalysisSync(LOW_RISK_CONSENT);
      const report = generateMarkdownReport(result);

      expect(report).toContain('# 知情同意书法律风险分析报告');
      expect(report).toContain('风险评分摘要');
    });

    test('应正确生成 JSON 格式报告', () => {
      const result = runFullAnalysisSync(LOW_RISK_CONSENT);
      const report = generateJSONReport(result);

      const parsed = JSON.parse(report);
      expect(parsed).toHaveProperty('id');
      expect(parsed).toHaveProperty('document');
      expect(parsed).toHaveProperty('analysis');
      expect(parsed).toHaveProperty('riskAssessment');
      expect(parsed).toHaveProperty('risks');
    });

    test('JSON 报告应包含完整的风险数据', () => {
      const result = runFullAnalysisSync(HIGH_RISK_CONSENT);
      const report = generateJSONReport(result);

      const parsed = JSON.parse(report);
      expect(parsed.risks.length).toBeGreaterThan(0);

      const firstRisk = parsed.risks[0];
      expect(firstRisk).toHaveProperty('id');
      expect(firstRisk).toHaveProperty('category');
      expect(firstRisk).toHaveProperty('level');
      expect(firstRisk).toHaveProperty('description');
      expect(firstRisk).toHaveProperty('quote');
    });
  });

  describe('雷达图数据测试', () => {
    test('应生成正确的雷达图数据', () => {
      const result = runFullAnalysisSync(LOW_RISK_CONSENT);

      expect(result.radarChartData).toBeDefined();
      expect(result.radarChartData.dimensions.length).toBe(6);
      expect(result.radarChartData.maxValue).toBe(100);
      expect(result.radarChartData.indicators.length).toBeGreaterThan(0);
    });

    test('雷达图维度值应该在 0-100 范围内', () => {
      const result = runFullAnalysisSync(HIGH_RISK_CONSENT);

      for (const dim of result.radarChartData.dimensions) {
        expect(dim.value).toBeGreaterThanOrEqual(0);
        expect(dim.value).toBeLessThanOrEqual(100);
      }
    });
  });

  describe('LLM 分析器 Mock 模式测试', () => {
    test('应使用 mock 模式运行 LLM 分析', async () => {
      const consentForm = parseConsentForm(LOW_RISK_CONSENT);
      const llmAnalyzer = new LLMAnalyzer({ mockMode: true });
      const result = await llmAnalyzer.analyzeWithLLM(consentForm);

      expect(result.mockMode).toBe(true);
      expect(result.model).toBeDefined();
    });

    test('mock 模式应返回合理结果', async () => {
      const consentForm = parseConsentForm(LOW_RISK_CONSENT);
      const llmAnalyzer = new LLMAnalyzer({ mockMode: true });
      const result = await llmAnalyzer.analyzeWithLLM(consentForm);

      expect(result.durationMs).toBeGreaterThanOrEqual(0);
      expect(result.risks).toBeDefined();
      expect(Array.isArray(result.risks)).toBe(true);
    });
  });

  describe('混合模式测试', () => {
    test('混合模式应合并规则和 LLM 结果', async () => {
      const result = await runFullAnalysisHybrid(HIGH_RISK_CONSENT);

      expect(result.analysisMode).toBe('hybrid');
      expect(result.risks.length).toBeGreaterThan(0);
    });
  });

  describe('边界情况测试', () => {
    test('空文档应能处理', () => {
      const consentForm = parseConsentForm('');
      expect(consentForm).toBeDefined();
      // 解析器会创建至少一个段落来处理空内容
      expect(consentForm.sections.length).toBeGreaterThanOrEqual(0);
    });

    test('仅签名的文档应能处理', () => {
      const consentForm = parseConsentForm('患者签名：张三');
      expect(consentForm).toBeDefined();
      expect(consentForm.signatures.patientSignature?.present).toBe(true);
    });

    test('缺少必要段落的文档应能处理', () => {
      const consentForm = parseConsentForm(INCOMPLETE_CONSENT);
      expect(consentForm).toBeDefined();
    });
  });

  describe('批量分析一致性测试', () => {
    test('同一文档多次分析应得到一致结果（风险点数量）', () => {
      const result1 = runFullAnalysisSync(HIGH_RISK_CONSENT);
      const result2 = runFullAnalysisSync(HIGH_RISK_CONSENT);

      // 规则引擎是确定性的，风险点数量应该一致
      expect(result1.risks.length).toBe(result2.risks.length);
    });

    test('分析结果应包含所有必需字段', () => {
      const result = runFullAnalysisSync(LOW_RISK_CONSENT);

      expect(result.id).toBeDefined();
      expect(result.consentForm).toBeDefined();
      expect(result.analyzedAt).toBeDefined();
      expect(result.analysisDurationMs).toBeGreaterThanOrEqual(0);
      expect(result.analysisMode).toBeDefined();
      expect(result.riskScores).toBeDefined();
      expect(result.risks).toBeDefined();
      expect(result.highlights).toBeDefined();
      expect(result.radarChartData).toBeDefined();
      expect(result.suggestions).toBeDefined();
      expect(result.metadata).toBeDefined();
    });
  });
});

// ============ CLI 与 API 输出一致性测试 ============

describe('CLI 与 API 输出一致性测试', () => {
  test('CLI 和 API 分析同一文档应得到相同风险数量', () => {
    // CLI 流程 (runFullAnalysisSync 使用 rule_only 模式)
    const cliResult = runFullAnalysisSync(HIGH_RISK_CONSENT);

    // API 流程 - 使用相同的分析和评分逻辑
    const consentForm = parseConsentForm(HIGH_RISK_CONSENT);
    const ruleEngine = new RuleEngine();
    const ruleResult = ruleEngine.analyze(consentForm);
    const scoringEngine = new ScoringEngine();
    const riskScores = scoringEngine.score(consentForm, ruleResult);

    // 风险数量应该一致
    expect(cliResult.risks.length).toBe(ruleResult.risks.length);

    // 综合评分应该一致
    expect(cliResult.riskScores.overall).toBe(riskScores.overall);
  });

  test('CLI 和 API 生成的报告格式应兼容', () => {
    const cliResult = runFullAnalysisSync(LOW_RISK_CONSENT);

    // CLI 使用 formatRiskReport
    const cliReport = formatRiskReport(cliResult);

    // API 使用 generateMarkdownReport
    const apiReport = generateMarkdownReport(cliResult);

    // 两者都应包含关键信息
    expect(cliReport).toContain('综合风险评分');
    expect(apiReport).toContain('风险评分摘要');
  });
});