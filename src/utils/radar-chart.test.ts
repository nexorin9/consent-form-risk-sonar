/**
 * 雷达图生成器单元测试
 */

import {
  generateRadarData,
  generateEChartsRadarConfig,
  generateRiskHeatmap,
  generateTrendChartConfig,
} from './radar-chart';
import { getRiskColor, getRiskLabel } from './chart-templates';
import type { DimensionScore } from '../types/risk-indicator';

// Mock dimension scores for testing
const mockDimensionScores: DimensionScore[] = [
  {
    dimension: 'vagueness',
    score: 70,
    weight: 0.2,
    deductions: [],
  },
  {
    dimension: 'inequality',
    score: 45,
    weight: 0.2,
    deductions: [],
  },
  {
    dimension: 'completeness',
    score: 85,
    weight: 0.2,
    deductions: [],
  },
  {
    dimension: 'legality',
    score: 30,
    weight: 0.2,
    deductions: [],
  },
  {
    dimension: 'format',
    score: 90,
    weight: 0.1,
    deductions: [],
  },
  {
    dimension: 'semantic_risk',
    score: 55,
    weight: 0.1,
    deductions: [],
  },
];

describe('radar-chart', () => {
  describe('generateRadarData', () => {
    it('should generate radar chart data from dimension scores', () => {
      const overallRisk = 45;
      const result = generateRadarData(mockDimensionScores, overallRisk);

      expect(result.maxValue).toBe(100);
      expect(result.dimensions).toHaveLength(6);
      expect(result.indicators).toHaveLength(1);
    });

    it('should convert scores to risk values (100 - score)', () => {
      const scores: DimensionScore[] = [
        { dimension: 'vagueness', score: 70, weight: 0.2, deductions: [] },
        { dimension: 'inequality', score: 45, weight: 0.2, deductions: [] },
        { dimension: 'completeness', score: 85, weight: 0.2, deductions: [] },
        { dimension: 'legality', score: 30, weight: 0.2, deductions: [] },
        { dimension: 'format', score: 90, weight: 0.1, deductions: [] },
        { dimension: 'semantic_risk', score: 55, weight: 0.1, deductions: [] },
      ];

      const result = generateRadarData(scores, 45);

      // Check that values are risk values (100 - score)
      expect(result.dimensions[0].value).toBe(30); // 100 - 70
      expect(result.dimensions[1].value).toBe(55); // 100 - 45
      expect(result.dimensions[2].value).toBe(15); // 100 - 85
    });

    it('should include dimension names in Chinese', () => {
      const result = generateRadarData(mockDimensionScores, 45);

      expect(result.dimensions[0].name).toBe('模糊度');
      expect(result.dimensions[1].name).toBe('不平等性');
    });
  });

  describe('generateEChartsRadarConfig', () => {
    it('should generate valid ECharts configuration', () => {
      const config = generateEChartsRadarConfig(mockDimensionScores, 45);

      expect(config).toBeDefined();
      expect(config.radar).toBeDefined();
      expect(config.series).toBeDefined();
      expect(config.series[0].type).toBe('radar');
    });

    it('should apply custom title when provided', () => {
      const config = generateEChartsRadarConfig(mockDimensionScores, 45, {
        title: '测试雷达图',
      });

      expect(config.title).toBeDefined();
      expect((config.title as any).text).toBe('测试雷达图');
    });

    it('should set correct risk color for high risk', () => {
      const highRiskConfig = generateEChartsRadarConfig(mockDimensionScores, 80);

      // For risk >= 75, should use critical color
      const seriesData = highRiskConfig.series[0].data[0];
      expect(seriesData.itemStyle.color).toBe('#ff4d4f');
    });

    it('should set correct risk color for low risk', () => {
      const lowRiskConfig = generateEChartsRadarConfig(mockDimensionScores, 15);

      const seriesData = lowRiskConfig.series[0].data[0];
      expect(seriesData.itemStyle.color).toBe('#52c41a');
    });

    it('should respect showLabels option', () => {
      const withLabels = generateEChartsRadarConfig(mockDimensionScores, 45, {
        showLabels: true,
      });
      const withoutLabels = generateEChartsRadarConfig(mockDimensionScores, 45, {
        showLabels: false,
      });

      expect((withLabels.series[0].data[0] as any).label.show).toBe(true);
      expect((withoutLabels.series[0].data[0] as any).label.show).toBe(false);
    });
  });

  describe('generateRiskHeatmap', () => {
    it('should generate heatmap data structure', () => {
      // Use type assertion to simplify mock data
      const mockResults = [
        {
          id: '1',
          consentForm: {} as any,
          analyzedAt: '2024-01-01',
          analysisDurationMs: 100,
          analysisMode: 'rule_only' as const,
          riskScores: {
            dimensions: mockDimensionScores,
            overall: 45,
            level: 'medium' as const,
            radar: { dimensions: [], maxValue: 100, indicators: [] },
          },
          risks: [],
          highlights: [],
          radarChartData: { dimensions: [], maxValue: 100, indicators: [] },
          metadata: {
            ruleEngineVersion: '1.0',
            rulesApplied: 10,
            source: 'cli' as const,
          },
          suggestions: [],
        },
        {
          id: '2',
          consentForm: {} as any,
          analyzedAt: '2024-01-02',
          analysisDurationMs: 120,
          analysisMode: 'rule_only' as const,
          riskScores: {
            dimensions: mockDimensionScores.map(ds => ({
              ...ds,
              score: 100 - ds.score,
            })),
            overall: 55,
            level: 'high' as const,
            radar: { dimensions: [], maxValue: 100, indicators: [] },
          },
          risks: [],
          highlights: [],
          radarChartData: { dimensions: [], maxValue: 100, indicators: [] },
          metadata: {
            ruleEngineVersion: '1.0',
            rulesApplied: 10,
            source: 'cli' as const,
          },
          suggestions: [],
        },
      ] as any;

      const heatmap = generateRiskHeatmap(mockResults);

      expect(heatmap.dimensions).toHaveLength(6);
      expect(heatmap.timeSeries).toHaveLength(2);
      expect(heatmap.data).toHaveLength(12); // 2 results * 6 dimensions
    });
  });

  describe('generateTrendChartConfig', () => {
    it('should generate trend chart with multiple series', () => {
      const mockResults = [
        {
          id: '1',
          consentForm: {} as any,
          analyzedAt: '2024-01-01',
          analysisDurationMs: 100,
          analysisMode: 'rule_only' as const,
          riskScores: {
            dimensions: mockDimensionScores,
            overall: 45,
            level: 'medium' as const,
            radar: { dimensions: [], maxValue: 100, indicators: [] },
          },
          risks: [],
          highlights: [],
          radarChartData: { dimensions: [], maxValue: 100, indicators: [] },
          metadata: {
            ruleEngineVersion: '1.0',
            rulesApplied: 10,
            source: 'cli' as const,
          },
          suggestions: [],
        },
      ] as any;

      const trendData = {
        results: mockResults,
        dimensions: ['模糊度', '不平等性', '完整性', '法律合规性', '格式规范性', '语义风险'],
      };

      const config = generateTrendChartConfig(trendData);

      expect(config.xAxis).toBeDefined();
      expect(config.yAxis).toBeDefined();
      expect(config.series).toBeDefined();
      expect(config.series).toHaveLength(1);
      expect(config.series[0].type).toBe('line');
    });
  });

  describe('getRiskColor', () => {
    it('should return correct color for each risk level', () => {
      expect(getRiskColor(10)).toBe('#52c41a'); // low
      expect(getRiskColor(30)).toBe('#faad14'); // medium
      expect(getRiskColor(60)).toBe('#fa8c16'); // high
      expect(getRiskColor(80)).toBe('#ff4d4f'); // critical
    });
  });

  describe('getRiskLabel', () => {
    it('should return correct label for each risk level', () => {
      expect(getRiskLabel(10)).toBe('低风险');
      expect(getRiskLabel(30)).toBe('中等风险');
      expect(getRiskLabel(60)).toBe('高风险');
      expect(getRiskLabel(80)).toBe('极高风险');
    });
  });
});
