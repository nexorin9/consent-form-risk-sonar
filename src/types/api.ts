/**
 * API 相关类型定义
 */

import type { AnalysisResult, BatchAnalysisResult, ReportOptions } from './analysis-result';
import type { ConsentDocumentType, RiskLevel } from './consent-form';

/** API 错误响应 */
export interface ApiError {
  /** 错误代码 */
  code: string;
  /** 错误消息 */
  message: string;
  /** 详细信息 */
  details?: string;
  /** 请求ID */
  requestId?: string;
}

/** API 错误代码 */
export const API_ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  PARSE_ERROR: 'PARSE_ERROR',
  ANALYSIS_ERROR: 'ANALYSIS_ERROR',
  LLM_ERROR: 'LLM_ERROR',
  RATE_LIMIT: 'RATE_LIMIT',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  NOT_FOUND: 'NOT_FOUND',
} as const;

/** 分析请求 */
export interface AnalyzeRequest {
  /** 知情同意书文本 */
  text?: string;
  /** 知情同意书文件路径 */
  filePath?: string;
  /** 文档类型（可选，自动检测） */
  documentType?: ConsentDocumentType;
  /** 分析模式 */
  analysisMode?: 'rule_only' | 'llm_only' | 'hybrid';
  /** 报告选项 */
  reportOptions?: ReportOptions;
  /** 风险阈值（可选） */
  riskThreshold?: number;
}

/** 分析响应 */
export interface AnalyzeResponse {
  /** 分析结果 */
  result: AnalysisResult;
  /** 请求ID */
  requestId: string;
  /** 是否来自缓存 */
  cached?: boolean;
}

/** 批量分析请求 */
export interface BatchAnalyzeRequest {
  /** 文件路径列表 */
  filePaths: string[];
  /** 分析模式 */
  analysisMode?: 'rule_only' | 'llm_only' | 'hybrid';
  /** 报告选项 */
  reportOptions?: ReportOptions;
}

/** 批量分析响应 */
export interface BatchAnalyzeResponse {
  /** 批量分析结果 */
  batchResult: BatchAnalysisResult;
  /** 请求ID */
  requestId: string;
}

/** 模板列表项 */
export interface TemplateListItem {
  /** 模板ID */
  id: string;
  /** 模板名称 */
  name: string;
  /** 模板描述 */
  description: string;
  /** 文档类型 */
  documentType: ConsentDocumentType;
  /** 模板路径 */
  path: string;
}

/** 模板列表响应 */
export interface TemplateListResponse {
  /** 模板列表 */
  templates: TemplateListItem[];
  /** 总数 */
  total: number;
}

/** 健康检查响应 */
export interface HealthResponse {
  /** 服务状态 */
  status: 'healthy' | 'degraded' | 'unhealthy';
  /** 版本 */
  version: string;
  /** LLM 服务状态 */
  llmService?: 'available' | 'unavailable' | 'rate_limited';
  /** 依赖服务 */
  dependencies: {
    [key: string]: {
      status: 'up' | 'down';
      latencyMs?: number;
    };
  };
}

/** API 分页参数 */
export interface PaginationParams {
  /** 页码（从1开始） */
  page: number;
  /** 每页数量 */
  pageSize: number;
}

/** API 分页响应 */
export interface PaginatedResponse<T> {
  /** 数据列表 */
  data: T[];
  /** 总数 */
  total: number;
  /** 页码 */
  page: number;
  /** 每页数量 */
  pageSize: number;
  /** 总页数 */
  totalPages: number;
}

/** 分析历史记录项 */
export interface AnalysisHistoryItem {
  /** 记录ID */
  id: string;
  /** 文件名 */
  fileName: string;
  /** 文档类型 */
  documentType: ConsentDocumentType;
  /** 风险等级 */
  riskLevel: RiskLevel;
  /** 综合评分 */
  overallScore: number;
  /** 分析时间 */
  analyzedAt: string;
}

/** API 路由配置 */
export interface ApiRouteConfig {
  /** 路由前缀 */
  prefix: string;
  /** 超时时间（毫秒） */
  timeoutMs: number;
  /** 最大请求体大小 */
  maxBodySize: string;
  /** CORS 配置 */
  cors: {
    enabled: boolean;
    origins: string[];
  };
}

/** 默认 API 配置 */
export const DEFAULT_API_CONFIG: ApiRouteConfig = {
  prefix: '/api',
  timeoutMs: 60000,
  maxBodySize: '10mb',
  cors: {
    enabled: true,
    origins: ['*'],
  },
};
