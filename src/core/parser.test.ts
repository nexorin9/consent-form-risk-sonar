/**
 * 知情同意书解析器单元测试
 */

import {
  parseConsentForm,
  parsePlainText,
  parseStructuredText,
  detectSections,
  extractSignatures,
  detectLanguage,
} from './parser';

describe('Parser - detectLanguage', () => {
  test('should detect Chinese text', () => {
    const text = '这是中文知情同意书';
    expect(detectLanguage(text)).toBe('zh');
  });

  test('should detect English text', () => {
    const text = 'This is a consent form';
    expect(detectLanguage(text)).toBe('en');
  });

  test('should detect mixed language', () => {
    const text = '中文an';
    expect(detectLanguage(text)).toBe('mixed');
  });

  test('should default to Chinese for empty text', () => {
    expect(detectLanguage('')).toBe('zh');
  });
});

describe('Parser - detectSections', () => {
  test('should detect header section', () => {
    const text = '手术知情同意书\n患者姓名：张三\n风险告知：可能发生感染';
    const sections = detectSections(text);
    expect(sections.length).toBeGreaterThan(0);
    expect(sections[0].type).toBe('header');
  });

  test('should detect patient info section', () => {
    const text = '患者姓名：李四\n患者性别：男';
    const sections = detectSections(text);
    const patientInfoSection = sections.find(s => s.type === 'patient_info');
    expect(patientInfoSection).toBeDefined();
  });

  test('should detect risks disclosure section', () => {
    const text = '风险告知：可能发生以下并发症\n1. 感染\n2. 出血';
    const sections = detectSections(text);
    const risksSection = sections.find(s => s.type === 'risks_disclosure');
    expect(risksSection).toBeDefined();
  });

  test('should detect signature section', () => {
    const text = '患者签名：张三\n医生签名：李医生';
    const sections = detectSections(text);
    const signatureSection = sections.find(s => s.type === 'signature');
    expect(signatureSection).toBeDefined();
  });
});

describe('Parser - parsePlainText', () => {
  const sampleConsent = `
手术知情同意书

患者姓名：张三
性别：男
年龄：45岁
住院号：123456

诊断：胆囊结石

拟行手术：腹腔镜胆囊切除术

风险告知：
1. 术中可能发生出血
2. 术后可能发生感染
3. 可能发生胆漏

收益告知：
手术可以彻底治愈胆囊结石

替代方案：
1. 保守治疗
2. 观察等待

患者签名：张三
医生签名：李医生

日期：2024年1月15日
`;

  test('should parse plain text consent form', () => {
    const result = parsePlainText(sampleConsent);
    expect(result).toBeDefined();
    expect(result.sections).toBeDefined();
    expect(result.sections.length).toBeGreaterThan(0);
  });

  test('should detect correct document type', () => {
    const result = parsePlainText(sampleConsent);
    expect(result.documentType).toBe('surgery');
  });

  test('should extract signatures', () => {
    const result = parsePlainText(sampleConsent);
    expect(result.signatures.patientSignature?.present).toBe(true);
    expect(result.signatures.doctorSignature?.present).toBe(true);
  });

  test('should extract date info', () => {
    const result = parsePlainText(sampleConsent);
    expect(result.signatures.dateInfo?.present).toBe(true);
    expect(result.signatures.dateInfo?.text).toContain('2024');
  });

  test('should extract metadata', () => {
    const result = parsePlainText(sampleConsent);
    expect(result.metadata.patientName).toBe('张三');
  });
});

describe('Parser - parseStructuredText', () => {
  const structuredConsent = `
知情同意书
| 项目 | 内容 |
|------|------|
| 患者姓名 | 王五 |
| 手术名称 | 阑尾切除术 |
| 风险告知 | 可能发生感染、出血 |

患者签名：王五
医生签名：赵医生
日期：2024年1月20日
`;

  test('should parse structured text with table format', () => {
    const result = parseStructuredText(structuredConsent);
    expect(result).toBeDefined();
    expect(result.sections).toBeDefined();
  });

  test('should detect document type from structured text', () => {
    const result = parseStructuredText(structuredConsent);
    expect(result.documentType).toBe('surgery');
  });
});

describe('Parser - extractSignatures', () => {
  test('should extract patient signature', () => {
    const text = '患者签名：张三';
    const sections = detectSections(text);
    const signatures = extractSignatures(sections, text);
    expect(signatures.patientSignature?.present).toBe(true);
    expect(signatures.patientSignature?.text).toBe('张三');
  });

  test('should extract doctor signature', () => {
    const text = '医生签名：李医生';
    const sections = detectSections(text);
    const signatures = extractSignatures(sections, text);
    expect(signatures.doctorSignature?.present).toBe(true);
  });

  test('should extract guardian signature', () => {
    const text = '监护人签名：王监护';
    const sections = detectSections(text);
    const signatures = extractSignatures(sections, text);
    expect(signatures.guardianSignature?.present).toBe(true);
  });

  test('should handle missing signatures gracefully', () => {
    const text = '这是一段没有签名的文本';
    const sections = detectSections(text);
    const signatures = extractSignatures(sections, text);
    expect(signatures.patientSignature?.present).toBe(false);
    expect(signatures.doctorSignature?.present).toBe(false);
  });
});

describe('Parser - parseConsentForm', () => {
  test('should auto-detect and use plain text parser', () => {
    const text = '手术知情同意书\n患者签名：张三';
    const result = parseConsentForm(text);
    expect(result).toBeDefined();
    expect(result.documentType).toBe('surgery');
  });

  test('should auto-detect and use structured text parser for table format', () => {
    const text = '| 项目 | 内容 |\n|------|------|\n| 患者 | 张三 |';
    const result = parseConsentForm(text);
    expect(result).toBeDefined();
  });
});

describe('Parser - anesthesia consent', () => {
  const anesthesiaConsent = `
麻醉知情同意书

患者姓名：刘六
拟行麻醉：全身麻醉

麻醉风险：
1. 呼吸抑制
2. 心律失常
3. 过敏反应

患者签名：刘六
医生签名：马医生
日期：2024年2月1日
`;

  test('should detect anesthesia document type', () => {
    const result = parseConsentForm(anesthesiaConsent);
    expect(result.documentType).toBe('anesthesia');
  });
});

describe('Parser - procedure consent', () => {
  const procedureConsent = `
特殊检查知情同意书

患者姓名：赵七
检查项目：胃镜检查

检查风险：
1. 出血
2. 穿孔
3. 麻醉意外

患者签名：赵七
医生签名：孙医生
日期：2024年2月5日
`;

  test('should detect procedure document type', () => {
    const result = parseConsentForm(procedureConsent);
    expect(result.documentType).toBe('procedure');
  });
});
