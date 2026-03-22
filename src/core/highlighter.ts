/**
 * 风险高亮定位模块
 * 为知情同意书中的风险段落添加高亮标记，生成定位信息和报告
 */

import type {
  ConsentForm,
  ConsentRisk,
  RiskHighlight,
  RiskLevel,
} from '../types';
import { RISK_LEVEL_NAMES_ZH } from '../types';
import type { AnalysisResult, ReportOptions } from '../types';

/** 高亮样式映射 */
const HIGHLIGHT_STYLES: Record<RiskLevel, { cssClass: string; symbol: string }> = {
  low: { cssClass: 'risk-low', symbol: '⚪' },
  medium: { cssClass: 'risk-medium', symbol: '🟡' },
  high: { cssClass: 'risk-high', symbol: '🟠' },
  critical: { cssClass: 'risk-critical', symbol: '🔴' },
};

/** 风险类别中文描述 */
const CATEGORY_LABELS: Record<string, string> = {
  vague_language: '模糊表述',
  unilateral_terms: '单方面条款',
  missing_disclosure: '缺失告知',
  illegal_terms: '违法条款',
  format_issues: '格式问题',
  completeness: '完整性问题',
  unfair_terms: '不公平条款',
  hidden_risk: '隐藏风险',
};

/**
 * 为知情同意书中的风险添加高亮标记
 * @param consentForm 知情同意书
 * @param risks 风险列表
 * @returns 高亮列表
 */
export function highlightRisks(
  consentForm: ConsentForm,
  risks: ConsentRisk[]
): RiskHighlight[] {
  const highlights: RiskHighlight[] = [];

  for (const risk of risks) {
    const style = HIGHLIGHT_STYLES[risk.level];

    // 尝试从段落中获取高亮文本
    const section = consentForm.sections.find(s => s.id === risk.sectionId);
    const highlightText = section?.content.substring(
      risk.location.charStart,
      risk.location.charEnd
    ) || risk.quote;

    const highlight: RiskHighlight = {
      id: `hl-${risk.id}`,
      riskId: risk.id,
      type: getHighlightType(risk.level),
      text: highlightText,
      location: {
        sectionId: risk.sectionId,
        lineStart: risk.location.lineStart,
        lineEnd: risk.location.lineEnd,
        charStart: risk.location.charStart,
        charEnd: risk.location.charEnd,
      },
      cssClass: style.cssClass,
      tooltip: buildTooltip(risk),
    };

    highlights.push(highlight);
  }

  return highlights;
}

/**
 * 根据风险等级确定高亮类型
 */
function getHighlightType(level: RiskLevel): RiskHighlight['type'] {
  switch (level) {
    case 'critical':
      return 'background';
    case 'high':
      return 'underline';
    case 'medium':
      return 'border';
    default:
      return 'tag';
  }
}

/**
 * 构建风险提示文本
 */
function buildTooltip(risk: ConsentRisk): string {
  const parts: string[] = [
    `[${RISK_LEVEL_NAMES_ZH[risk.level]}]`,
    CATEGORY_LABELS[risk.category] || risk.category,
    risk.description,
  ];

  if (risk.suggestion) {
    parts.push(`建议: ${risk.suggestion}`);
  }

  if (risk.legalBasis) {
    parts.push(`法律依据: ${risk.legalBasis}`);
  }

  return parts.join('\n');
}

/**
 * 获取所有风险位置列表
 * @param consentForm 知情同意书
 * @param risks 风险列表
 * @returns 位置信息列表
 */
export function getRiskLocations(
  consentForm: ConsentForm,
  risks: ConsentRisk[]
): Array<{
  sectionId: string;
  sectionTitle?: string;
  lineStart: number;
  lineEnd: number;
  charStart: number;
  charEnd: number;
  riskLevel: RiskLevel;
  riskDescription: string;
}> {
  return risks.map(risk => {
    const section = consentForm.sections.find(s => s.id === risk.sectionId);
    return {
      sectionId: risk.sectionId,
      sectionTitle: section?.title,
      lineStart: risk.location.lineStart,
      lineEnd: risk.location.lineEnd,
      charStart: risk.location.charStart,
      charEnd: risk.location.charEnd,
      riskLevel: risk.level,
      riskDescription: risk.description,
    };
  });
}

/**
 * 格式化风险报告文本
 * @param result 分析结果
 * @returns 格式化的纯文本报告
 */
export function formatRiskReport(result: AnalysisResult): string {
  const lines: string[] = [];

  // 标题
  lines.push('═'.repeat(60));
  lines.push(`知情同意书法律风险分析报告`);
  lines.push('═'.repeat(60));
  lines.push('');

  // 基本信息
  lines.push(`📋 文档: ${result.consentForm.title}`);
  lines.push(`🆔 文档ID: ${result.consentForm.id}`);
  lines.push(`📅 分析时间: ${result.analyzedAt}`);
  lines.push(`⏱️ 分析耗时: ${result.analysisDurationMs}ms`);
  lines.push(`🔍 分析模式: ${result.analysisMode}`);
  lines.push('');

  // 风险评分
  lines.push('─'.repeat(60));
  lines.push('📊 风险评分');
  lines.push('─'.repeat(60));
  lines.push(`综合风险评分: ${result.riskScores.overall}/100`);
  lines.push(`风险等级: ${RISK_LEVEL_NAMES_ZH[result.riskScores.level]}`);
  lines.push('');

  // 各维度评分
  lines.push('各维度评分:');
  for (const dim of result.riskScores.dimensions) {
    const bar = generateScoreBar(dim.score);
    lines.push(`  ${dim.dimension}: ${bar} ${dim.score}分`);
  }
  lines.push('');

  // 风险列表
  lines.push('─'.repeat(60));
  lines.push(`🚨 风险列表 (共 ${result.risks.length} 项)`);
  lines.push('─'.repeat(60));

  if (result.risks.length === 0) {
    lines.push('✅ 未检测到明显风险');
  } else {
    for (const risk of result.risks) {
      const symbol = HIGHLIGHT_STYLES[risk.level].symbol;
      lines.push('');
      lines.push(`${symbol} [${RISK_LEVEL_NAMES_ZH[risk.level]}] ${risk.description}`);
      lines.push(`   类别: ${CATEGORY_LABELS[risk.category] || risk.category}`);
      lines.push(`   位置: 第${risk.location.lineStart}-${risk.location.lineEnd}行`);
      lines.push(`   原文: "${risk.quote}"`);
      if (risk.suggestion) {
        lines.push(`   建议: ${risk.suggestion}`);
      }
    }
  }

  lines.push('');

  // 修改建议
  if (result.suggestions.length > 0) {
    lines.push('─'.repeat(60));
    lines.push('💡 修改建议');
    lines.push('─'.repeat(60));

    const sorted = [...result.suggestions].sort((a, b) => a.priority - b.priority);
    for (const suggestion of sorted) {
      const typeLabel = {
        critical_fix: '🔴 必须修复',
        improvement: '🟡 建议改进',
        review: '🟠 需人工复核',
        optimization: '🟢 优化建议',
      }[suggestion.type];
      lines.push('');
      lines.push(`${typeLabel}: ${suggestion.content}`);
    }
    lines.push('');
  }

  lines.push('═'.repeat(60));
  lines.push('报告结束');

  return lines.join('\n');
}

/**
 * 生成分数条形图
 */
function generateScoreBar(score: number, width: number = 20): string {
  const filled = Math.round((score / 100) * width);
  const empty = width - filled;
  return '█'.repeat(filled) + '░'.repeat(empty);
}

/**
 * 生成 Markdown 格式报告
 * @param result 分析结果
 * @param options 报告选项
 * @returns Markdown 格式报告字符串
 */
export function generateMarkdownReport(
  result: AnalysisResult,
  options?: Partial<ReportOptions>
): string {
  const includeRadar = options?.includeRadarChart ?? true;
  const includeHighlights = options?.includeHighlights ?? true;
  const includeSuggestions = options?.includeSuggestions ?? true;

  const lines: string[] = [];

  // 标题
  lines.push('# 知情同意书法律风险分析报告');
  lines.push('');
  lines.push(`**文档**: ${result.consentForm.title}`);
  lines.push(`**分析时间**: ${result.analyzedAt}`);
  lines.push(`**分析模式**: ${result.analysisMode}`);
  lines.push('');

  // 风险评分摘要
  lines.push('## 📊 风险评分摘要');
  lines.push('');
  lines.push(`| 指标 | 值 |`);
  lines.push(`|------|-----|`);
  lines.push(`| 综合评分 | **${result.riskScores.overall}/100** |`);
  lines.push(`| 风险等级 | **${RISK_LEVEL_NAMES_ZH[result.riskScores.level]}** |`);
  lines.push(`| 检测到风险 | ${result.risks.length} 项 |`);
  lines.push('');

  // 雷达图数据
  if (includeRadar && result.radarChartData) {
    lines.push('## 📈 风险雷达图');
    lines.push('');
    lines.push('```');
    lines.push('维度名称          | 得分');
    lines.push('-----------------|------');
    for (const dim of result.radarChartData.dimensions) {
      const name = dim.nameZh || dim.name;
      const bar = generateScoreBar(dim.value, 30);
      lines.push(`${name.padEnd(16)} | ${bar} ${dim.value}`);
    }
    lines.push('```');
    lines.push('');
  }

  // 风险列表
  lines.push('## 🚨 风险详情');
  lines.push('');

  if (result.risks.length === 0) {
    lines.push('✅ 未检测到明显风险');
    lines.push('');
  } else {
    // 按风险等级分组
    const grouped = groupRisksByLevel(result.risks);
    for (const [level, risks] of Object.entries(grouped)) {
      lines.push(`### ${HIGHLIGHT_STYLES[level as RiskLevel].symbol} ${RISK_LEVEL_NAMES_ZH[level as RiskLevel]} (${risks.length}项)`);
      lines.push('');

      for (const risk of risks) {
        lines.push(`#### ${risk.description}`);
        lines.push('');
        lines.push(`- **类别**: ${CATEGORY_LABELS[risk.category] || risk.category}`);
        lines.push(`- **位置**: 第${risk.location.lineStart}-${risk.location.lineEnd}行`);
        lines.push(`- **原文**: > "${risk.quote}"`);
        if (risk.suggestion) {
          lines.push(`- **建议**: ${risk.suggestion}`);
        }
        if (risk.legalBasis) {
          lines.push(`- **法律依据**: ${risk.legalBasis}`);
        }
        lines.push('');
      }
    }
  }

  // 高亮文本
  if (includeHighlights && result.highlights.length > 0) {
    lines.push('## 🎨 风险高亮文本');
    lines.push('');

    for (const hl of result.highlights) {
      const style = HIGHLIGHT_STYLES[findRiskLevel(result.risks, hl.riskId)];
      lines.push(`\`\`\`${style.cssClass}`);
      lines.push(`${style.symbol} ${hl.text}`);
      lines.push(`\`\`\``);
      lines.push('');
    }
  }

  // 修改建议
  if (includeSuggestions && result.suggestions.length > 0) {
    lines.push('## 💡 修改建议');
    lines.push('');

    const sorted = [...result.suggestions].sort((a, b) => a.priority - b.priority);
    for (const suggestion of sorted) {
      const typeIcon = {
        critical_fix: '🔴',
        improvement: '🟡',
        review: '🟠',
        optimization: '🟢',
      }[suggestion.type];
      lines.push(`### ${typeIcon} ${suggestion.content}`);
      lines.push('');
      if (suggestion.relatedRiskIds.length > 0) {
        lines.push(`关联风险: ${suggestion.relatedRiskIds.join(', ')}`);
        lines.push('');
      }
    }
  }

  // 页脚
  lines.push('---');
  lines.push('');
  lines.push(`*本报告由 Consent Form Legal Risk Sonar 自动生成*`);
  lines.push(`*分析时间: ${result.analyzedAt} | 耗时: ${result.analysisDurationMs}ms*`);

  return lines.join('\n');
}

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
 * 根据风险ID查找风险等级
 */
function findRiskLevel(risks: ConsentRisk[], riskId: string): RiskLevel {
  const risk = risks.find(r => r.id === riskId);
  return risk?.level ?? 'low';
}

/**
 * 生成 JSON 格式报告
 * @param result 分析结果
 * @param options 报告选项
 * @returns JSON 格式报告字符串
 */
export function generateJSONReport(
  result: AnalysisResult,
  options?: Partial<ReportOptions>
): string {
  const includeRadar = options?.includeRadarChart ?? true;
  const includeHighlights = options?.includeHighlights ?? true;
  const includeSuggestions = options?.includeSuggestions ?? true;

  const output: Record<string, unknown> = {
    id: result.id,
    document: {
      id: result.consentForm.id,
      title: result.consentForm.title,
      documentType: result.consentForm.documentType,
      language: result.consentForm.language,
    },
    analysis: {
      analyzedAt: result.analyzedAt,
      durationMs: result.analysisDurationMs,
      mode: result.analysisMode,
      metadata: result.metadata,
    },
    riskAssessment: {
      overallScore: result.riskScores.overall,
      riskLevel: result.riskScores.level,
      riskLevelName: RISK_LEVEL_NAMES_ZH[result.riskScores.level],
      dimensions: result.riskScores.dimensions.map(d => ({
        dimension: d.dimension,
        score: d.score,
        weight: d.weight,
        deductions: d.deductions.map(ded => ({
          ruleId: ded.ruleId,
          reason: ded.reason,
          deduction: ded.deduction,
          sectionId: ded.sectionId,
        })),
      })),
    },
    risks: result.risks.map(risk => ({
      id: risk.id,
      sectionId: risk.sectionId,
      category: risk.category,
      categoryName: CATEGORY_LABELS[risk.category] || risk.category,
      level: risk.level,
      levelName: RISK_LEVEL_NAMES_ZH[risk.level],
      description: risk.description,
      quote: risk.quote,
      location: {
        lineStart: risk.location.lineStart,
        lineEnd: risk.location.lineEnd,
        charStart: risk.location.charStart,
        charEnd: risk.location.charEnd,
      },
      suggestion: risk.suggestion,
      legalBasis: risk.legalBasis,
    })),
  };

  if (includeRadar && result.radarChartData) {
    output.radarChart = result.radarChartData;
  }

  if (includeHighlights) {
    output.highlights = result.highlights.map(hl => ({
      id: hl.id,
      riskId: hl.riskId,
      type: hl.type,
      text: hl.text,
      location: hl.location,
      cssClass: hl.cssClass,
      tooltip: hl.tooltip,
    }));
  }

  if (includeSuggestions) {
    output.suggestions = result.suggestions;
  }

  return JSON.stringify(output, null, 2);
}

/**
 * 生成带高亮的 HTML 文本（用于在 HTML 报告中嵌入）
 * @param consentForm 知情同意书
 * @param highlights 高亮列表
 * @returns 带高亮标记的 HTML 文本
 */
export function generateHighlightedHTML(
  consentForm: ConsentForm,
  highlights: RiskHighlight[]
): string {
  // 构建位置索引：按 lineStart 分组，同一段落的高亮放一起
  const highlightMap = new Map<number, RiskHighlight[]>();
  for (const hl of highlights) {
    const key = hl.location.lineStart;
    if (!highlightMap.has(key)) {
      highlightMap.set(key, []);
    }
    highlightMap.get(key)!.push(hl);
  }

  // 按行处理
  const lines = consentForm.rawText.split('\n');
  const htmlLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const line = lines[i];
    const lineHighlights = highlightMap.get(lineNum) || [];

    if (lineHighlights.length === 0) {
      htmlLines.push(escapeHtml(line));
      continue;
    }

    // 按字符位置排序高亮
    const sorted = [...lineHighlights].sort(
      (a, b) => a.location.charStart - b.location.charStart
    );

    let html = '';
    let lastEnd = 0;

    for (const hl of sorted) {
      // 添加高亮前的文本
      if (hl.location.charStart > lastEnd) {
        html += escapeHtml(line.substring(lastEnd, hl.location.charStart));
      }

      // 添加高亮文本
      const highlightText = line.substring(
        hl.location.charStart,
        hl.location.charEnd
      );
      const tooltipAttr = hl.tooltip
        ? ` title="${escapeHtml(hl.tooltip)}"`
        : '';
      html += `<mark class="${hl.cssClass}"${tooltipAttr}>${escapeHtml(highlightText)}</mark>`;

      lastEnd = hl.location.charEnd;
    }

    // 添加剩余文本
    if (lastEnd < line.length) {
      html += escapeHtml(line.substring(lastEnd));
    }

    htmlLines.push(html);
  }

  return htmlLines.join('\n');
}

/**
 * HTML 实体转义
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * 将分析结果中的风险位置导出为行号列表
 * @param risks 风险列表
 * @returns 按行号排序的位置列表
 */
export function exportRiskLines(risks: ConsentRisk[]): number[] {
  const lines = new Set<number>();
  for (const risk of risks) {
    for (let line = risk.location.lineStart; line <= risk.location.lineEnd; line++) {
      lines.add(line);
    }
  }
  return Array.from(lines).sort((a, b) => a - b);
}
