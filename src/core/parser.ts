/**
 * 知情同意书解析器
 * 解析知情同意书文本，提取段落结构
 */

import {
  ConsentForm,
  ConsentSection,
  ConsentSectionType,
  SignatureBlock,
  SignatureInfo,
  DateInfo,
  ConsentDocumentType,
  ConsentMetadata,
} from '../types';

/**
 * 生成唯一ID
 */
function generateId(): string {
  return `section_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 检测文本语言（中文/英文混排）
 */
export function detectLanguage(text: string): 'zh' | 'en' | 'mixed' {
  // 统计中文字符和英文字符
  const chineseChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const englishChars = (text.match(/[a-zA-Z]/g) || []).length;

  if (chineseChars === 0 && englishChars === 0) {
    return 'zh'; // 默认中文
  }

  const totalChars = chineseChars + englishChars;
  const chineseRatio = chineseChars / totalChars;
  const englishRatio = englishChars / totalChars;

  // 中文占比 > 60% 视为中文，英文占比 > 60% 视为英文，否则混排
  // 设定60%的阈值，因为实际混排场景中完全50/50很罕见
  if (chineseRatio > 0.6) {
    return 'zh';
  } else if (englishRatio > 0.6) {
    return 'en';
  }
  return 'mixed';
}

/**
 * 识别段落类型
 */
function detectSectionType(line: string, previousType?: ConsentSectionType): ConsentSectionType {
  const trimmedLine = line.trim();
  const lowerLine = trimmedLine.toLowerCase();

  // 标题区检测
  if (previousType === undefined) {
    if (/^知情同意书?$/.test(trimmedLine) ||
        /^同意书$/.test(trimmedLine) ||
        /(医院|医疗|手术|麻醉|检查|治疗|操作|输血|临床试验)/.test(trimmedLine) ||
        /consent/i.test(lowerLine)) {
      return 'header';
    }
  }

  // 患者信息区
  if (/患者|姓名|性别|年龄|住院号|床号/i.test(trimmedLine)) {
    return 'patient_info';
  }

  // 诊断信息
  if (/诊断|入院诊断|出院诊断|临床诊断/i.test(trimmedLine)) {
    return 'diagnosis';
  }

  // 拟施治疗
  if (/拟施|手术|治疗方案|麻醉方案|操作|手术名称|拟行|定于/i.test(trimmedLine)) {
    return 'proposed_treatment';
  }

  // 风险告知
  if (/风险|并发症|后遗症|不良后果|可能发生|发生率|术中|术后|麻醉风险|全身反应|局部反应/i.test(trimmedLine)) {
    return 'risks_disclosure';
  }

  // 收益告知
  if (/收益|好处|预期效果|治疗目的|预期收益/i.test(trimmedLine)) {
    return 'benefits_disclosure';
  }

  // 替代方案
  if (/替代|其他方案|可选|保守治疗|手术治疗|非手术治疗|备选/i.test(trimmedLine)) {
    return 'alternatives';
  }

  // 确认声明
  if (/确认|声明|理解|同意|授权|自愿|已知|阅读|明白/i.test(trimmedLine) &&
      !/签名/.test(trimmedLine)) {
    return 'confirmation';
  }

  // 签名区
  if (/患者签名|患者签字|患者家属|监护人|医生签名|医师签名|主治医生|手术医生|麻醉医生/i.test(trimmedLine) ||
      /^签名$|^签字$/i.test(trimmedLine) ||
      /^患者[:：]?$|^医生[:：]?$/i.test(trimmedLine)) {
    return 'signature';
  }

  // 日期
  if (/日期|年.*月.*日|____年|____月/i.test(trimmedLine) ||
      /\d{4}[-年]\d{1,2}[-月]\d{1,2}/.test(trimmedLine)) {
    return 'date';
  }

  return 'other';
}

/**
 * 自动识别知情同意书段落
 */
export function detectSections(text: string): ConsentSection[] {
  const lines = text.split(/\r?\n/);
  const sections: ConsentSection[] = [];
  let currentSection: ConsentSection | null = null;
  let charOffset = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineLength = line.length + 1; // +1 for newline

    // 检测是否为新段落（空行分隔或段落标题）
    const isNewSection = detectNewSection(line, currentSection);

    if (isNewSection && currentSection) {
      // 保存当前段落
      currentSection.lineEnd = i;
      currentSection.charEnd = charOffset - 1;
      sections.push(currentSection);
    }

    if (isNewSection || !currentSection) {
      // 创建新段落
      const sectionType = detectSectionType(line, currentSection?.type);
      currentSection = {
        id: generateId(),
        title: line.trim() && line.trim().length < 50 ? line.trim() : undefined,
        content: line,
        type: sectionType,
        lineStart: i,
        lineEnd: i,
        charStart: charOffset,
        charEnd: charOffset + line.length,
        language: detectLanguage(line),
      };
    } else {
      // 追加到当前段落
      currentSection.content += '\n' + line;
      currentSection.content = currentSection.content.trimEnd();
    }

    charOffset += lineLength;
  }

  // 保存最后一个段落
  if (currentSection) {
    currentSection.lineEnd = lines.length - 1;
    currentSection.charEnd = text.length;
    sections.push(currentSection);
  }

  return sections;
}

/**
 * 检测是否为新段落
 */
function detectNewSection(line: string, currentSection: ConsentSection | null): boolean {
  const trimmed = line.trim();

  // 空行可能是段落分隔符
  if (trimmed === '') {
    return false;
  }

  // 无当前段落时需要新段落
  if (!currentSection) {
    return true;
  }

  // 标题行（短行且可能是标题）
  if (trimmed.length < 30 && /^[一二三四五六七八九十\d]+[.、:：)）]/.test(trimmed)) {
    return true;
  }

  // 签名标记行
  if (/^患者|^医生|^家属|^监护人|^日期|^签名|^签字/.test(trimmed)) {
    return true;
  }

  // 特定格式标记（如 "一、" "1." "（一）" 等编号格式）
  if (/^[（(]?[一二三四五六七八九十\d]+[）)】\s:：.、]/.test(trimmed)) {
    return true;
  }

  // 知情同意书标题
  if (/知情同意书?$/.test(trimmed) && currentSection.type !== 'header') {
    return true;
  }

  return false;
}

/**
 * 解析纯文本格式知情同意书
 */
export function parsePlainText(text: string): ConsentForm {
  const sections = detectSections(text);
  const signatures = extractSignatures(sections, text);
  const language = detectLanguage(text);

  // 识别文档类型
  const documentType = detectDocumentType(text);

  // 提取元数据
  const metadata = extractMetadata(sections, text);

  return {
    id: generateId(),
    title: extractTitle(sections, text),
    documentType,
    rawText: text,
    sections,
    signatures,
    language,
    metadata,
  };
}

/**
 * 解析结构化文本（如表格化知情同意）
 */
export function parseStructuredText(text: string): ConsentForm {
  // 结构化文本可能包含表格，尝试识别表格结构
  const lines = text.split(/\r?\n/);
  const sections: ConsentSection[] = [];
  let currentSection: ConsentSection | null = null;
  let charOffset = 0;
  let inTable = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineLength = line.length + 1;

    // 检测表格行（包含多个分隔符如 | 或 \t）
    const isTableRow = /^\|.*\|$/.test(line.trim()) || (line.includes('\t') && line.split('\t').length > 1);

    if (isTableRow) {
      inTable = true;
      if (currentSection) {
        currentSection.content += '\n' + line;
      } else {
        // 表格前的上下文作为标题
        currentSection = {
          id: generateId(),
          content: line,
          type: 'other',
          lineStart: i,
          lineEnd: i,
          charStart: charOffset,
          charEnd: charOffset + line.length,
          language: detectLanguage(line),
        };
      }
    } else {
      if (inTable && currentSection) {
        // 表格结束，保存表格段落
        currentSection.lineEnd = i - 1;
        currentSection.charEnd = charOffset - 1;
        sections.push(currentSection);
        currentSection = null;
        inTable = false;
      }

      const sectionType = detectSectionType(line, currentSection?.type);

      if (currentSection && currentSection.type === sectionType) {
        currentSection.content += '\n' + line;
      } else {
        if (currentSection) {
          currentSection.lineEnd = i - 1;
          currentSection.charEnd = charOffset - 1;
          sections.push(currentSection);
        }
        currentSection = {
          id: generateId(),
          title: line.trim() && line.trim().length < 50 ? line.trim() : undefined,
          content: line,
          type: sectionType,
          lineStart: i,
          lineEnd: i,
          charStart: charOffset,
          charEnd: charOffset + line.length,
          language: detectLanguage(line),
        };
      }
    }

    charOffset += lineLength;
  }

  // 保存最后一个段落
  if (currentSection) {
    currentSection.lineEnd = lines.length - 1;
    currentSection.charEnd = text.length;
    sections.push(currentSection);
  }

  const signatures = extractSignatures(sections, text);
  const language = detectLanguage(text);
  const documentType = detectDocumentType(text);
  const metadata = extractMetadata(sections, text);

  return {
    id: generateId(),
    title: extractTitle(sections, text),
    documentType,
    rawText: text,
    sections,
    signatures,
    language,
    metadata,
  };
}

/**
 * 提取签名区域
 */
export function extractSignatures(sections: ConsentSection[], text: string): SignatureBlock {
  const signatureSection = sections.find(s => s.type === 'signature');
  const dateSection = sections.find(s => s.type === 'date');

  const result: SignatureBlock = {
    patientSignature: { present: false },
    doctorSignature: { present: false },
    guardianSignature: { present: false },
    dateInfo: { present: false },
  };

  // 在全文中搜索签名模式
  const fullTextLower = text.toLowerCase();

  // 患者签名检测
  const patientPatterns = [
    /患者\s*[:：]\s*([^\n]{0,20})/,
    /患者签名\s*[:：]\s*([^\n]{0,20})/,
    /患者签字\s*[:：]\s*([^\n]{0,20})/,
    /^患者[:：]?\s*$/m,
  ];

  for (const pattern of patientPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.patientSignature = {
        text: match[1] || '',
        present: true,
        lineNumber: findLineNumber(text, match.index || 0),
      };
      break;
    }
  }

  // 医生签名检测
  const doctorPatterns = [
    /医生\s*[:：]\s*([^\n]{0,20})/,
    /医生签名\s*[:：]\s*([^\n]{0,20})/,
    /医师签名\s*[:：]\s*([^\n]{0,20})/,
    /主治医生\s*[:：]\s*([^\n]{0,20})/,
    /^医生[:：]?\s*$/m,
  ];

  for (const pattern of doctorPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.doctorSignature = {
        text: match[1] || '',
        present: true,
        lineNumber: findLineNumber(text, match.index || 0),
      };
      break;
    }
  }

  // 监护人签名检测
  const guardianPatterns = [
    /家属\s*[:：]\s*([^\n]{0,20})/,
    /监护人\s*[:：]\s*([^\n]{0,20})/,
    /监护人签名\s*[:：]\s*([^\n]{0,20})/,
    /患者家属\s*[:：]\s*([^\n]{0,20})/,
  ];

  for (const pattern of guardianPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.guardianSignature = {
        text: match[1] || '',
        present: true,
        lineNumber: findLineNumber(text, match.index || 0),
      };
      break;
    }
  }

  // 日期检测
  if (dateSection) {
    const dateMatch = dateSection.content.match(/\d{4}[-年]\d{1,2}[-月]\d{1,2}[日]?/);
    if (dateMatch) {
      result.dateInfo = {
        text: dateMatch[0],
        present: true,
        lineNumber: dateSection.lineStart,
      };
    }
  } else {
    const datePatterns = [
      /日期\s*[:：]\s*(\d{4}[-年]\d{1,2}[-月]\d{1,2}[日]?)/,
      /(\d{4}年\d{1,2}月\d{1,2}日)/,
    ];

    for (const pattern of datePatterns) {
      const match = text.match(pattern);
      if (match) {
        result.dateInfo = {
          text: match[1],
          present: true,
          lineNumber: findLineNumber(text, match.index || 0),
        };
        break;
      }
    }
  }

  return result;
}

/**
 * 查找字符位置对应的行号
 */
function findLineNumber(text: string, charIndex: number): number {
  const textBefore = text.substring(0, charIndex);
  return textBefore.split(/\r?\n/).length;
}

/**
 * 提取文档标题
 */
function extractTitle(sections: ConsentSection[], text: string): string {
  // 首先尝试从header段落获取
  const headerSection = sections.find(s => s.type === 'header');
  if (headerSection && headerSection.title) {
    return headerSection.title;
  }

  // 从第一行获取
  const firstLine = text.split(/\r?\n/)[0].trim();
  if (firstLine && firstLine.length < 100) {
    return firstLine;
  }

  // 从结构化文本的标题行获取
  for (const section of sections) {
    if (section.title && section.title.length < 100) {
      return section.title;
    }
  }

  return '未知标题';
}

/**
 * 识别文档类型
 */
function detectDocumentType(text: string): ConsentDocumentType {
  const lowerText = text.toLowerCase();

  if (/手术|外科|切开|切除|缝合|移植/i.test(text) && /知情/.test(text)) {
    return 'surgery';
  }
  if (/输血|血液|红细胞|血浆|血小板/i.test(text) && /知情/.test(text)) {
    return 'blood_transfusion';
  }
  if (/临床试验|研究|受试者|试验方案/i.test(text) && /知情/.test(text)) {
    return 'experimental';
  }
  if (/特殊检查|内镜|穿刺|活检|介入/i.test(text) && /知情/.test(text)) {
    return 'procedure';
  }
  if (/麻醉|全麻|局麻|硬膜外|腰麻|静脉|气管/i.test(text) && /知情/.test(text)) {
    return 'anesthesia';
  }

  return 'other';
}

/**
 * 提取元数据
 */
function extractMetadata(sections: ConsentSection[], text: string): ConsentMetadata {
  const metadata: ConsentMetadata = {
    source: 'manual',
  };

  // 提取医院名称
  const hospitalMatch = text.match(/(.+医院|.+医疗中心|.+诊所)/);
  if (hospitalMatch) {
    metadata.hospitalName = hospitalMatch[1].trim();
  }

  // 提取科室
  const deptMatch = text.match(/(内科|外科|儿科|妇产科|骨科|神经科|心内科|呼吸科|消化科|肿瘤科|麻醉科|重症医学科|急诊科|门诊|住院|手术室)/);
  if (deptMatch) {
    metadata.department = deptMatch[1];
  }

  // 提取患者姓名
  const patientNameMatch = text.match(/患者(?:姓名)?\s*[:：]\s*([^\s\n]{2,10})/);
  if (patientNameMatch) {
    metadata.patientName = patientNameMatch[1];
  }

  // 提取患者ID
  const patientIdMatch = text.match(/(住院号|门诊号|患者ID)[:：]\s*([A-Za-z0-9\-]+)/);
  if (patientIdMatch) {
    metadata.patientId = patientIdMatch[2];
  }

  // 提取床号
  const bedMatch = text.match(/床号\s*[:：]\s*([A-Za-z0-9\-]+)/);
  if (bedMatch) {
    metadata.bedNumber = bedMatch[1];
  }

  // 提取医生姓名
  const doctorMatch = text.match(/医生\s*[:：]\s*([^\s\n]{2,10})/);
  if (doctorMatch) {
    metadata.doctorName = doctorMatch[1];
  }

  return metadata;
}

/**
 * 解析入口函数 - 自动选择解析方式
 */
export function parseConsentForm(text: string): ConsentForm {
  // 检测是否为结构化文本（包含表格格式）
  const isStructured = /^\|.*\|$/m.test(text) || (text.includes('\t') && text.split('\n')[0].includes('\t'));

  if (isStructured) {
    return parseStructuredText(text);
  }
  return parsePlainText(text);
}
