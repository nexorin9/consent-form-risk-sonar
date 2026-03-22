/**
 * 图表模板模块
 * 提供 ECharts 图表的基础配置模板
 */

/** 默认图表配置 */
export function getDefaultChartOptions(): Record<string, any> {
  return {
    responsive: true,
    maintainAspectRatio: true,
    animation: true,
    animationDuration: 1000,
    animationEasing: 'cubicOut' as const,
  };
}

/** 雷达图基础配置 */
export function getRadarChartBaseConfig(): Record<string, any> {
  return {
    shape: 'polygon',
    splitNumber: 5,
    center: ['50%', '50%'],
    radius: '65%',
    startAngle: 90,
    clockwise: true,
    indicator: [],
  };
}

/** 雷达图维度名称映射（中文） */
export const RADAR_DIMENSION_NAMES_ZH: Record<string, string> = {
  vagueness: '模糊度',
  inequality: '不平等性',
  completeness: '完整性',
  legality: '法律合规性',
  format: '格式规范性',
  semantic_risk: '语义风险',
};

/** 雷达图维度颜色配置 */
export const RADAR_DIMENSION_COLORS: Record<string, string> = {
  vagueness: '#8c8c8c',
  inequality: '#ff7875',
  completeness: '#ffc069',
  legality: '#ff4d4f',
  format: '#95de64',
  semantic_risk: '#597ef7',
};

/** 风险等级颜色 */
export const RISK_LEVEL_COLORS = {
  low: '#52c41a',
  medium: '#faad14',
  high: '#fa8c16',
  critical: '#ff4d4f',
} as const;

/** 风险等级标签 */
export const RISK_LEVEL_LABELS = {
  low: '低风险',
  medium: '中等风险',
  high: '高风险',
  critical: '极高风险',
} as const;

/**
 * 获取基于风险值的颜色
 */
export function getRiskColor(riskValue: number): string {
  if (riskValue >= 75) return RISK_LEVEL_COLORS.critical;
  if (riskValue >= 50) return RISK_LEVEL_COLORS.high;
  if (riskValue >= 25) return RISK_LEVEL_COLORS.medium;
  return RISK_LEVEL_COLORS.low;
}

/**
 * 获取风险等级标签
 */
export function getRiskLabel(riskValue: number): string {
  if (riskValue >= 75) return RISK_LEVEL_LABELS.critical;
  if (riskValue >= 50) return RISK_LEVEL_LABELS.high;
  if (riskValue >= 25) return RISK_LEVEL_LABELS.medium;
  return RISK_LEVEL_LABELS.low;
}

/**
 * 雷达图样式模板
 */
export interface RadarStyleTemplate {
  areaStyle: {
    color: string;
    opacity: number;
  };
  lineStyle: {
    color: string;
    width: number;
  };
  itemStyle: {
    color: string;
    borderColor: string;
    borderWidth: number;
  };
}

/**
 * 获取雷达图样式模板
 */
export function getRadarStyleTemplate(riskValue: number): RadarStyleTemplate {
  const color = getRiskColor(riskValue);

  return {
    areaStyle: {
      color: `${color}40`, // 40 = 25% opacity in hex
      opacity: 0.6,
    },
    lineStyle: {
      color,
      width: 2,
    },
    itemStyle: {
      color,
      borderColor: '#ffffff',
      borderWidth: 2,
    },
  };
}

/**
 * 图表主题配置
 */
export const CHART_THEME = {
  fontFamily: '"Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif',
  fontSize: {
    title: 16,
    legend: 12,
    axisLabel: 11,
    tooltip: 12,
  },
  colors: [
    '#5470c6',
    '#91cc75',
    '#fac858',
    '#ee6666',
    '#73c0de',
    '#3ba272',
    '#fc8452',
    '#9a60b4',
    '#ea7ccc',
  ],
  grid: {
    left: '10%',
    right: '5%',
    top: '15%',
    bottom: '15%',
    containLabel: true,
  },
  tooltip: {
    trigger: 'item',
    backgroundColor: 'rgba(50, 50, 50, 0.9)',
    borderColor: '#333',
    borderWidth: 1,
    textStyle: {
      color: '#fff',
    },
  },
};
