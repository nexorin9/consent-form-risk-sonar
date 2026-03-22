# Consent Form Risk Sonar

知情同意书法律风险声纳 - 用 NLP + LLM 分析知情同意书文本，输出法律风险雷达图，定位高风险段落，提供修改建议。帮助医院法务科/医务部降低知情同意法律风险。

## 功能特性

- **智能解析**: 自动识别知情同意书段落结构（标题、正文、签名区）
- **规则引擎**: 基于法规的风险关键词检测
- **LLM 深度分析**: 利用大语言模型进行语义风险评估
- **风险雷达图**: 多维度可视化风险评分
- **修改建议**: 为每个风险点提供具体的修改建议
- **模板偏离检测**: 检测知情同意书与标准模板的偏离程度
- **多种输出格式**: 支持 JSON、Markdown、HTML 报告

## 技术栈

- Node.js / TypeScript
- Express (API 服务)
- Natural (NLP 文本分析)
- ECharts (可视化)
- Anthropic Claude API (LLM 分析)

## 安装

```bash
npm install
```

## 配置

复制 `.env.example` 为 `.env` 并配置 API 密钥：

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```
ANTHROPIC_API_KEY=your_api_key_here
```

### 配置说明

| 环境变量 | 说明 | 默认值 |
|---------|------|--------|
| `ANTHROPIC_API_KEY` | Anthropic API 密钥 | - |
| `PORT` | API 服务端口 | `3000` |
| `LOG_LEVEL` | 日志级别 | `info` |
| `CACHE_ENABLED` | 是否启用分析结果缓存 | `true` |
| `MAX_CONCURRENT` | 最大并发分析数 | `5` |

### 分析模式

| 模式 | 说明 |
|------|------|
| `rule_only` | 仅使用规则引擎分析（无需 API 密钥） |
| `llm_only` | 仅使用 LLM 分析 |
| `hybrid` | 混合模式，规则 + LLM（默认） |

## 使用

### CLI 使用

```bash
# 分析知情同意书
npm run dev -- analyze -i data/samples/surgery-consent.txt -o report.md

# 仅使用规则引擎（不调用 LLM）
npm run dev -- analyze -i data/samples/surgery-consent.txt --no-llm

# 输出 JSON 格式
npm run dev -- analyze -i data/samples/surgery-consent.txt -f json -o report.json

# 输出 HTML 报告
npm run dev -- analyze -i data/samples/surgery-consent.txt -f html -o report.html

# 批量分析目录
npm run dev -- analyze -i data/samples/ -o results/

# 设置风险阈值（只显示高于此分数的风险）
npm run dev -- analyze -i data/samples/surgery-consent.txt --threshold 50

# 启动 API 服务
npm run dev -- serve

# 获取内置模板列表
npm run dev -- templates

# 查看版本
npm run dev -- version
```

### CLI 参数说明

| 参数 | 简写 | 说明 |
|------|------|------|
| `--input`, `-i` | 输入文件或目录路径 | 必填 |
| `--output`, `-o` | 输出报告路径 | 默认输出到控制台 |
| `--format`, `-f` | 输出格式：`json`/`markdown`/`html` | 默认 `markdown` |
| `--no-llm` | 跳过 LLM 分析，仅使用规则引擎 | - |
| `--threshold` | 风险阈值（0-100） | 默认 `0` |
| `--mode` | 分析模式：`rule_only`/`llm_only`/`hybrid` | 默认 `hybrid` |

### API 使用

#### 启动服务器

```bash
npm run serve
# 或开发模式
npm run dev -- serve
```

服务器将在 http://localhost:3000 启动。

#### 分析知情同意书

```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "text": "知情同意书内容..."
  }'
```

或使用文件路径：

```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "filePath": "data/samples/surgery-consent.txt",
    "analysisMode": "hybrid"
  }'
```

#### 批量分析

```bash
curl -X POST http://localhost:3000/api/analyze/batch \
  -H "Content-Type: application/json" \
  -d '{
    "filePaths": [
      "data/samples/surgery-consent.txt",
      "data/samples/anesthesia-consent.txt"
    ],
    "analysisMode": "rule_only"
  }'
```

#### 获取模板列表

```bash
curl http://localhost:3000/api/templates
```

#### 健康检查

```bash
curl http://localhost:3000/api/health
```

## API 文档 (OpenAPI)

### 端点概述

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/api/analyze` | 分析单份知情同意书 |
| `POST` | `/api/analyze/batch` | 批量分析知情同意书 |
| `GET` | `/api/templates` | 获取内置模板列表 |
| `GET` | `/api/health` | 健康检查 |

### POST /api/analyze

**分析单份知情同意书**

#### 请求体

```json
{
  "text": "知情同意书文本内容（可选）",
  "filePath": "/path/to/file.txt（可选）",
  "documentType": "surgery | anesthesia | procedure | other",
  "analysisMode": "rule_only | llm_only | hybrid",
  "riskThreshold": 0,
  "reportOptions": {
    "includeRadarChart": true,
    "includeHighlights": true,
    "includeSuggestions": true
  }
}
```

**注意**: 必须提供 `text` 或 `filePath` 其一。

#### 响应

```json
{
  "requestId": "req_1234567890_abc123",
  "result": {
    "id": "analysis_1234567890_xyz",
    "consentForm": { ... },
    "analyzedAt": "2024-01-15T10:30:00.000Z",
    "analysisDurationMs": 1234,
    "analysisMode": "hybrid",
    "riskScores": {
      "dimensions": [
        { "name": "模糊度", "score": 25, "level": "low" },
        { "name": "不平等性", "score": 45, "level": "medium" },
        { "name": "完整性", "score": 30, "level": "low" },
        { "name": "法律合规性", "score": 60, "level": "high" },
        { "name": "格式规范性", "score": 15, "level": "low" },
        { "name": "语义风险", "score": 40, "level": "medium" }
      ],
      "overall": 35.8,
      "level": "medium",
      "radar": { ... }
    },
    "risks": [
      {
        "id": "risk_001",
        "category": "法律合规性",
        "level": "high",
        "quote": "医院有权自行决定...",
        "location": { "start": 120, "end": 145 },
        "description": "单方面条款，损害患者权益",
        "suggestion": "建议修改为双方协商决定..."
      }
    ],
    "highlights": [ ... ],
    "suggestions": [
      {
        "type": "critical_fix",
        "content": "该知情同意书存在高法律风险，建议立即修改",
        "priority": 1,
        "relatedRiskIds": ["risk_001"]
      }
    ],
    "metadata": {
      "ruleEngineVersion": "1.0.0",
      "llmModel": "claude-sonnet-4-20250514",
      "llmCalls": 1,
      "rulesApplied": 45,
      "source": "api"
    }
  }
}
```

### POST /api/analyze/batch

**批量分析知情同意书**

#### 请求体

```json
{
  "filePaths": ["/path/to/file1.txt", "/path/to/file2.txt"],
  "analysisMode": "rule_only | llm_only | hybrid",
  "reportOptions": { ... }
}
```

#### 响应

```json
{
  "requestId": "req_1234567890_def456",
  "batchResult": {
    "batchId": "batch_1234567890_ghi789",
    "results": [ ... ],
    "startedAt": "2024-01-15T10:30:00.000Z",
    "completedAt": "2024-01-15T10:30:15.000Z",
    "totalDurationMs": 15000,
    "successRate": 100,
    "failures": []
  }
}
```

### GET /api/templates

**获取内置模板列表**

#### 响应

```json
{
  "templates": [
    {
      "id": "surgery-consent",
      "name": "手术知情同意书",
      "description": "标准手术知情同意书模板",
      "documentType": "surgery",
      "path": "data/samples/surgery-consent.txt"
    }
  ],
  "total": 5
}
```

### GET /api/health

**健康检查**

#### 响应

```json
{
  "status": "healthy",
  "version": "1.0.0",
  "llmService": "available",
  "dependencies": {
    "anthropic": { "status": "up", "latencyMs": 150 }
  }
}
```

## 风险维度

| 维度 | 说明 | 检测内容 |
|------|------|---------|
| 模糊度 | 检测模糊表述 | '可能'、'必要时'、'视情况'、'酌情'等 |
| 不平等性 | 检测单方面条款 | '医院有权'、'患者必须'、'概不负责'等 |
| 完整性 | 检测缺失的必要段落 | 风险告知、替代方案、签名栏等 |
| 法律合规性 | 检测违法条款 | '自行承担'、'概不负责'等免责条款 |
| 格式规范性 | 检测格式完整性 | 签名栏、日期栏、标题等是否完整 |
| 语义风险 | LLM 深度语义分析 | 隐藏风险、条款公平性、逻辑矛盾 |

## 风险等级

| 等级 | 分数范围 | 说明 |
|------|---------|------|
| 低风险 | 0-25 | 符合规范，无需修改 |
| 中风险 | 26-50 | 建议检查部分条款 |
| 高风险 | 51-75 | 需要重点关注，建议修改 |
| 极高风险 | 76-100 | 存在严重法律风险，强烈建议修改 |

## 项目结构

```
consent-form-risk-sonar/
├── src/
│   ├── cli/                # 命令行工具
│   │   ├── index.ts        # CLI 入口
│   │   └── commands/       # 子命令
│   │       ├── analyze.ts  # 分析命令
│   │       ├── serve.ts    # 服务命令
│   │       ├── templates.ts # 模板命令
│   │       └── version.ts  # 版本命令
│   ├── api/                # Express API 服务
│   │   ├── server.ts       # 服务器入口
│   │   ├── routes/         # 路由
│   │   │   ├── consent.routes.ts
│   │   │   └── health.routes.ts
│   │   └── middleware/      # 中间件
│   │       ├── error-handler.ts
│   │       └── validate-request.ts
│   ├── core/               # 核心分析引擎
│   │   ├── parser.ts       # 知情同意书解析器
│   │   ├── rule-engine.ts  # 规则引擎
│   │   ├── scoring.ts      # 风险评分算法
│   │   ├── llm-analyzer.ts # LLM 分析模块
│   │   ├── similarity.ts   # 文本相似度
│   │   └── highlighter.ts  # 风险高亮定位
│   ├── types/              # TypeScript 类型定义
│   │   ├── consent-form.ts
│   │   ├── risk-indicator.ts
│   │   ├── analysis-result.ts
│   │   ├── api.ts
│   │   └── cli.ts
│   ├── utils/              # 工具函数
│   │   ├── radar-chart.ts  # 雷达图生成
│   │   ├── html-report.ts  # HTML 报告生成
│   │   ├── config.ts       # 配置管理
│   │   ├── logger.ts       # 日志工具
│   │   └── debug.ts        # 调试工具
│   └── prompts/            # LLM 提示词模板
│       └── consent-risk-prompt.ts
├── data/
│   └── samples/            # 示例知情同意书
│       ├── surgery-consent.txt
│       ├── anesthesia-consent.txt
│       ├── procedure-consent.txt
│       ├── low-risk-consent.txt
│       ├── high-risk-consent.txt
│       └── mixed-language.txt
├── tests/                  # 测试文件
│   └── integration/
│       └── full-analysis.test.ts
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

## 示例报告

### Markdown 报告示例

```markdown
# 知情同意书风险分析报告

## 基本信息

- **文件**: surgery-consent.txt
- **分析时间**: 2024-01-15 10:30:00
- **分析模式**: 混合（规则 + LLM）
- **分析耗时**: 1234ms

## 风险评分

### 综合评分

**风险等级: 中等 (35.8 / 100)**

### 雷达图数据

| 维度 | 评分 | 等级 |
|------|------|------|
| 模糊度 | 25 | 低 |
| 不平等性 | 45 | 中 |
| 完整性 | 30 | 低 |
| 法律合规性 | 60 | 高 |
| 格式规范性 | 15 | 低 |
| 语义风险 | 40 | 中 |

## 风险详情

### 高风险 (1 项)

1. **[法律合规性]** 位置: 第 3 段
   - 原文: "医院有权自行决定..."
   - 描述: 单方面条款，损害患者权益
   - 建议: 建议修改为双方协商决定

### 中风险 (2 项)

...

## 修改建议

1. **[紧急]** 该知情同意书存在高法律风险，建议立即修改
2. **[建议]** 补充替代方案描述
3. **[建议]** 完善签名区域格式
```

### HTML 报告预览

HTML 报告包含：
- 可交互的雷达图（ECharts）
- 风险高亮显示
- 一键打印功能
- 响应式布局

## 常见问题 FAQ

### Q: 提示 "ANTHROPIC_API_KEY is not set"，怎么办？

A: 请确保已正确配置 `.env` 文件：

```bash
cp .env.example .env
# 编辑 .env，填入您的 API 密钥
```

如果您不想使用 LLM 分析，可以使用 `--no-llm` 参数跳过：

```bash
npm run dev -- analyze -i data/samples/surgery-consent.txt --no-llm
```

### Q: 如何提高分析准确性？

A: 建议：
1. 使用混合模式（`--mode hybrid`）进行完整分析
2. 确保知情同意书文本完整，包含所有必要段落
3. 对于重要文档，建议手动复核 AI 建议

### Q: 支持哪些文件格式？

A: 当前版本支持：
- 纯文本文件（`.txt`）
- 直接传入文本内容

未来版本计划支持 PDF、Word 文档。

### Q: 批量分析有数量限制吗？

A: 默认最大并发数为 5，可通过环境变量 `MAX_CONCURRENT` 调整。建议单次批量分析不超过 50 个文件。

### Q: API 请求超时怎么办？

A: 默认超时时间为 60 秒。如需调整，可在 `.env` 中设置 `API_TIMEOUT_MS`。

### Q: 如何自定义风险规则？

A: 编辑 `src/core/rules/risk-phrases.ts` 文件，添加或修改风险关键词。

### Q: 分析结果可以导出哪些格式？

A: 支持：
- JSON（机器可读，适合后续处理）
- Markdown（人类可读，适合存档）
- HTML（可视化报告，适合打印分享）

### Q: LLM 分析需要付费吗？

A: 是的，LLM 分析需要 Anthropic API 密钥，会产生 API 调用费用。建议使用 `rule_only` 模式进行大规模批量分析。

## 开发

```bash
# 构建
npm run build

# 运行测试
npm test

# 代码检查
npm run lint

# 清理构建产物
npm run clean
```

### 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `ANTHROPIC_API_KEY` | Anthropic API 密钥 | - |
| `PORT` | API 服务端口 | `3000` |
| `LOG_LEVEL` | 日志级别 | `info` |
| `LOG_FILE` | 日志文件路径 | - |
| `CACHE_ENABLED` | 启用分析缓存 | `true` |
| `MAX_CONCURRENT` | 最大并发数 | `5` |
| `API_TIMEOUT_MS` | API 超时（毫秒） | `60000` |

## License

MIT

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
