# Consent Form Risk Sonar

Informed Consent Legal Risk Sonar - Uses NLP + LLM to analyze informed consent form text, outputs a legal risk radar chart, locates high-risk paragraphs, and provides modification suggestions. Helps hospital legal departments and medical affairs offices reduce informed consent legal risks.

## Features

- **Smart Parsing**: Automatically identifies informed consent form structure (titles, body, signature area)
- **Rule Engine**: Risk keyword detection based on regulations
- **LLM Deep Analysis**: Semantic risk assessment using large language models
- **Risk Radar Chart**: Multi-dimensional visualization of risk scores
- **Modification Suggestions**: Provides specific modification suggestions for each risk point
- **Template Deviation Detection**: Detects deviation from standard consent form templates
- **Multiple Output Formats**: Supports JSON, Markdown, HTML reports

## Tech Stack

- Node.js / TypeScript
- Express (API Service)
- Natural (NLP Text Analysis)
- ECharts (Visualization)
- Anthropic Claude API (LLM Analysis)

## Installation

```bash
npm install
```

## Configuration

Copy `.env.example` to `.env` and configure the API key:

```bash
cp .env.example .env
```

Edit the `.env` file:

```
ANTHROPIC_API_KEY=your_api_key_here
```

### Configuration Reference

| Environment Variable | Description | Default Value |
|---------------------|-------------|---------------|
| `ANTHROPIC_API_KEY` | Anthropic API Key | - |
| `PORT` | API Server Port | `3000` |
| `LOG_LEVEL` | Log Level | `info` |
| `CACHE_ENABLED` | Enable Analysis Result Cache | `true` |
| `MAX_CONCURRENT` | Max Concurrent Analyses | `5` |

### Analysis Modes

| Mode | Description |
|------|-------------|
| `rule_only` | Rule engine analysis only (no API key required) |
| `llm_only` | LLM analysis only |
| `hybrid` | Hybrid mode, rule + LLM (default) |

## Usage

### CLI Usage

```bash
# Analyze an informed consent form
npm run dev -- analyze -i data/samples/surgery-consent.txt -o report.md

# Rule engine only (no LLM calls)
npm run dev -- analyze -i data/samples/surgery-consent.txt --no-llm

# Output JSON format
npm run dev -- analyze -i data/samples/surgery-consent.txt -f json -o report.json

# Output HTML report
npm run dev -- analyze -i data/samples/surgery-consent.txt -f html -o report.html

# Batch analyze a directory
npm run dev -- analyze -i data/samples/ -o results/

# Set risk threshold (only show risks above this score)
npm run dev -- analyze -i data/samples/surgery-consent.txt --threshold 50

# Start API server
npm run dev -- serve

# Get built-in template list
npm run dev -- templates

# View version
npm run dev -- version
```

### CLI Arguments Reference

| Argument | Short | Description |
|----------|-------|-------------|
| `--input`, `-i` | Input file or directory path | Required |
| `--output`, `-o` | Output report path | Default: console output |
| `--format`, `-f` | Output format: `json`/`markdown`/`html` | Default: `markdown` |
| `--no-llm` | Skip LLM analysis, use rule engine only | - |
| `--threshold` | Risk threshold (0-100) | Default: `0` |
| `--mode` | Analysis mode: `rule_only`/`llm_only`/`hybrid` | Default: `hybrid` |

### API Usage

#### Start Server

```bash
npm run serve
# Or development mode
npm run dev -- serve
```

Server will start at http://localhost:3000.

#### Analyze an Informed Consent Form

```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Informed consent form content..."
  }'
```

Or use a file path:

```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "filePath": "data/samples/surgery-consent.txt",
    "analysisMode": "hybrid"
  }'
```

#### Batch Analysis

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

#### Get Template List

```bash
curl http://localhost:3000/api/templates
```

#### Health Check

```bash
curl http://localhost:3000/api/health
```

## API Documentation (OpenAPI)

### Endpoint Overview

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/analyze` | Analyze a single informed consent form |
| `POST` | `/api/analyze/batch` | Batch analyze informed consent forms |
| `GET` | `/api/templates` | Get built-in template list |
| `GET` | `/api/health` | Health check |

### POST /api/analyze

**Analyze a single informed consent form**

#### Request Body

```json
{
  "text": "Informed consent form text content (optional)",
  "filePath": "/path/to/file.txt (optional)",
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

**Note**: Either `text` or `filePath` must be provided.

#### Response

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
        { "name": "Ambiguity", "score": 25, "level": "low" },
        { "name": "Inequality", "score": 45, "level": "medium" },
        { "name": "Completeness", "score": 30, "level": "low" },
        { "name": "Legal Compliance", "score": 60, "level": "high" },
        { "name": "Format Compliance", "score": 15, "level": "low" },
        { "name": "Semantic Risk", "score": 40, "level": "medium" }
      ],
      "overall": 35.8,
      "level": "medium",
      "radar": { ... }
    },
    "risks": [
      {
        "id": "risk_001",
        "category": "Legal Compliance",
        "level": "high",
        "quote": "The hospital reserves the right to decide...",
        "location": { "start": 120, "end": 145 },
        "description": "Unilateral clause that harms patient rights",
        "suggestion": "Suggest modifying to a mutually agreed decision..."
      }
    ],
    "highlights": [ ... ],
    "suggestions": [
      {
        "type": "critical_fix",
        "content": "This informed consent form has high legal risk and should be modified immediately",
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

**Batch analyze informed consent forms**

#### Request Body

```json
{
  "filePaths": ["/path/to/file1.txt", "/path/to/file2.txt"],
  "analysisMode": "rule_only | llm_only | hybrid",
  "reportOptions": { ... }
}
```

#### Response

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

**Get built-in template list**

#### Response

```json
{
  "templates": [
    {
      "id": "surgery-consent",
      "name": "Surgery Informed Consent",
      "description": "Standard surgery informed consent template",
      "documentType": "surgery",
      "path": "data/samples/surgery-consent.txt"
    }
  ],
  "total": 5
}
```

### GET /api/health

**Health check**

#### Response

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

## Risk Dimensions

| Dimension | Description | Detection Content |
|-----------|-------------|-------------------|
| Ambiguity | Detects vague expressions | 'maybe', 'if necessary', 'as appropriate', 'at discretion', etc. |
| Inequality | Detects unilateral clauses | 'hospital reserves the right', 'patient must', 'no liability', etc. |
| Completeness | Detects missing required sections | Risk disclosure, alternative options, signature area, etc. |
| Legal Compliance | Detects illegal clauses | 'self-responsibility', 'no liability', etc. exemption clauses |
| Format Compliance | Detects format completeness | Whether signature area, date field, title, etc. are complete |
| Semantic Risk | LLM deep semantic analysis | Hidden risks, clause fairness, logical contradictions |

## Risk Levels

| Level | Score Range | Description |
|-------|-------------|-------------|
| Low Risk | 0-25 | Compliant, no modification needed |
| Medium Risk | 26-50 | Recommended to review certain clauses |
| High Risk | 51-75 | Requires attention, modification recommended |
| Very High Risk | 76-100 | Has serious legal risks, strongly recommended to modify |

## Project Structure

```
consent-form-risk-sonar/
├── src/
│   ├── cli/                # Command line tool
│   │   ├── index.ts        # CLI entry
│   │   └── commands/       # Subcommands
│   │       ├── analyze.ts  # Analyze command
│   │       ├── serve.ts    # Serve command
│   │       ├── templates.ts # Templates command
│   │       └── version.ts  # Version command
│   ├── api/                # Express API service
│   │   ├── server.ts       # Server entry
│   │   ├── routes/         # Routes
│   │   │   ├── consent.routes.ts
│   │   │   └── health.routes.ts
│   │   └── middleware/      # Middleware
│   │       ├── error-handler.ts
│   │       └── validate-request.ts
│   ├── core/               # Core analysis engine
│   │   ├── parser.ts       # Informed consent parser
│   │   ├── rule-engine.ts  # Rule engine
│   │   ├── scoring.ts      # Risk scoring algorithm
│   │   ├── llm-analyzer.ts # LLM analysis module
│   │   ├── similarity.ts   # Text similarity
│   │   └── highlighter.ts  # Risk highlight locator
│   ├── types/              # TypeScript type definitions
│   │   ├── consent-form.ts
│   │   ├── risk-indicator.ts
│   │   ├── analysis-result.ts
│   │   ├── api.ts
│   │   └── cli.ts
│   ├── utils/              # Utility functions
│   │   ├── radar-chart.ts  # Radar chart generation
│   │   ├── html-report.ts  # HTML report generation
│   │   ├── config.ts       # Configuration management
│   │   ├── logger.ts       # Logging utility
│   │   └── debug.ts        # Debug utility
│   └── prompts/            # LLM prompt templates
│       └── consent-risk-prompt.ts
├── data/
│   └── samples/            # Sample informed consent forms
│       ├── surgery-consent.txt
│       ├── anesthesia-consent.txt
│       ├── procedure-consent.txt
│       ├── low-risk-consent.txt
│       ├── high-risk-consent.txt
│       └── mixed-language.txt
├── tests/                  # Test files
│   └── integration/
│       └── full-analysis.test.ts
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

## Sample Reports

### Markdown Report Sample

```markdown
# Informed Consent Form Risk Analysis Report

## Basic Information

- **File**: surgery-consent.txt
- **Analysis Time**: 2024-01-15 10:30:00
- **Analysis Mode**: Hybrid (Rule + LLM)
- **Analysis Duration**: 1234ms

## Risk Scores

### Overall Score

**Risk Level: Medium (35.8 / 100)**

### Radar Chart Data

| Dimension | Score | Level |
|-----------|-------|-------|
| Ambiguity | 25 | Low |
| Inequality | 45 | Medium |
| Completeness | 30 | Low |
| Legal Compliance | 60 | High |
| Format Compliance | 15 | Low |
| Semantic Risk | 40 | Medium |

## Risk Details

### High Risk (1 Item)

1. **[Legal Compliance]** Location: Paragraph 3
   - Original Text: "The hospital reserves the right to decide..."
   - Description: Unilateral clause that harms patient rights
   - Suggestion: Suggest modifying to a mutually agreed decision

### Medium Risk (2 Items)

...

## Modification Suggestions

1. **[Urgent]** This informed consent form has high legal risk and should be modified immediately
2. **[Recommended]** Add description of alternative options
3. **[Recommended]** Improve signature area format
```

### HTML Report Preview

HTML report includes:
- Interactive radar chart (ECharts)
- Risk highlighting
- One-click print function
- Responsive layout

## FAQ

### Q: Getting "ANTHROPIC_API_KEY is not set" error, what to do?

A: Make sure you have properly configured the `.env` file:

```bash
cp .env.example .env
# Edit .env and fill in your API key
```

If you don't want to use LLM analysis, you can skip it with the `--no-llm` parameter:

```bash
npm run dev -- analyze -i data/samples/surgery-consent.txt --no-llm
```

### Q: How to improve analysis accuracy?

A: Recommendations:
1. Use hybrid mode (`--mode hybrid`) for complete analysis
2. Ensure the informed consent form text is complete with all necessary sections
3. For important documents, manually review AI suggestions

### Q: What file formats are supported?

A: Current version supports:
- Plain text files (`.txt`)
- Direct text content input

Future versions plan to support PDF, Word documents.

### Q: Is there a limit on batch analysis quantity?

A: Default max concurrent number is 5, adjustable via the `MAX_CONCURRENT` environment variable. Recommended single batch analysis should not exceed 50 files.

### Q: API request timeout怎么办?

A: Default timeout is 60 seconds. To adjust, set `API_TIMEOUT_MS` in `.env`.

### Q: How to customize risk rules?

A: Edit the `src/core/rules/risk-phrases.ts` file to add or modify risk keywords.

### Q: What formats can analysis results be exported to?

A: Supports:
- JSON (machine-readable, suitable for further processing)
- Markdown (human-readable, suitable for archiving)
- HTML (visual report, suitable for printing and sharing)

### Q: Does LLM analysis require payment?

A: Yes, LLM analysis requires an Anthropic API key and will incur API call costs. Using `rule_only` mode is recommended for large-scale batch analysis.

## Development

```bash
# Build
npm run build

# Run tests
npm test

# Lint
npm run lint

# Clean build artifacts
npm run clean
```

### Environment Variables

| Variable | Description | Default Value |
|----------|-------------|---------------|
| `ANTHROPIC_API_KEY` | Anthropic API Key | - |
| `PORT` | API Server Port | `3000` |
| `LOG_LEVEL` | Log Level | `info` |
| `LOG_FILE` | Log File Path | - |
| `CACHE_ENABLED` | Enable Analysis Cache | `true` |
| `MAX_CONCURRENT` | Max Concurrent Number | `5` |
| `API_TIMEOUT_MS` | API Timeout (milliseconds) | `60000` |

## License

MIT

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
