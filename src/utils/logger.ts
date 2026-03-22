/**
 * 日志工具模块
 * 提供统一的日志记录功能，支持控制台和文件输出
 */

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

export interface LoggerConfig {
  level: LogLevel;
  enableFile: boolean;
  logDir: string;
  maxFileSize: number; // bytes
  maxFiles: number;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  levelName: string;
  message: string;
  context?: Record<string, unknown>;
}

const DEFAULT_CONFIG: LoggerConfig = {
  level: LogLevel.INFO,
  enableFile: false,
  logDir: 'logs',
  maxFileSize: 10 * 1024 * 1024, // 10MB
  maxFiles: 5,
};

let currentConfig: LoggerConfig = { ...DEFAULT_CONFIG };
let isDebugMode = false;
const logBuffer: LogEntry[] = [];

// Color codes for console output
const colors = {
  RESET: '\x1b[0m',
  DEBUG: '\x1b[36m', // cyan
  INFO: '\x1b[32m',  // green
  WARN: '\x1b[33m',  // yellow
  ERROR: '\x1b[31m', // red
};

function formatTimestamp(): string {
  return new Date().toISOString();
}

function formatLogMessage(entry: LogEntry): string {
  const base = `[${entry.timestamp}] [${entry.levelName}] ${entry.message}`;
  if (entry.context && Object.keys(entry.context).length > 0) {
    return `${base} ${JSON.stringify(entry.context)}`;
  }
  return base;
}

function shouldLog(level: LogLevel): boolean {
  return level >= currentConfig.level || isDebugMode;
}

function writeToBuffer(entry: LogEntry): void {
  logBuffer.push(entry);
  // Keep buffer size manageable
  if (logBuffer.length > 1000) {
    logBuffer.shift();
  }
}

function getFileName(): string {
  const date = new Date().toISOString().split('T')[0];
  return `${currentConfig.logDir}/consent-form-risk-sonar-${date}.log`;
}

async function writeToFile(message: string): Promise<void> {
  if (!currentConfig.enableFile) return;

  try {
    const fs = await import('fs');
    const path = await import('path');

    // Ensure log directory exists
    const logPath = path.resolve(currentConfig.logDir);
    if (!fs.existsSync(logPath)) {
      fs.mkdirSync(logPath, { recursive: true });
    }

    const fileName = getFileName();
    const logLine = message + '\n';

    // Append to file
    fs.appendFileSync(fileName, logLine);
  } catch (err) {
    console.error('Failed to write log to file:', err);
  }
}

function log(level: LogLevel, levelName: string, message: string, context?: Record<string, unknown>): void {
  if (!shouldLog(level)) return;

  const entry: LogEntry = {
    timestamp: formatTimestamp(),
    level,
    levelName,
    message,
    context,
  };

  const formattedMessage = formatLogMessage(entry);
  const color = colors[levelName as keyof typeof colors] || colors.RESET;

  // Console output with color
  if (level >= LogLevel.WARN || isDebugMode) {
    console.error(`${color}${formattedMessage}${colors.RESET}`);
  } else {
    console.log(`${color}${formattedMessage}${colors.RESET}`);
  }

  // Buffer and file
  writeToBuffer(entry);
  writeToFile(formattedMessage);
}

export function configureLogger(config: Partial<LoggerConfig>): void {
   
  const levelValue = (config as any).level;
  const restConfig = { ...config };
  delete (restConfig as any).level;

  currentConfig = { ...currentConfig, ...restConfig };

  // Validate level if it's a string
  if (typeof levelValue === 'string') {
    const levelName = levelValue.toUpperCase();
    if (levelName in LogLevel) {
      currentConfig.level = LogLevel[levelName as keyof typeof LogLevel];
    }
  } else if (typeof levelValue === 'number') {
    currentConfig.level = levelValue;
  }
}

export function debugMode(): boolean {
  return isDebugMode;
}

export function enableDebugMode(): void {
  isDebugMode = true;
}

export function disableDebugMode(): void {
  isDebugMode = false;
}

export function setDebugMode(enabled: boolean): void {
  isDebugMode = enabled;
}

export function logAnalysis(
  phase: string,
  details: Record<string, unknown>
): void {
  log(LogLevel.INFO, 'INFO', `[ANALYSIS] ${phase}`, details);
}

export function logLLMCall(
  promptLength: number,
  responseLength: number,
  duration: number,
  success: boolean,
  error?: string
): void {
  const details: Record<string, unknown> = {
    promptLength,
    responseLength,
    duration: `${duration}ms`,
    success,
  };

  if (error) {
    details.error = error;
  }

  log(LogLevel.INFO, 'INFO', '[LLM] API Call completed', details);
}

export function debug(message: string, context?: Record<string, unknown>): void {
  log(LogLevel.DEBUG, 'DEBUG', message, context);
}

export function info(message: string, context?: Record<string, unknown>): void {
  log(LogLevel.INFO, 'INFO', message, context);
}

export function warn(message: string, context?: Record<string, unknown>): void {
  log(LogLevel.WARN, 'WARN', message, context);
}

export function error(message: string, context?: Record<string, unknown>): void {
  log(LogLevel.ERROR, 'ERROR', message, context);
}

export function getLogBuffer(): LogEntry[] {
  return [...logBuffer];
}

export function clearLogBuffer(): void {
  logBuffer.length = 0;
}
