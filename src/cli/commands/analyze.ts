/**
 * analyze 命令
 * 分析知情同意书
 */

import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import { parseConsentForm } from '../../core/parser';
import { RuleEngine } from '../../core/rule-engine';
import { ScoringEngine } from '../../core/scoring';
import { LLMAnalyzer } from '../../core/llm-analyzer';
import { highlightRisks, formatRiskReport, generateMarkdownReport, generateJSONReport } from '../../core/highlighter';
import { generateRadarData } from '../../utils/radar-chart';
import { CLI_COLORS, RISK_LEVEL_COLORS } from '../../types/cli';
import type { ConsentDocumentType, AnalysisMode, AnalysisResult, OverallSuggestion, ConsentRisk } from '../../types';
import type { RiskLevel } from '../../types';

interface AnalyzeOptions {
  input: string;
  output?: string;
  format: 'json' | 'markdown' | 'html' | 'text';
  noLlm: boolean;
  threshold: number;
  type?: ConsentDocumentType;
}

/**
 * 创建 analyze 命令
 */
export function createAnalyzeCommand(): Command {
  const cmd = new Command('analyze');
  cmd
    .description('分析知情同意书的法律风险')
    .requiredOption('-i, --input <path>', '输入文件路径')
    .option('-o, --output <path>', '输出报告路径')
    .option('-f, --format <type>', '输出格式: json, markdown, html, text', 'markdown')
    .option('--no-llm', '跳过 LLM 分析（仅使用规则引擎）', false)
    .option('-t, --threshold <number>', '风险阈值（0-100），超过此阈值的结果将标记为警告', '0')
    .option('--type <type>', '文档类型: surgery, anesthesia, procedure, blood_transfusion, experimental, other')
    .action(async (options: AnalyzeOptions) => {
      await analyzeConsentForm(options);
    });

  return cmd;
}

/**
 * 分析知情同意书
 */
async function analyzeConsentForm(options: AnalyzeOptions): Promise<void> {
  const { input, output, format, noLlm, threshold } = options;

  // 检查输入文件
  if (!fs.existsSync(input)) {
    console.error(`${CLI_COLORS.red}错误: 文件不存在: ${input}${CLI_COLORS.reset}`);
    process.exit(1);
  }

  // 读取文件
  const fileContent = fs.readFileSync(input, 'utf-8');
  if (!fileContent.trim()) {
    console.error(`${CLI_COLORS.red}错误: 文件为空: ${input}${CLI_COLORS.reset}`);
    process.exit(1);
  }

  console.log(`
${CLI_COLORS.cyan}╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   知情同意书法律风险分析                                         ║
║   Consent Form Legal Risk Sonar                               ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝${CLI_COLORS.reset}
`);
  console.log(`${CLI_COLORS.dim}📂 输入文件:${CLI_COLORS.reset} ${input}`);
  console.log(`${CLI_COLORS.dim}📝 分析模式:${CLI_COLORS.reset} ${noLlm ? '仅规则引擎' : '混合模式（规则 + LLM）'}`);
  console.log(`${CLI_COLORS.dim}📊 输出格式:${CLI_COLORS.reset} ${format}`);
  console.log('');

  // 解析知情同意书
  console.log(`${CLI_COLORS.dim}⏳ 解析文档...${CLI_COLORS.reset}`);
  const consentForm = parseConsentForm(fileContent);
  console.log(`${CLI_COLORS.green}✅ 解析完成${CLI_COLORS.reset} - ${consentForm.sections.length} 个段落`);

  // 规则引擎分析
  console.log(`${CLI_COLORS.dim}⏳ 执行规则分析...${CLI_COLORS.reset}`);
  const ruleEngine = new RuleEngine();
  const ruleResult = ruleEngine.analyze(consentForm);
  console.log(`${CLI_COLORS.green}✅ 规则分析完成${CLI_COLORS.reset} - 检测到 ${ruleResult.risks.length} 个风险`);

  // LLM 分析
  let llmRisks: Awaited<ReturnType<LLMAnalyzer['analyzeWithLLM']>> = {
    risks: [],
    hiddenRisks: [],
    overallSuggestions: [],
    model: 'none',
    durationMs: 0,
    mockMode: false,
  };

  const analysisMode: AnalysisMode = noLlm ? 'rule_only' : 'hybrid';

  if (!noLlm) {
    console.log(`${CLI_COLORS.dim}⏳ 执行 LLM 分析...${CLI_COLORS.reset}`);
    const llmAnalyzer = new LLMAnalyzer({ mockMode: false });
    try {
      llmRisks = await llmAnalyzer.analyzeWithLLM(consentForm);
      if (llmRisks.mockMode) {
        console.log(`${CLI_COLORS.yellow}⚠️ LLM 分析降级为 mock 模式（未配置 API 密钥）${CLI_COLORS.reset}`);
      } else {
        console.log(`${CLI_COLORS.green}✅ LLM 分析完成${CLI_COLORS.reset} - ${llmRisks.risks.length} 个额外风险`);
      }
    } catch (error) {
      console.log(`${CLI_COLORS.yellow}⚠️ LLM 分析失败，降级为规则引擎模式${CLI_COLORS.reset}`);
    }
  }

  // 合并风险
  let allRisks = ruleResult.risks;
  if (!noLlm && llmRisks.risks.length > 0) {
    // 混合模式：合并规则和LLM结果，去重
    const ruleRiskIds = new Set(ruleResult.risks.map(r => `${r.category}_${r.quote}`));
    const uniqueLlmRisks = llmRisks.risks.filter(r => {
      const key = `${r.category}_${r.quote}`;
      return !ruleRiskIds.has(key);
    });
    allRisks = [...ruleResult.risks, ...uniqueLlmRisks];
  }

  // 评分
  console.log(`${CLI_COLORS.dim}⏳ 计算风险评分...${CLI_COLORS.reset}`);
  const scoringEngine = new ScoringEngine();
  const riskScores = scoringEngine.score(consentForm, ruleResult);

  // 重新评分（如果使用了LLM风险）
  if (!noLlm && llmRisks.risks.length > 0) {
    const combinedRisks = [...ruleResult.risks, ...llmRisks.risks];
    riskScores.dimensions = scoringEngine.scoreAllDimensions(combinedRisks);
    riskScores.overall = scoringEngine.calculateOverall(riskScores.dimensions);
    riskScores.level = scoringEngine.assignLevel(riskScores.overall);
  }

  const radarChartData = generateRadarData(riskScores.dimensions, riskScores.overall);

  // 高亮
  const highlights = highlightRisks(consentForm, allRisks);

  // 生成建议
  const suggestions: OverallSuggestion[] = [];
  if (riskScores.level === 'critical' || riskScores.level === 'high') {
    suggestions.push({
      type: 'critical_fix',
      content: `该知情同意书存在${riskScores.level === 'critical' ? '极高' : '高'}法律风险，建议立即修改`,
      priority: 1,
      relatedRiskIds: allRisks.filter(r => r.level === riskScores.level).map(r => r.id),
    });
  }

  if (llmRisks.overallSuggestions && llmRisks.overallSuggestions.length > 0) {
    for (const suggestion of llmRisks.overallSuggestions) {
      suggestions.push({
        type: 'review',
        content: suggestion,
        priority: 3,
        relatedRiskIds: [],
      });
    }
  }

  // 构建分析结果
  const result: AnalysisResult = {
    id: `cli_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    consentForm,
    analyzedAt: new Date().toISOString(),
    analysisDurationMs: 0,
    analysisMode,
    riskScores: {
      dimensions: riskScores.dimensions,
      overall: riskScores.overall,
      level: riskScores.level,
      radar: radarChartData,
    },
    risks: allRisks,
    highlights,
    radarChartData,
    suggestions,
    metadata: {
      ruleEngineVersion: '1.0.0',
      llmModel: llmRisks.mockMode ? undefined : llmRisks.model,
      llmCalls: llmRisks.mockMode ? undefined : 1,
      rulesApplied: ruleResult.statistics.totalChecks,
      source: 'cli',
    },
  };

  // 输出结果
  console.log(`${CLI_COLORS.green}✅ 分析完成${CLI_COLORS.reset}\n`);

  // 显示摘要
  displaySummary(result, threshold);

  // 生成报告
  let report: string;
  switch (format) {
    case 'json':
      report = generateJSONReport(result);
      break;
    case 'html':
      // HTML 格式暂时使用 markdown
      report = generateMarkdownReport(result);
      break;
    case 'text':
      report = formatRiskReport(result);
      break;
    case 'markdown':
    default:
      report = generateMarkdownReport(result);
      break;
  }

  // 输出或保存报告
  if (output) {
    fs.writeFileSync(output, report, 'utf-8');
    console.log(`${CLI_COLORS.green}📄 报告已保存: ${output}${CLI_COLORS.reset}`);
  } else {
    console.log('\n' + '─'.repeat(60));
    console.log(report);
  }
}

/**
 * 显示分析摘要
 */
function displaySummary(result: AnalysisResult, threshold: number): void {
  const levelColor = RISK_LEVEL_COLORS[result.riskScores.level] || CLI_COLORS.white;
  const levelName = {
    low: '低风险',
    medium: '中等风险',
    high: '高风险',
    critical: '极高风险',
  }[result.riskScores.level];

  console.log(`
${CLI_COLORS.cyan}═══════════════════════════════════════════════════════════════════${CLI_COLORS.reset}
${CLI_COLORS.cyan}                           分析结果摘要                              ${CLI_COLORS.reset}
${CLI_COLORS.cyan}═══════════════════════════════════════════════════════════════════${CLI_COLORS.reset}

  ${CLI_COLORS.bright}综合风险评分:${CLI_COLORS.reset} ${result.riskScores.overall}/100
  ${CLI_COLORS.bright}风险等级:${CLI_COLORS.reset} ${levelColor}${levelName}${CLI_COLORS.reset}
  ${CLI_COLORS.bright}检测到风险:${CLI_COLORS.reset} ${result.risks.length} 项

  ${CLI_COLORS.dim}各维度评分:${CLI_COLORS.reset}
`);

  for (const dim of result.riskScores.dimensions) {
    const dimRiskValue = 100 - dim.score;
    const bar = generateScoreBar(dimRiskValue);
    const riskLevel = dimRiskValue < 30 ? CLI_COLORS.green : dimRiskValue < 60 ? CLI_COLORS.yellow : CLI_COLORS.red;
    console.log(`    ${dim.dimension.padEnd(16)} ${riskLevel}${bar}${CLI_COLORS.reset} ${dim.score}分`);
  }

  console.log('');

  if (result.risks.length > 0) {
    console.log(`  ${CLI_COLORS.bright}风险详情:${CLI_COLORS.reset}`);
    const groupedByLevel = groupRisksByLevel(result.risks);

    for (const [level, risks] of Object.entries(groupedByLevel) as [RiskLevel, typeof result.risks][]) {
      if (risks.length === 0) continue;
      const color = RISK_LEVEL_COLORS[level] || CLI_COLORS.white;
      console.log(`    ${color}${levelNameMap[level]} (${risks.length}项):${CLI_COLORS.reset}`);
      for (const risk of risks.slice(0, 3)) {
        console.log(`      • ${risk.description}`);
      }
      if (risks.length > 3) {
        console.log(`      ${CLI_COLORS.dim}... 还有 ${risks.length - 3} 项${CLI_COLORS.reset}`);
      }
    }
  }

  // 检查是否超过阈值
  if (threshold > 0 && result.riskScores.overall >= threshold) {
    console.log(`
  ${CLI_COLORS.red}⚠️ 警告: 综合风险评分 (${result.riskScores.overall}) 超过了设定阈值 (${threshold})${CLI_COLORS.reset}`);
  }
}

const levelNameMap: Record<RiskLevel, string> = {
  low: '低风险',
  medium: '中等风险',
  high: '高风险',
  critical: '极高风险',
};

/**
 * 按风险等级分组
 */
function groupRisksByLevel(risks: ConsentRisk[]): Record<RiskLevel, ConsentRisk[]> {
  const grouped: Record<RiskLevel, ConsentRisk[]> = {
    critical: [],
    high: [],
    medium: [],
    low: [],
  };

  for (const risk of risks) {
    grouped[risk.level].push(risk);
  }

  return grouped;
}

/**
 * 生成分数条形图
 */
function generateScoreBar(score: number, width: number = 20): string {
  const filled = Math.round((score / 100) * width);
  const empty = width - filled;
  return '█'.repeat(filled) + '░'.repeat(empty);
}
