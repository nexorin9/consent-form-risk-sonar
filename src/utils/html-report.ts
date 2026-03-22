/**
 * HTML 报告生成器
 * 生成带样式的可交互 HTML 报告
 */

import type { AnalysisResult, RiskHighlight } from '../types';
import { RISK_LEVEL_NAMES_ZH } from '../types';
import { DIMENSION_NAMES_ZH } from '../types/risk-indicator';
import { generateHighlightedHTML } from '../core/highlighter';
import { generateEChartsRadarConfig } from './radar-chart';
import path from 'path';
import fs from 'fs';

/** 风险等级对应的颜色 */
const RISK_COLORS = {
  low: '#52c41a',
  medium: '#faad14',
  high: '#fa8c16',
  critical: '#ff4d4f',
} as const;

/** 风险类别中文标签 */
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

/** 报告生成选项 */
export interface HTMLReportOptions {
  /** 报告标题 */
  title?: string;
  /** 是否嵌入雷达图 */
  embedRadarChart?: boolean;
  /** 是否嵌入风险高亮 */
  embedHighlights?: boolean;
  /** 是否嵌入修改建议 */
  embedSuggestions?: boolean;
  /** 是否可打印 */
  printable?: boolean;
  /** 自定义 CSS 文件路径 */
  customCss?: string;
  /** 输出文件路径（用于保存） */
  outputPath?: string;
}

/** 默认选项 */
const DEFAULT_OPTIONS: Required<HTMLReportOptions> = {
  title: '知情同意书法律风险分析报告',
  embedRadarChart: true,
  embedHighlights: true,
  embedSuggestions: true,
  printable: false,
  customCss: '',
  outputPath: '',
};

/**
 * 生成完整的 HTML 报告
 * @param result 分析结果
 * @param options 报告选项
 * @returns HTML 字符串
 */
export function generateHTMLReport(
  result: AnalysisResult,
  options: HTMLReportOptions = {}
): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const templatePath = path.join(__dirname, '..', 'templates', 'report.html');

  let template: string;
  if (fs.existsSync(templatePath)) {
    template = fs.readFileSync(templatePath, 'utf-8');
  } else {
    template = getDefaultTemplate();
  }

  // 构建报告内容
  const htmlContent = buildReportHTML(result, opts);

  // 替换模板占位符
  return template
    .replace('{{TITLE}}', opts.title)
    .replace('{{CONTENT}}', htmlContent)
    .replace('{{PRINTABLE_CLASS}}', opts.printable ? 'printable' : '')
    .replace('{{CUSTOM_CSS}}', opts.customCss ? `<link rel="stylesheet" href="${opts.customCss}">` : '');
}

/**
 * 构建报告 HTML 内容
 */
function buildReportHTML(result: AnalysisResult, opts: HTMLReportOptions): string {
  const sections: string[] = [];

  // 报告头部信息
  sections.push(buildHeaderSection(result));

  // 风险评分摘要
  sections.push(buildRiskSummarySection(result));

  // 雷达图
  if (opts.embedRadarChart && result.radarChartData) {
    sections.push(buildRadarChartSection(result));
  }

  // 风险详情
  sections.push(buildRiskDetailsSection(result));

  // 高亮文本
  if (opts.embedHighlights && result.highlights.length > 0) {
    sections.push(buildHighlightsSection(result));
  }

  // 修改建议
  if (opts.embedSuggestions && result.suggestions.length > 0) {
    sections.push(buildSuggestionsSection(result));
  }

  // 页脚
  sections.push(buildFooterSection(result));

  return sections.join('\n');
}

/**
 * 构建报告头部
 */
function buildHeaderSection(result: AnalysisResult): string {
  return `
    <div class="report-header">
      <h1>知情同意书法律风险分析报告</h1>
      <div class="header-info">
        <div class="info-item">
          <span class="label">文档:</span>
          <span class="value">${escapeHtml(result.consentForm.title)}</span>
        </div>
        <div class="info-item">
          <span class="label">文档ID:</span>
          <span class="value">${escapeHtml(result.consentForm.id)}</span>
        </div>
        <div class="info-item">
          <span class="label">分析时间:</span>
          <span class="value">${result.analyzedAt}</span>
        </div>
        <div class="info-item">
          <span class="label">分析耗时:</span>
          <span class="value">${result.analysisDurationMs}ms</span>
        </div>
        <div class="info-item">
          <span class="label">分析模式:</span>
          <span class="value">${
            result.analysisMode === 'hybrid' ? '混合模式（规则+LLM）' :
            result.analysisMode === 'rule_only' ? '仅规则引擎' : '仅LLM分析'
          }</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * 构建风险评分摘要
 */
function buildRiskSummarySection(result: AnalysisResult): string {
  const riskColor = RISK_COLORS[result.riskScores.level];
  const riskName = RISK_LEVEL_NAMES_ZH[result.riskScores.level];

  return `
    <div class="section risk-summary">
      <h2>风险评分摘要</h2>
      <div class="summary-cards">
        <div class="card overall-risk" style="border-color: ${riskColor}">
          <div class="card-value" style="color: ${riskColor}">${result.riskScores.overall}</div>
          <div class="card-label">综合风险评分</div>
          <div class="card-badge" style="background: ${riskColor}">${riskName}</div>
        </div>
        <div class="card">
          <div class="card-value">${result.risks.length}</div>
          <div class="card-label">检测到风险</div>
        </div>
        <div class="card">
          <div class="card-value">${result.suggestions.length}</div>
          <div class="card-label">修改建议</div>
        </div>
      </div>

      <h3>各维度评分</h3>
      <div class="dimension-scores">
        ${result.riskScores.dimensions.map(dim => {
          const riskValue = 100 - dim.score;
          const dimRiskColor = riskValue >= 75 ? RISK_COLORS.critical :
                              riskValue >= 50 ? RISK_COLORS.high :
                              riskValue >= 25 ? RISK_COLORS.medium : RISK_COLORS.low;
          return `
            <div class="dimension-item">
              <div class="dimension-label">${DIMENSION_NAMES_ZH[dim.dimension]}</div>
              <div class="dimension-bar-container">
                <div class="dimension-bar" style="width: ${riskValue}%; background: ${dimRiskColor}"></div>
              </div>
              <div class="dimension-value" style="color: ${dimRiskColor}">${riskValue}分</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/**
 * 构建雷达图 section（内嵌 ECharts）
 */
function buildRadarChartSection(result: AnalysisResult): string {
  const radarConfig = generateEChartsRadarConfig(
    result.riskScores.dimensions,
    result.riskScores.overall,
    { width: 600, height: 400 }
  );

  return `
    <div class="section radar-section">
      <h2>风险雷达图</h2>
      <div id="radar-chart" class="chart-container"
           data-chart-config='${JSON.stringify(radarConfig).replace(/'/g, "&#39;")}'>
        <div class="chart-placeholder">正在加载雷达图...</div>
      </div>
    </div>
  `;
}

/**
 * 构建风险详情 section
 */
function buildRiskDetailsSection(result: AnalysisResult): string {
  if (result.risks.length === 0) {
    return `
      <div class="section risk-details">
        <h2>风险详情</h2>
        <div class="no-risks">
          <span class="icon">✅</span>
          <p>未检测到明显风险</p>
        </div>
      </div>
    `;
  }

  // 按风险等级分组
  const grouped = groupRisksByLevel(result.risks);

  let html = `<div class="section risk-details">
    <h2>风险详情</h2>`;

  for (const level of ['critical', 'high', 'medium', 'low'] as const) {
    const risks = grouped[level];
    if (risks.length === 0) continue;

    const color = RISK_COLORS[level];
    html += `
      <div class="risk-group" data-level="${level}">
        <h3 class="risk-group-title" style="color: ${color}">
          ${RISK_LEVEL_NAMES_ZH[level]} (${risks.length}项)
        </h3>
        <div class="risk-list">
          ${risks.map(risk => `
            <div class="risk-item" data-risk-id="${risk.id}">
              <div class="risk-header">
                <span class="risk-badge" style="background: ${color}">${RISK_LEVEL_NAMES_ZH[risk.level]}</span>
                <span class="risk-category">${CATEGORY_LABELS[risk.category] || risk.category}</span>
              </div>
              <div class="risk-description">${escapeHtml(risk.description)}</div>
              <div class="risk-location">位置: 第${risk.location.lineStart}-${risk.location.lineEnd}行</div>
              <div class="risk-quote">原文: "${escapeHtml(risk.quote)}"</div>
              ${risk.suggestion ? `<div class="risk-suggestion">建议: ${escapeHtml(risk.suggestion)}</div>` : ''}
              ${risk.legalBasis ? `<div class="risk-legal-basis">法律依据: ${escapeHtml(risk.legalBasis)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  html += `</div>`;
  return html;
}

/**
 * 构建高亮文本 section
 */
function buildHighlightsSection(result: AnalysisResult): string {
  const highlightedText = generateHighlightedHTML(result.consentForm, result.highlights);

  return `
    <div class="section highlights-section">
      <h2>风险高亮文本</h2>
      <div class="highlighted-text">
        <pre>${highlightedText}</pre>
      </div>
    </div>
  `;
}

/**
 * 构建修改建议 section
 */
function buildSuggestionsSection(result: AnalysisResult): string {
  const sorted = [...result.suggestions].sort((a, b) => a.priority - b.priority);

  const typeIcons: Record<string, string> = {
    critical_fix: '🔴',
    improvement: '🟡',
    review: '🟠',
    optimization: '🟢',
  };

  const typeLabels: Record<string, string> = {
    critical_fix: '必须修复',
    improvement: '建议改进',
    review: '需人工复核',
    optimization: '优化建议',
  };

  return `
    <div class="section suggestions-section">
      <h2>修改建议</h2>
      <div class="suggestions-list">
        ${sorted.map(suggestion => `
          <div class="suggestion-item" data-type="${suggestion.type}">
            <div class="suggestion-header">
              <span class="suggestion-icon">${typeIcons[suggestion.type]}</span>
              <span class="suggestion-type">${typeLabels[suggestion.type]}</span>
            </div>
            <div class="suggestion-content">${escapeHtml(suggestion.content)}</div>
            ${suggestion.relatedRiskIds.length > 0 ? `
              <div class="suggestion-related">关联风险: ${suggestion.relatedRiskIds.join(', ')}</div>
            ` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

/**
 * 构建页脚
 */
function buildFooterSection(result: AnalysisResult): string {
  return `
    <div class="report-footer">
      <p>本报告由 <strong>Consent Form Legal Risk Sonar</strong> 自动生成</p>
      <p>分析时间: ${result.analyzedAt} | 耗时: ${result.analysisDurationMs}ms</p>
      ${result.metadata.llmModel ? `<p>LLM 模型: ${result.metadata.llmModel}</p>` : ''}
    </div>
  `;
}

/**
 * 按风险等级分组
 */
function groupRisksByLevel(risks: AnalysisResult['risks']): Record<string, AnalysisResult['risks']> {
  const grouped: Record<string, AnalysisResult['risks']> = {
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
 * 获取默认 HTML 模板
 */
function getDefaultTemplate(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{TITLE}}</title>
  <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>
  <style>
    {{CUSTOM_CSS}}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      background: #f5f5f5;
      padding: 20px;
    }
    .report-container {
      max-width: 1000px;
      margin: 0 auto;
      background: #fff;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      overflow: hidden;
    }
    .report-header {
      background: linear-gradient(135deg, #1890ff 0%, #096dd9 100%);
      color: white;
      padding: 30px;
    }
    .report-header h1 { font-size: 24px; margin-bottom: 20px; }
    .header-info { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }
    .info-item { font-size: 14px; }
    .info-item .label { font-weight: bold; margin-right: 5px; }
    .section { padding: 25px 30px; border-bottom: 1px solid #eee; }
    .section h2 { font-size: 18px; margin-bottom: 15px; color: #1890ff; }
    .section h3 { font-size: 15px; margin: 15px 0 10px; color: #333; }
    .summary-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px; margin-bottom: 20px; }
    .card { background: #fafafa; border-radius: 8px; padding: 15px; text-align: center; border: 2px solid transparent; }
    .card-value { font-size: 32px; font-weight: bold; color: #1890ff; }
    .card-label { font-size: 12px; color: #666; margin-top: 5px; }
    .card-badge { display: inline-block; padding: 4px 12px; border-radius: 12px; color: white; font-size: 12px; margin-top: 8px; }
    .dimension-scores { display: flex; flex-direction: column; gap: 10px; }
    .dimension-item { display: flex; align-items: center; gap: 10px; }
    .dimension-label { width: 90px; font-size: 13px; }
    .dimension-bar-container { flex: 1; height: 20px; background: #f0f0f0; border-radius: 4px; overflow: hidden; }
    .dimension-bar { height: 100%; transition: width 0.3s; border-radius: 4px; }
    .dimension-value { width: 50px; text-align: right; font-size: 13px; font-weight: bold; }
    .chart-container { min-height: 400px; }
    .chart-placeholder { height: 400px; display: flex; align-items: center; justify-content: center; color: #999; }
    .no-risks { text-align: center; padding: 30px; color: #52c41a; }
    .no-risks .icon { font-size: 48px; display: block; margin-bottom: 10px; }
    .risk-group { margin-bottom: 20px; }
    .risk-group-title { margin-bottom: 10px; }
    .risk-list { display: flex; flex-direction: column; gap: 15px; }
    .risk-item { background: #fafafa; border-radius: 8px; padding: 15px; border-left: 4px solid #ddd; }
    .risk-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .risk-badge { padding: 2px 8px; border-radius: 4px; color: white; font-size: 11px; }
    .risk-category { font-size: 12px; color: #666; }
    .risk-description { font-size: 14px; margin-bottom: 8px; }
    .risk-location { font-size: 12px; color: #999; margin-bottom: 4px; }
    .risk-quote { font-size: 13px; color: #666; font-style: italic; background: #f5f5f5; padding: 8px; border-radius: 4px; margin-top: 8px; }
    .risk-suggestion { font-size: 13px; color: #1890ff; margin-top: 8px; }
    .risk-legal-basis { font-size: 12px; color: #999; margin-top: 4px; }
    .highlighted-text { background: #fafafa; border-radius: 8px; padding: 15px; overflow-x: auto; }
    .highlighted-text pre { white-space: pre-wrap; word-wrap: break-word; font-size: 13px; line-height: 1.8; }
    mark.risk-low { background: #d9f7be; padding: 1px 2px; border-radius: 2px; }
    mark.risk-medium { background: #fffb8f; padding: 1px 2px; border-radius: 2px; }
    mark.risk-high { background: #ffe58f; padding: 1px 2px; border-radius: 2px; }
    mark.risk-critical { background: #ffccc7; padding: 1px 2px; border-radius: 2px; }
    .suggestions-list { display: flex; flex-direction: column; gap: 15px; }
    .suggestion-item { background: #fafafa; border-radius: 8px; padding: 15px; }
    .suggestion-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .suggestion-icon { font-size: 18px; }
    .suggestion-type { font-size: 12px; color: #666; }
    .suggestion-content { font-size: 14px; }
    .suggestion-related { font-size: 12px; color: #999; margin-top: 8px; }
    .report-footer { background: #fafafa; padding: 20px 30px; text-align: center; font-size: 12px; color: #999; }
    .report-footer p { margin-bottom: 5px; }
    @media print {
      body { background: white; padding: 0; }
      .report-container { box-shadow: none; }
      .section { break-inside: avoid; }
    }
    .printable .section { break-inside: avoid; }
  </style>
</head>
<body>
  <div class="report-container {{PRINTABLE_CLASS}}">
    {{CONTENT}}
  </div>
  <script>
    document.addEventListener('DOMContentLoaded', function() {
      var chartContainers = document.querySelectorAll('#radar-chart[data-chart-config]');
      chartContainers.forEach(function(container) {
        var configAttr = container.getAttribute('data-chart-config');
        if (!configAttr) return;
        try {
          var config = JSON.parse(configAttr);
          var chartDiv = document.createElement('div');
          chartDiv.style.width = '600px';
          chartDiv.style.height = '400px';
          container.innerHTML = '';
          container.appendChild(chartDiv);
          var chart = echarts.init(chartDiv);
          chart.setOption(config);
        } catch (e) {
          container.innerHTML = '<div style="color: red;">雷达图加载失败</div>';
        }
      });
    });
  </script>
</body>
</html>`;
}

/**
 * 保存 HTML 报告到文件
 */
export async function saveHTMLReport(
  result: AnalysisResult,
  outputPath: string,
  options: HTMLReportOptions = {}
): Promise<string> {
  const html = generateHTMLReport(result, { ...options, outputPath });

  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(outputPath, html, 'utf-8');
  return outputPath;
}

/**
 * 生成可打印版本的报告
 */
export function generatePrintableReport(
  result: AnalysisResult,
  options: HTMLReportOptions = {}
): string {
  return generateHTMLReport(result, { ...options, printable: true });
}

/**
 * HTML 实体转义
 */
function escapeHtml(text: string): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
