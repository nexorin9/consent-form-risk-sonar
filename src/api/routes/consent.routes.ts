/**
 * 知情同意书分析路由
 * 处理知情同意书的分析和批量分析请求
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { parseConsentForm } from '../../core/parser';
import { RuleEngine } from '../../core/rule-engine';
import { ScoringEngine } from '../../core/scoring';
import { LLMAnalyzer } from '../../core/llm-analyzer';
import { highlightRisks } from '../../core/highlighter';
import { generateRadarData } from '../../utils/radar-chart';
import { MemoryCache, generateCacheKey, generateTextHash } from '../../utils/cache';
import { ConcurrencyController, getConcurrencyStats } from '../../utils/concurrency';
import type {
  AnalyzeRequest,
  AnalyzeResponse,
  BatchAnalyzeRequest,
  BatchAnalyzeResponse,
  AnalysisResult,
  AnalysisMode,
  OverallSuggestion,
} from '../../types';
import { AppError } from '../middleware/error-handler';
import { asyncHandler } from '../middleware/error-handler';
import { validateAnalyzeRequest, validateBatchAnalyzeRequest } from '../middleware/validate-request';

const router = Router();

// 路由前缀
const ROUTE_PREFIX = '/api';

/**
 * 分析结果缓存（基于文本哈希）
 */
const analysisResultCache = new MemoryCache<AnalysisResult>({
  maxSize: 50,
  defaultTtl: 5 * 60 * 1000, // 5 分钟
});

/**
 * 批量分析并发控制器
 */
const batchConcurrencyController = new ConcurrencyController({
  maxConcurrent: 3, // 批量分析时限制为 3 个并发
  maxQueueSize: 10,
  taskTimeout: 180000, // 3 分钟超时
});

/**
 * 生成唯一请求ID
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 创建完整分析结果
 */
async function performAnalysis(
  consentForm: ReturnType<typeof parseConsentForm>,
  analysisMode: AnalysisMode,
  llmAnalyzer: LLMAnalyzer
): Promise<AnalysisResult> {
  const startTime = Date.now();

  // 规则引擎分析
  const ruleEngine = new RuleEngine();
  const ruleResult = ruleEngine.analyze(consentForm);

  // 评分引擎计算
  const scoringEngine = new ScoringEngine();
  const riskScores = scoringEngine.score(consentForm, ruleResult);

  // 生成雷达图数据
  const radarChartData = generateRadarData(riskScores.dimensions, riskScores.overall);

  // LLM 分析（如果启用）
  let llmRisks: Awaited<ReturnType<typeof llmAnalyzer.analyzeWithLLM>> = { risks: [], hiddenRisks: [], overallSuggestions: [], model: 'none', durationMs: 0, mockMode: false };
  if (analysisMode === 'llm_only' || analysisMode === 'hybrid') {
    try {
      llmRisks = await llmAnalyzer.analyzeWithLLM(consentForm);
    } catch (error) {
      console.warn('LLM analysis failed, continuing with rule-based analysis:', error);
    }
  }

  // 合并风险（混合模式下去重）
  let allRisks = ruleResult.risks;
  if (analysisMode === 'hybrid' && llmRisks.risks.length > 0) {
    const ruleRiskIds = new Set(ruleResult.risks.map(r => `${r.category}_${r.quote}`));
    const uniqueLlmRisks = llmRisks.risks.filter(r => {
      const key = `${r.category}_${r.quote}`;
      return !ruleRiskIds.has(key);
    });
    allRisks = [...ruleResult.risks, ...uniqueLlmRisks];
  } else if (analysisMode === 'llm_only') {
    allRisks = llmRisks.risks;
  }

  // 重新评分（如果使用了LLM风险）
  if (analysisMode !== 'rule_only' && llmRisks.risks.length > 0) {
    const combinedRisks = [...ruleResult.risks, ...llmRisks.risks];
    const summary = scoringEngine.summarize(combinedRisks);
    riskScores.dimensions = scoringEngine.scoreAllDimensions(combinedRisks);
    riskScores.overall = scoringEngine.calculateOverall(riskScores.dimensions);
    riskScores.level = scoringEngine.assignLevel(riskScores.overall);
  }

  // 高亮风险段落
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

  // 添加LLM建议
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

  const analysisDurationMs = Date.now() - startTime;

  return {
    id: `analysis_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    consentForm,
    analyzedAt: new Date().toISOString(),
    analysisDurationMs,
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
      source: 'api',
    },
  };
}

/**
 * POST /api/analyze
 * 分析知情同意书
 */
router.post(
  '/analyze',
  validateAnalyzeRequest,
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as AnalyzeRequest;
    const requestId = generateRequestId();

    let consentForm: ReturnType<typeof parseConsentForm>;
    let inputText: string;

    // 解析输入
    if (body.text) {
      inputText = body.text;
      consentForm = parseConsentForm(body.text);
    } else if (body.filePath) {
      // 检查文件是否存在
      if (!fs.existsSync(body.filePath)) {
        throw new AppError(
          `文件未找到: ${body.filePath}`,
          400,
          'VALIDATION_ERROR',
          `指定的文件路径不存在。请检查文件路径是否正确，并确保文件存在。`
        );
      }
      const fileContent = fs.readFileSync(body.filePath, 'utf-8');
      inputText = fileContent;
      consentForm = parseConsentForm(fileContent);
    } else {
      throw new AppError(
        '缺少必要参数',
        400,
        'VALIDATION_ERROR',
        '请提供 text（知情同意书文本内容）或 filePath（文件路径）中的至少一个参数。'
      );
    }

    // 确定分析模式
    const analysisMode: AnalysisMode = body.analysisMode || 'hybrid';

    // 检查缓存（仅对纯文本分析启用缓存，rule_only 模式）
    const useCache = analysisMode === 'rule_only' && body.text && !body.filePath;
    if (useCache) {
      const cacheKey = generateCacheKey(inputText, { prefix: 'analysis', salt: analysisMode });
      const cachedResult = analysisResultCache.get(cacheKey);
      if (cachedResult) {
        console.log(`[Cache HIT] Key: ${cacheKey.substring(0, 20)}...`);
        const response: AnalyzeResponse = {
          result: cachedResult,
          requestId,
          cached: true,
        };
        res.status(200).json(response);
        return;
      }
    }

    // 创建 LLM 分析器
    const llmAnalyzer = new LLMAnalyzer({
      mockMode: analysisMode === 'rule_only',
    });

    // 执行分析
    const result = await performAnalysis(consentForm, analysisMode, llmAnalyzer);

    // 缓存结果
    if (useCache) {
      const cacheKey = generateCacheKey(inputText, { prefix: 'analysis', salt: analysisMode });
      analysisResultCache.set(cacheKey, result);
    }

    // 构建响应
    const response: AnalyzeResponse = {
      result,
      requestId,
    };

    res.status(200).json(response);
  })
);

/**
 * POST /api/analyze/batch
 * 批量分析知情同意书
 */
router.post(
  '/analyze/batch',
  validateBatchAnalyzeRequest,
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as BatchAnalyzeRequest;
    const requestId = generateRequestId();
    const batchId = `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();

    const results: AnalysisResult[] = [];
    const failures: Array<{ index: number; fileName: string; error: string }> = [];

    // 确定分析模式
    const analysisMode: AnalysisMode = body.analysisMode || 'hybrid';

    // 检查并发控制器状态
    const concurrencyStats = batchConcurrencyController.getStats();
    if (!batchConcurrencyController.canAcceptTask()) {
      throw new AppError(
        '服务繁忙，请稍后重试',
        503,
        'SERVICE_UNAVAILABLE',
        `当前服务器繁忙（${concurrencyStats.running} 个任务正在运行，${concurrencyStats.queued} 个任务在队列中等待）。请稍后重试，或减少批量分析的文件数量。`
      );
    }

    // 处理每个文件（带并发控制）
    const analysisPromises = body.filePaths.map(async (filePath, i) => {
      const fileName = path.basename(filePath);

      return batchConcurrencyController.run(async () => {
        try {
          if (!fs.existsSync(filePath)) {
            return { index: i, fileName, error: `文件未找到: ${filePath}`, result: null };
          }

          const fileContent = fs.readFileSync(filePath, 'utf-8');
          const consentForm = parseConsentForm(fileContent);

          // 创建 LLM 分析器（每个任务独立创建）
          const llmAnalyzer = new LLMAnalyzer({
            mockMode: analysisMode === 'rule_only',
          });

          const result = await performAnalysis(consentForm, analysisMode, llmAnalyzer);
          return { index: i, fileName, result, error: null };
        } catch (error) {
          return {
            index: i,
            fileName,
            error: error instanceof Error ? error.message : '分析过程中发生未知错误',
            result: null,
          };
        }
      }, `batch_${batchId}_${i}`);
    });

    // 等待所有分析完成
    const outcomes = await Promise.all(analysisPromises);

    // 收集结果和失败
    for (const outcome of outcomes) {
      if (outcome.error) {
        failures.push({
          index: outcome.index,
          fileName: outcome.fileName,
          error: outcome.error,
        });
      } else if (outcome.result) {
        results.push(outcome.result);
      }
    }

    // 按原始顺序排序结果
    results.sort((a, b) => {
      // 简化排序逻辑
      return 0;
    });

    const completedAt = new Date().toISOString();
    const totalDurationMs = Date.now() - startTime;
    const successRate = body.filePaths.length > 0
      ? (results.length / body.filePaths.length) * 100
      : 0;

    // 获取最终并发统计
    const finalStats = batchConcurrencyController.getStats();

    const batchResult = {
      batchId,
      results,
      startedAt: new Date(startTime).toISOString(),
      completedAt,
      totalDurationMs,
      successRate,
      failures: failures.length > 0 ? failures : undefined,
      concurrency: {
        maxConcurrent: finalStats.maxConcurrent,
        running: finalStats.running,
        queued: finalStats.queued,
      },
    };

    const response: BatchAnalyzeResponse = {
      batchResult,
      requestId,
    };

    res.status(200).json(response);
  })
);

/**
 * GET /api/templates
 * 获取内置模板列表
 */
router.get(
  '/templates',
  asyncHandler(async (_req: Request, res: Response) => {
    const templatesDir = path.join(process.cwd(), 'data', 'samples');

    // 如果模板目录不存在，返回默认模板列表
    if (!fs.existsSync(templatesDir)) {
      const defaultTemplates = [
        {
          id: 'surgery-consent',
          name: '手术知情同意书',
          description: '标准手术知情同意书模板',
          documentType: 'surgery' as const,
          path: 'data/samples/surgery-consent.txt',
        },
        {
          id: 'anesthesia-consent',
          name: '麻醉知情同意书',
          description: '标准麻醉知情同意书模板',
          documentType: 'anesthesia' as const,
          path: 'data/samples/anesthesia-consent.txt',
        },
        {
          id: 'procedure-consent',
          name: '特殊检查/操作知情同意书',
          description: '特殊检查或操作知情同意书模板',
          documentType: 'procedure' as const,
          path: 'data/samples/procedure-consent.txt',
        },
        {
          id: 'low-risk-consent',
          name: '低风险知情同意书',
          description: '低风险知情同意书示例',
          documentType: 'other' as const,
          path: 'data/samples/low-risk-consent.txt',
        },
        {
          id: 'high-risk-consent',
          name: '高风险知情同意书',
          description: '含问题条款的高风险知情同意书示例',
          documentType: 'other' as const,
          path: 'data/samples/high-risk-consent.txt',
        },
      ];

      res.status(200).json({
        templates: defaultTemplates,
        total: defaultTemplates.length,
      });
      return;
    }

    // 扫描模板目录
    const files = fs.readdirSync(templatesDir).filter(f => f.endsWith('.txt'));
    const templates = files.map(fileName => {
      const filePath = path.join(templatesDir, fileName);
      const content = fs.readFileSync(filePath, 'utf-8');
      const consentForm = parseConsentForm(content);

      return {
        id: fileName.replace('.txt', ''),
        name: consentForm.title || fileName,
        description: `知情同意书模板: ${fileName}`,
        documentType: consentForm.documentType,
        path: `data/samples/${fileName}`,
      };
    });

    res.status(200).json({
      templates,
      total: templates.length,
    });
  })
);

/**
 * GET /api/cache/stats
 * 获取缓存统计信息
 */
router.get(
  '/cache/stats',
  asyncHandler(async (_req: Request, res: Response) => {
    const cacheStats = analysisResultCache.getStats();
    const concurrencyStats = getConcurrencyStats();

    res.status(200).json({
      cache: {
        size: cacheStats.size,
        maxSize: cacheStats.maxSize,
        hits: cacheStats.hits,
        misses: cacheStats.misses,
        hitRate: analysisResultCache.getHitRate().toFixed(2) + '%',
      },
      concurrency: {
        running: concurrencyStats.running,
        queued: concurrencyStats.queued,
        maxConcurrent: concurrencyStats.maxConcurrent,
        completed: concurrencyStats.completed,
        failed: concurrencyStats.failed,
      },
    });
  })
);

/**
 * DELETE /api/cache
 * 清空分析缓存
 */
router.delete(
  '/cache',
  asyncHandler(async (_req: Request, res: Response) => {
    const stats = analysisResultCache.getStats();
    analysisResultCache.clear();

    res.status(200).json({
      message: 'Cache cleared successfully',
      previousStats: stats,
    });
  })
);

export default router;
