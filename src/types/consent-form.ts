/**
 * 知情同意书相关类型定义
 */

/** 知情同意书文档类型 */
export type ConsentDocumentType =
  | 'surgery'           // 手术知情同意书
  | 'anesthesia'        // 麻醉知情同意书
  | 'procedure'         // 特殊检查/操作知情同意书
  | 'blood_transfusion'  // 输血知情同意书
  | 'experimental'       // 临床试验知情同意书
  | 'other';            // 其他类型

/** 签名区域信息 */
export interface SignatureBlock {
  /** 患者签名 */
  patientSignature?: SignatureInfo;
  /** 医生签名 */
  doctorSignature?: SignatureInfo;
  /** 监护人签名（如适用） */
  guardianSignature?: SignatureInfo;
  /** 日期信息 */
  dateInfo?: DateInfo;
}

/** 签名详细信息 */
export interface SignatureInfo {
  /** 签名文本内容 */
  text?: string;
  /** 签名位置（行号） */
  lineNumber?: number;
  /** 字符起始位置 */
  startChar?: number;
  /** 字符结束位置 */
  endChar?: number;
  /** 是否存在 */
  present: boolean;
}

/** 日期信息 */
export interface DateInfo {
  /** 日期文本 */
  text?: string;
  /** 日期位置 */
  lineNumber?: number;
  /** 是否存在 */
  present: boolean;
}

/** 知情同意书段落 */
export interface ConsentSection {
  /** 段落ID */
  id: string;
  /** 段落标题 */
  title?: string;
  /** 段落内容 */
  content: string;
  /** 段落类型 */
  type: ConsentSectionType;
  /** 行号范围 */
  lineStart: number;
  lineEnd: number;
  /** 字符位置 */
  charStart: number;
  charEnd: number;
  /** 子段落 */
  subsections?: ConsentSection[];
  /** 段落语言 */
  language: 'zh' | 'en' | 'mixed';
}

/** 段落类型 */
export type ConsentSectionType =
  | 'header'           // 标题区
  | 'patient_info'     // 患者信息
  | 'diagnosis'        // 诊断信息
  | 'proposed_treatment' // 拟施治疗
  | 'risks_disclosure' // 风险告知
  | 'benefits_disclosure' // 收益告知
  | 'alternatives'     // 替代方案
  | 'confirmation'     // 确认声明
  | 'signature'        // 签名区
  | 'date'             // 日期
  | 'other';           // 其他

/** 知情同意书完整结构 */
export interface ConsentForm {
  /** 文档ID */
  id: string;
  /** 文档标题 */
  title: string;
  /** 文档类型 */
  documentType: ConsentDocumentType;
  /** 原始文本 */
  rawText: string;
  /** 解析后的段落 */
  sections: ConsentSection[];
  /** 签名区域 */
  signatures: SignatureBlock;
  /** 语言检测结果 */
  language: 'zh' | 'en' | 'mixed';
  /** 元数据 */
  metadata: ConsentMetadata;
}

/** 知情同意书元数据 */
export interface ConsentMetadata {
  /** 医疗机构名称 */
  hospitalName?: string;
  /** 科室 */
  department?: string;
  /** 患者姓名 */
  patientName?: string;
  /** 患者ID */
  patientId?: string;
  /** 医生姓名 */
  doctorName?: string;
  /** 床号/住院号 */
  bedNumber?: string;
  /** 入院日期 */
  admissionDate?: string;
  /** 文件创建日期 */
  createdAt?: string;
  /** 文件来源 */
  source?: 'manual' | 'ocr' | 'template';
}

/** 知情同意书法律风险 */
export interface ConsentRisk {
  /** 风险ID */
  id: string;
  /** 关联段落ID */
  sectionId: string;
  /** 风险类别 */
  category: RiskCategory;
  /** 风险等级 */
  level: RiskLevel;
  /** 风险描述 */
  description: string;
  /** 原文摘录 */
  quote: string;
  /** 位置信息 */
  location: {
    lineStart: number;
    lineEnd: number;
    charStart: number;
    charEnd: number;
  };
  /** 修改建议 */
  suggestion?: string;
  /** 依据条款（法律/法规） */
  legalBasis?: string;
}

/** 风险类别 */
export type RiskCategory =
  | 'vague_language'      // 模糊表述
  | 'unilateral_terms'    // 单方面条款
  | 'missing_disclosure'  // 缺失告知
  | 'illegal_terms'       // 违法条款
  | 'format_issues'       // 格式问题
  | 'completeness'        // 完整性问题
  | 'unfair_terms'        // 不公平条款
  | 'hidden_risk';        // 隐藏风险

/** 风险等级 */
export type RiskLevel =
  | 'low'     // 低风险
  | 'medium'  // 中等风险
  | 'high'    // 高风险
  | 'critical'; // 极高风险
