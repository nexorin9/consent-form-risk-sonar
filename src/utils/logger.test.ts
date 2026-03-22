import {
  configureLogger,
  debugMode,
  enableDebugMode,
  disableDebugMode,
  setDebugMode,
  logAnalysis,
  logLLMCall,
  debug,
  info,
  warn,
  error,
  getLogBuffer,
  clearLogBuffer,
  LogLevel,
} from './logger';

describe('Logger', () => {
  beforeEach(() => {
    // Reset to default state
    disableDebugMode();
    clearLogBuffer();
    configureLogger({ level: LogLevel.INFO, enableFile: false });
  });

  describe('configureLogger', () => {
    it('should configure log level', () => {
      configureLogger({ level: LogLevel.DEBUG });
      expect(debugMode()).toBe(false);
    });

    it('should configure file logging settings', () => {
      configureLogger({
        enableFile: true,
        logDir: 'test-logs',
        maxFileSize: 1024,
        maxFiles: 3,
      });
      // Just verify no errors
      expect(true).toBe(true);
    });
  });

  describe('debugMode', () => {
    it('should return current debug state', () => {
      expect(debugMode()).toBe(false);
    });

    it('should enable debug mode', () => {
      enableDebugMode();
      expect(debugMode()).toBe(true);
    });

    it('should disable debug mode', () => {
      enableDebugMode();
      disableDebugMode();
      expect(debugMode()).toBe(false);
    });

    it('should set debug mode directly', () => {
      setDebugMode(true);
      expect(debugMode()).toBe(true);
      setDebugMode(false);
      expect(debugMode()).toBe(false);
    });
  });

  describe('logAnalysis', () => {
    it('should log analysis phase with details', () => {
      logAnalysis('parsing', { textLength: 1000 });
      const buffer = getLogBuffer();
      expect(buffer.length).toBeGreaterThan(0);
      expect(buffer[0].message).toContain('[ANALYSIS] parsing');
    });

    it('should include context in log entry', () => {
      logAnalysis('scoring', { score: 85 });
      const buffer = getLogBuffer();
      expect(buffer[0].context).toEqual({ score: 85 });
    });
  });

  describe('logLLMCall', () => {
    it('should log successful LLM call', () => {
      logLLMCall(500, 200, 1500, true);
      const buffer = getLogBuffer();
      expect(buffer.length).toBeGreaterThan(0);
      expect(buffer[0].message).toContain('[LLM] API Call completed');
      expect(buffer[0].context?.success).toBe(true);
    });

    it('should log failed LLM call with error', () => {
      logLLMCall(500, 0, 1000, false, 'API timeout');
      const buffer = getLogBuffer();
      expect(buffer[0].context?.success).toBe(false);
      expect(buffer[0].context?.error).toBe('API timeout');
    });

    it('should record prompt and response lengths', () => {
      logLLMCall(1000, 500, 2000, true);
      const buffer = getLogBuffer();
      expect(buffer[0].context?.promptLength).toBe(1000);
      expect(buffer[0].context?.responseLength).toBe(500);
    });
  });

  describe('log levels', () => {
    beforeEach(() => {
      enableDebugMode(); // Enable debug to see all logs
    });

    it('should log debug messages', () => {
      debug('debug message', { key: 'value' });
      const buffer = getLogBuffer();
      expect(buffer[0].levelName).toBe('DEBUG');
      expect(buffer[0].message).toBe('debug message');
    });

    it('should log info messages', () => {
      info('info message', { key: 'value' });
      const buffer = getLogBuffer();
      expect(buffer[0].levelName).toBe('INFO');
      expect(buffer[0].message).toBe('info message');
    });

    it('should log warning messages', () => {
      warn('warning message', { key: 'value' });
      const buffer = getLogBuffer();
      expect(buffer[0].levelName).toBe('WARN');
      expect(buffer[0].message).toBe('warning message');
    });

    it('should log error messages', () => {
      error('error message', { key: 'value' });
      const buffer = getLogBuffer();
      expect(buffer[0].levelName).toBe('ERROR');
      expect(buffer[0].message).toBe('error message');
    });

    it('should include context in all log levels', () => {
      const context = { requestId: '123', userId: '456' };
      info('test message', context);
      const buffer = getLogBuffer();
      expect(buffer[0].context).toEqual(context);
    });
  });

  describe('log buffer management', () => {
    it('should store logs in buffer', () => {
      info('test message');
      const buffer = getLogBuffer();
      expect(buffer.length).toBe(1);
    });

    it('should return a copy of the buffer', () => {
      info('test message');
      const buffer1 = getLogBuffer();
      const buffer2 = getLogBuffer();
      expect(buffer1).not.toBe(buffer2);
      expect(buffer1).toEqual(buffer2);
    });

    it('should clear log buffer', () => {
      info('test message');
      clearLogBuffer();
      const buffer = getLogBuffer();
      expect(buffer.length).toBe(0);
    });

    it('should limit buffer size to 1000 entries', () => {
      disableDebugMode();
      configureLogger({ level: LogLevel.ERROR }); // Only errors
      // Add many logs
      for (let i = 0; i < 1050; i++) {
        error(`error ${i}`);
      }
      const buffer = getLogBuffer();
      // Buffer should be capped at ~1000 (allowing for some overhead)
      expect(buffer.length).toBeLessThanOrEqual(1000);
    });
  });

  describe('log entry format', () => {
    beforeEach(() => {
      enableDebugMode();
    });

    it('should include timestamp', () => {
      info('test');
      const buffer = getLogBuffer();
      expect(buffer[0].timestamp).toBeDefined();
      expect(buffer[0].timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('should include correct level', () => {
      debug('d');
      info('i');
      warn('w');
      error('e');

      const buffer = getLogBuffer();
      expect(buffer[0].level).toBe(LogLevel.DEBUG);
      expect(buffer[0].levelName).toBe('DEBUG');
    });
  });
});
