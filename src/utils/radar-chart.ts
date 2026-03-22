/**
 * 雷达图数据生成模块
 * 生成 ECharts 雷达图配置
 */

import type { ECharts } from 'echarts';
import type {
  RiskDimension,
  DimensionScore,
} from '../types/risk-indicator';
import type {
  RadarChartData,
  RadarDimension,
  RadarIndicator,
  AnalysisResult,
} from '../types/analysis-result';
import {
  DIMENSION_NAMES_ZH,
} from '../types/risk-indicator';
import { getDefaultChartOptions } from './chart-templates';

/** 雷达图配色方案 */
const RISK_COLORS = {
  low: '#52c41a',      // 绿色 - 低风险
  medium: '#faad14',   // 黄色 - 中等风险
  high: '#fa8c16',     // 橙色 - 高风险
  critical: '#ff4d4f', // 红色 - 极高风险
} as const;

/** 雷达图数据生成选项 */
export interface RadarChartOptions {
  /** 图表宽度 */
  width?: number;
  /** 图表高度 */
  height?: number;
  /** 是否显示图例 */
  showLegend?: boolean;
  /** 是否启用动画 */
  animation?: boolean;
  /** 背景颜色 */
  backgroundColor?: string;
  /** 自定义标题 */
  title?: string;
  /** 是否显示评分标签 */
  showLabels?: boolean;
}

/** 默认雷达图选项 */
const DEFAULT_OPTIONS: Required<RadarChartOptions> = {
  width: 600,
  height: 500,
  showLegend: true,
  animation: true,
  backgroundColor: 'transparent',
  title: '',
  showLabels: true,
};

/**
 * 从分析结果生成雷达图数据
 */
export function generateRadarData(
  dimensionScores: DimensionScore[],
  overallRisk: number
): RadarChartData {
  const maxValue = 100;

  const dimensions: RadarDimension[] = dimensionScores.map(ds => ({
    id: ds.dimension,
    name: DIMENSION_NAMES_ZH[ds.dimension],
    nameZh: DIMENSION_NAMES_ZH[ds.dimension],
    value: 100 - ds.score, // 转换为风险值
  }));

  const indicator: RadarIndicator = {
    name: '风险值',
    values: dimensions.map(d => d.value),
  };

  return {
    dimensions,
    maxValue,
    indicators: [indicator],
  };
}

/**
 * 生成 ECharts 雷达图完整配置
 */
export function generateEChartsRadarConfig(
  dimensionScores: DimensionScore[],
  overallRisk: number,
  options: RadarChartOptions = {}
): EChartsOption {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  // 计算风险值
  const riskValues = dimensionScores.map(ds => 100 - ds.score);
  const dimensionNames = dimensionScores.map(
    ds => DIMENSION_NAMES_ZH[ds.dimension]
  );

  // 根据综合风险评分确定颜色
  const riskLevel = overallRisk >= 75 ? 'critical' :
    overallRisk >= 50 ? 'high' :
      overallRisk >= 25 ? 'medium' : 'low';
  const riskColor = RISK_COLORS[riskLevel];

  const defaultOptions = getDefaultChartOptions();

  const config: EChartsOption = {
    ...defaultOptions,
    title: opts.title ? {
      text: opts.title,
      left: 'center',
      top: 10,
      textStyle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333',
      },
    } : undefined,
    backgroundColor: opts.backgroundColor,
    animation: opts.animation,
    radar: {
      indicator: dimensionNames.map((name, i) => ({
        name: `${name}\n${riskValues[i]}分`,
        max: 100,
        color: riskValues[i] >= 75 ? RISK_COLORS.critical :
          riskValues[i] >= 50 ? RISK_COLORS.high :
            riskValues[i] >= 25 ? RISK_COLORS.medium : RISK_COLORS.low,
      })),
      shape: 'polygon',
      splitNumber: 5,
      axisName: {
        color: '#333',
        fontSize: 12,
      },
      splitLine: {
        lineStyle: {
          color: '#e0e0e0',
          width: 1,
        },
      },
      splitArea: {
        show: true,
        areaStyle: {
          color: ['#fafafa', '#f0f0f0', '#e8e8e8', '#e0e0e0', '#d8d8d8'].slice(0, 5).reverse(),
        },
      },
      axisLine: {
        lineStyle: {
          color: '#ccc',
        },
      },
    },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: riskValues,
            name: `综合风险: ${overallRisk}分`,
            symbol: 'circle',
            symbolSize: 8,
            lineStyle: {
              color: riskColor,
              width: 2,
            },
            areaStyle: {
              color: `${riskColor}40`,
            },
            itemStyle: {
              color: riskColor,
              borderColor: '#fff',
              borderWidth: 2,
            },
            label: {
              show: opts.showLabels,
              formatter: '{c}',
              color: '#333',
              fontSize: 11,
            },
          },
        ],
      },
    ],
  };

  return config;
}

/**
 * 生成风险热力图数据
 */
export interface HeatmapData {
  /** 维度列表 */
  dimensions: string[];
  /** 时间序列 */
  timeSeries: string[];
  /** 热力图数据 */
  data: Array<{ row: number; col: number; value: number }>;
}

/**
 * 生成风险趋势热力图数据
 */
export function generateRiskHeatmap(
  analysisResults: AnalysisResult[]
): HeatmapData {
  const dimensions = Object.values(DIMENSION_NAMES_ZH);
  const timeSeries = analysisResults.map((r, i) =>
    `分析${i + 1}`
  );

  const data: HeatmapData['data'] = [];

  analysisResults.forEach((result, rowIndex) => {
    result.riskScores.dimensions.forEach((dimScore, colIndex) => {
      data.push({
        row: rowIndex,
        col: colIndex,
        value: 100 - dimScore.score,
      });
    });
  });

  return {
    dimensions,
    timeSeries,
    data,
  };
}

/**
 * 生成 ECharts 热力图配置
 */
export function generateEChartsHeatmapConfig(
  heatmapData: HeatmapData,
  options: RadarChartOptions = {}
): EChartsOption {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const defaultOptions = getDefaultChartOptions();

  const config: EChartsOption = {
    ...defaultOptions,
    title: opts.title ? {
      text: opts.title,
      left: 'center',
      top: 10,
    } : undefined,
    backgroundColor: opts.backgroundColor,
    animation: opts.animation,
    tooltip: {
      position: 'top',
      formatter: (params: any) => {
        const dim = heatmapData.dimensions[params.value[1]];
        const time = heatmapData.timeSeries[params.value[0]];
        const value = params.value[2];
        return `${time}<br/>${dim}: ${value}分`;
      },
    },
    grid: {
      left: '15%',
      right: '5%',
      top: opts.title ? '15%' : '10%',
      bottom: '15%',
    },
    xAxis: {
      type: 'category',
      data: heatmapData.timeSeries,
      splitArea: { show: true },
      axisLabel: {
        rotate: 45,
        fontSize: 10,
      },
    },
    yAxis: {
      type: 'category',
      data: heatmapData.dimensions,
      splitArea: { show: true },
      axisLabel: {
        fontSize: 11,
      },
    },
    visualMap: {
      min: 0,
      max: 100,
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: '5%',
      inRange: {
        color: ['#52c41a', '#faad14', '#fa8c16', '#ff4d4f'],
      },
      formatter: (value: number) => `${value}分`,
    },
    series: [
      {
        type: 'heatmap',
        data: heatmapData.data.map(d => [d.col, d.row, d.value]),
        label: {
          show: true,
          formatter: (params: any) => params.value[2].toString(),
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(0, 0, 0, 0.5)',
          },
        },
      },
    ],
  };

  return config;
}

/**
 * 生成风险趋势图数据
 */
export interface TrendChartData {
  /** 分析结果列表 */
  results: AnalysisResult[];
  /** 维度列表 */
  dimensions: string[];
}

/**
 * 生成 ECharts 折线图配置（多份知情同意书对比）
 */
export function generateTrendChartConfig(
  trendData: TrendChartData,
  options: RadarChartOptions = {}
): EChartsOption {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const defaultOptions = getDefaultChartOptions();

  // 为每份分析结果生成一个 series
  const series = trendData.results.map((result, index) => {
    const riskValues = result.riskScores.dimensions.map(ds => 100 - ds.score);
    return {
      name: `分析${index + 1} (风险:${result.riskScores.overall}分)`,
      type: 'line' as const,
      data: riskValues,
      smooth: true,
      symbol: 'circle',
      symbolSize: 6,
      lineStyle: {
        width: 2,
      },
    };
  });

  const config: EChartsOption = {
    ...defaultOptions,
    title: opts.title ? {
      text: opts.title,
      left: 'center',
      top: 10,
    } : undefined,
    backgroundColor: opts.backgroundColor,
    animation: opts.animation,
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'line',
      },
    },
    legend: {
      data: series.map(s => s.name),
      bottom: 10,
      type: 'scroll',
    },
    grid: {
      left: '15%',
      right: '5%',
      top: opts.title ? '15%' : '10%',
      bottom: '20%',
    },
    xAxis: {
      type: 'category',
      data: trendData.dimensions,
      axisLabel: {
        rotate: 45,
        fontSize: 11,
      },
    },
    yAxis: {
      type: 'value',
      name: '风险值',
      min: 0,
      max: 100,
      axisLabel: {
        formatter: '{value}分',
      },
    },
    series,
  };

  return config;
}

/**
 * 将 ECharts 配置保存为图片
 */
export async function saveChartAsImage(
  chart: ECharts,
  filename: string,
  options: {
    type?: 'png' | 'jpeg' | 'svg';
    pixelRatio?: number;
  } = {}
): Promise<string> {
  const { type = 'png', pixelRatio = 2 } = options;

  const dataUrl = chart.getDataURL({
    type,
    pixelRatio,
    backgroundColor: '#fff',
  });

  // 如果需要保存到文件（Node.js 环境）
  if (filename) {
    const fs = await import('fs');
    const path = await import('path');

    // 将 dataUrl 转换为 buffer 并保存
    const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    const dir = path.dirname(filename);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(filename, buffer);
    return filename;
  }

  return dataUrl;
}

/**
 * 初始化 ECharts 实例（仅浏览器环境）
 */
export function initECharts(
  container: any,
  options?: RadarChartOptions
): ECharts {
  // 动态导入 echarts
  const echarts = require('echarts');
  const chart = echarts.init(container);

  if (options?.backgroundColor) {
    chart.setOption({ backgroundColor: options.backgroundColor });
  }

  return chart;
}

// ECharts 选项类型
type EChartsOption = Record<string, any>;
