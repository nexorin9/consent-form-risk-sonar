/**
 * templates 命令
 * 列出可用的知情同意书模板
 */

import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import { CLI_COLORS } from '../../types/cli';
import type { ConsentDocumentType } from '../../types/consent-form';

interface TemplatesOptions {
  format: 'table' | 'json' | 'markdown';
  type?: ConsentDocumentType;
  showPath: boolean;
}

interface TemplateInfo {
  id: string;
  name: string;
  description: string;
  documentType: ConsentDocumentType;
  path: string;
}

/**
 * 创建 templates 命令
 */
export function createTemplatesCommand(): Command {
  const cmd = new Command('templates');
  cmd
    .description('列出可用的知情同意书模板')
    .option('-f, --format <type>', '输出格式: table, json, markdown', 'table')
    .option('-t, --type <type>', '按文档类型筛选: surgery, anesthesia, procedure, blood_transfusion, experimental, other')
    .option('-p, --show-path', '显示模板文件路径', false)
    .action(async (options: TemplatesOptions) => {
      await listTemplates(options);
    });

  return cmd;
}

/**
 * 获取内置模板列表
 */
function getDefaultTemplates(): TemplateInfo[] {
  return [
    {
      id: 'surgery-consent',
      name: '手术知情同意书',
      description: '标准手术知情同意书模板',
      documentType: 'surgery',
      path: 'data/samples/surgery-consent.txt',
    },
    {
      id: 'anesthesia-consent',
      name: '麻醉知情同意书',
      description: '标准麻醉知情同意书模板',
      documentType: 'anesthesia',
      path: 'data/samples/anesthesia-consent.txt',
    },
    {
      id: 'procedure-consent',
      name: '特殊检查/操作知情同意书',
      description: '特殊检查或操作知情同意书模板',
      documentType: 'procedure',
      path: 'data/samples/procedure-consent.txt',
    },
    {
      id: 'low-risk-consent',
      name: '低风险知情同意书',
      description: '低风险知情同意书示例',
      documentType: 'other',
      path: 'data/samples/low-risk-consent.txt',
    },
    {
      id: 'high-risk-consent',
      name: '高风险知情同意书',
      description: '含问题条款的高风险知情同意书示例',
      documentType: 'other',
      path: 'data/samples/high-risk-consent.txt',
    },
    {
      id: 'mixed-language',
      name: '中英混排知情同意书',
      description: '中英混排知情同意书示例',
      documentType: 'other',
      path: 'data/samples/mixed-language.txt',
    },
  ];
}

/**
 * 扫描模板目录获取实际模板
 */
function scanTemplatesDir(): TemplateInfo[] {
  const templatesDir = path.join(process.cwd(), 'data', 'samples');
  const templates: TemplateInfo[] = [];

  if (!fs.existsSync(templatesDir)) {
    return getDefaultTemplates();
  }

  const files = fs.readdirSync(templatesDir).filter(f => f.endsWith('.txt'));

  for (const fileName of files) {
    const filePath = path.join(templatesDir, fileName);
    const content = fs.readFileSync(filePath, 'utf-8');

    // 尝试从内容中提取标题
    const firstLine = content.split('\n')[0].trim();
    const title = firstLine.length < 50 ? firstLine : fileName.replace('.txt', '');

    // 尝试识别文档类型
    let documentType: ConsentDocumentType = 'other';
    if (/手术|外科/i.test(content)) documentType = 'surgery';
    else if (/麻醉|全麻|局麻/i.test(content)) documentType = 'anesthesia';
    else if (/检查|内镜|穿刺/i.test(content)) documentType = 'procedure';
    else if (/输血|血液/i.test(content)) documentType = 'blood_transfusion';
    else if (/临床试验|研究/i.test(content)) documentType = 'experimental';

    templates.push({
      id: fileName.replace('.txt', ''),
      name: title,
      description: `知情同意书模板: ${fileName}`,
      documentType,
      path: `data/samples/${fileName}`,
    });
  }

  return templates.length > 0 ? templates : getDefaultTemplates();
}

/**
 * 列出模板
 */
async function listTemplates(options: TemplatesOptions): Promise<void> {
  let templates = scanTemplatesDir();

  // 按类型筛选
  if (options.type) {
    templates = templates.filter(t => t.documentType === options.type);
  }

  if (templates.length === 0) {
    console.log(`${CLI_COLORS.yellow}没有找到匹配的模板${CLI_COLORS.reset}`);
    return;
  }

  switch (options.format) {
    case 'json':
      console.log(JSON.stringify(templates, null, 2));
      break;

    case 'markdown':
      console.log('# 可用知情同意书模板\n');
      console.log(`| 名称 | 类型 | 描述${options.showPath ? ' | 路径' : ''} |`);
      console.log(`|------|------|------${options.showPath ? '|------|' : '|'}`);
      for (const t of templates) {
        console.log(`| ${t.name} | ${t.documentType} | ${t.description}${options.showPath ? ` | \`${t.path}\`` : ''} |`);
      }
      break;

    case 'table':
    default:
      console.log(`
${CLI_COLORS.cyan}╔═══════════════════════════════════════════════════════════════════╗
║                    可用知情同意书模板                            ║
╚═══════════════════════════════════════════════════════════════════╝${CLI_COLORS.reset}
`);
      console.log(
        `${CLI_COLORS.bright}名称${CLI_COLORS.reset}                      ${CLI_COLORS.dim}类型${CLI_COLORS.reset}    ${CLI_COLORS.dim}描述${CLI_COLORS.reset}`
      );
      console.log(CLI_COLORS.dim + '─'.repeat(76) + CLI_COLORS.reset);

      for (const t of templates) {
        const name = t.name.padEnd(24);
        const type = t.documentType.padEnd(8);
        console.log(
          `${CLI_COLORS.green}${name}${CLI_COLORS.reset} ${CLI_COLORS.yellow}${type}${CLI_COLORS.reset} ${t.description}`
        );
        if (options.showPath) {
          console.log(`    ${CLI_COLORS.dim}路径: ${t.path}${CLI_COLORS.reset}`);
        }
      }

      console.log(CLI_COLORS.dim + '\n使用 "consent-form-risk-sonar analyze <path>" 分析模板' + CLI_COLORS.reset);
      break;
  }
}
