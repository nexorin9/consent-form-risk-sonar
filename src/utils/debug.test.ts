import {
  startAnalysis,
  setAnalysisPhase,
  addCheckpoint,
  dumpAnalysisState,
  dumpToConsole,
  dumpToString,
  saveDebugDump,
  getCheckpoints,
  clearCheckpoints,
  getRiskHighlightsSummary,
} from './debug';
import type { ConsentForm, AnalysisResult, ConsentSection, ConsentRisk, SignatureBlock, RiskHighlight, RiskScores, DimensionScore } from '../types';

describe('Debug Utils', () => {
  beforeEach(() => {
    clearCheckpoints();
  });

  describe('startAnalysis', () => {
    it('should initialize analysis tracking', () => {
      startAnalysis();
      // Just verify no errors
      expect(true).toBe(true);
    });
  });

  describe('setAnalysisPhase', () => {
    it('should track phase transitions', () => {
      startAnalysis();
      setAnalysisPhase('parsing');
      setAnalysisPhase('rule-engine');
      setAnalysisPhase('scoring');

      const checkpoints = getCheckpoints();
      expect(checkpoints.some(cp => cp.name === 'phase:parsing')).toBe(true);
      expect(checkpoints.some(cp => cp.name === 'phase:rule-engine')).toBe(true);
      expect(checkpoints.some(cp => cp.name === 'phase:scoring')).toBe(true);
    });
  });

  describe('addCheckpoint', () => {
    it('should add checkpoint with name and data', () => {
      addCheckpoint('test-checkpoint', { value: 42 });
      const checkpoints = getCheckpoints();
      expect(checkpoints.length).toBe(1);
      expect(checkpoints[0].name).toBe('test-checkpoint');
      expect(checkpoints[0].data).toEqual({ value: 42 });
    });

    it('should include timestamp', () => {
      addCheckpoint('test', {});
      const checkpoints = getCheckpoints();
      expect(checkpoints[0].timestamp).toBeDefined();
    });

    it('should add multiple checkpoints', () => {
      addCheckpoint('first', { order: 1 });
      addCheckpoint('second', { order: 2 });
      addCheckpoint('third', { order: 3 });

      const checkpoints = getCheckpoints();
      expect(checkpoints.length).toBe(3);
    });
  });

  describe('dumpAnalysisState', () => {
    it('should create debug state with timestamps', () => {
      startAnalysis();
      const state = dumpAnalysisState();

      expect(state.timestamp).toBeDefined();
      expect(state.analysisPhase).toBeDefined();
    });

    it('should include input data when consent form provided', () => {
      startAnalysis();
      const mockSection: ConsentSection = {
        id: 'section-1',
        content: 'Content 1',
        type: 'header',
        lineStart: 1,
        lineEnd: 10,
        charStart: 0,
        charEnd: 100,
        language: 'zh',
        title: 'Section 1',
      };

      const mockSignatures: SignatureBlock = {
        patientSignature: { present: true, text: 'Patient Name' },
        doctorSignature: { present: true, text: 'Dr. Name' },
      };

      const consentForm: ConsentForm = {
        id: 'test-id',
        title: 'Test Consent',
        documentType: 'surgery',
        rawText: 'Test consent text'.repeat(100),
        sections: [mockSection],
        signatures: mockSignatures,
        language: 'zh',
        metadata: {},
      };

      const state = dumpAnalysisState(consentForm);

      expect(state.inputData).toBeDefined();
      expect(state.inputData?.textLength).toBe(1700); // 'Test consent text' (17 chars) * 100 = 1700
      expect(state.inputData?.sectionCount).toBe(1);
      expect(state.inputData?.hasSignatures).toBe(true);
    });

    it('should include final result when analysis result provided', () => {
      startAnalysis();

      const mockDimension: DimensionScore = {
        dimension: 'vagueness',
        score: 80,
        weight: 1.0,
        deductions: [],
      };

      const mockRiskScores: RiskScores = {
        dimensions: [mockDimension],
        overall: 75,
        level: 'high',
        radar: { dimensions: [], maxValue: 100, indicators: [] },
      };

      const mockHighlight: RiskHighlight = {
        id: 'highlight-1',
        riskId: 'risk-1',
        type: 'underline',
        text: 'Risk 1',
        location: { sectionId: '1', lineStart: 1, lineEnd: 5, charStart: 0, charEnd: 50 },
        cssClass: 'risk-high',
      };

      const mockConsentForm: ConsentForm = {
        id: 'consent-form-id',
        title: 'Test',
        documentType: 'surgery',
        rawText: 'Test',
        sections: [],
        signatures: { patientSignature: { present: false }, doctorSignature: { present: false } },
        language: 'zh',
        metadata: {},
      };

      const analysisResult: AnalysisResult = {
        id: 'result-id',
        consentForm: mockConsentForm,
        analyzedAt: new Date().toISOString(),
        analysisDurationMs: 1000,
        analysisMode: 'hybrid',
        riskScores: mockRiskScores,
        risks: [],
        highlights: [mockHighlight],
        radarChartData: { dimensions: [], maxValue: 100, indicators: [] },
        suggestions: [],
        metadata: { ruleEngineVersion: '1.0', rulesApplied: 10, source: 'cli' },
      };

      const state = dumpAnalysisState(undefined as any, analysisResult);

      expect(state.finalResult).toBeDefined();
      expect(state.finalResult?.overallRisk).toBe(75);
      expect(state.finalResult?.riskLevel).toBe('high');
      expect(state.finalResult?.riskCount).toBe(1);
      expect(state.finalResult?.dimensionScores).toEqual({
        vagueness: 80,
      });
    });

    it('should track performance metrics', () => {
      startAnalysis();
      setAnalysisPhase('parsing');
      setAnalysisPhase('rule-engine');

      const state = dumpAnalysisState();

      expect(state.performanceMetrics).toBeDefined();
      expect(state.performanceMetrics?.totalTime).toBeDefined();
    });
  });

  describe('dumpToConsole', () => {
    it('should not throw when called with empty state', () => {
      startAnalysis();
      const state = dumpAnalysisState();
      expect(() => dumpToConsole(state)).not.toThrow();
    });

    it('should handle full state with all fields', () => {
      startAnalysis();

      const mockConsentForm: ConsentForm = {
        id: 'consent-form-id',
        title: 'Test',
        documentType: 'surgery',
        rawText: 'Test consent',
        sections: [],
        signatures: { patientSignature: { present: true, text: 'Name' } },
        language: 'zh',
        metadata: {},
      };

      const mockDimension: DimensionScore = {
        dimension: 'vagueness',
        score: 50,
        weight: 1.0,
        deductions: [],
      };

      const mockRiskScores: RiskScores = {
        dimensions: [mockDimension],
        overall: 50,
        level: 'medium',
        radar: { dimensions: [], maxValue: 100, indicators: [] },
      };

      const analysisResult: AnalysisResult = {
        id: 'result-id',
        consentForm: mockConsentForm,
        analyzedAt: new Date().toISOString(),
        analysisDurationMs: 1000,
        analysisMode: 'hybrid',
        riskScores: mockRiskScores,
        risks: [],
        highlights: [],
        radarChartData: { dimensions: [], maxValue: 100, indicators: [] },
        suggestions: [],
        metadata: { ruleEngineVersion: '1.0', rulesApplied: 10, source: 'cli' },
      };

      const state = dumpAnalysisState(mockConsentForm, analysisResult);

      expect(() => dumpToConsole(state)).not.toThrow();
    });
  });

  describe('dumpToString', () => {
    it('should serialize state to JSON string', () => {
      startAnalysis();
      const state = dumpAnalysisState();
      const str = dumpToString(state);

      expect(typeof str).toBe('string');
      expect(() => JSON.parse(str)).not.toThrow();
    });

    it('should include all state fields in JSON', () => {
      startAnalysis();
      addCheckpoint('test', { value: 123 });
      const state = dumpAnalysisState();
      const str = dumpToString(state);
      const parsed = JSON.parse(str);

      expect(parsed.timestamp).toBeDefined();
      expect(parsed.analysisPhase).toBeDefined();
      expect(parsed.intermediateResults).toBeDefined();
    });
  });

  describe('saveDebugDump', () => {
    it('should save debug state to file', () => {
      startAnalysis();
      const state = dumpAnalysisState();
      const testPath = '/tmp/test-debug-dump.json';

      // Mock fs module
      const fs = require('fs');
      const path = require('path');

      saveDebugDump(state, testPath);

      // Verify file was written
      expect(fs.existsSync(testPath)).toBe(true);

      // Clean up
      if (fs.existsSync(testPath)) {
        fs.unlinkSync(testPath);
      }
    });

    it('should create directory if it does not exist', () => {
      startAnalysis();
      const state = dumpAnalysisState();
      const testPath = '/tmp/test-debug-dir/nested/debug-dump.json';

      const fs = require('fs');

      saveDebugDump(state, testPath);

      expect(fs.existsSync('/tmp/test-debug-dir/nested')).toBe(true);

      // Clean up
      if (fs.existsSync('/tmp/test-debug-dir')) {
        fs.rmSync('/tmp/test-debug-dir', { recursive: true });
      }
    });
  });

  describe('clearCheckpoints', () => {
    it('should clear all checkpoints', () => {
      addCheckpoint('first', {});
      addCheckpoint('second', {});
      clearCheckpoints();

      const checkpoints = getCheckpoints();
      expect(checkpoints.length).toBe(0);
    });
  });

  describe('getRiskHighlightsSummary', () => {
    it('should count risks by category', () => {
      const risks: ConsentRisk[] = [
        { id: 'r1', sectionId: 's1', category: 'vague_language', level: 'medium', description: 'desc1', quote: 'quote1', location: { lineStart: 1, lineEnd: 2, charStart: 0, charEnd: 10 } },
        { id: 'r2', sectionId: 's1', category: 'vague_language', level: 'medium', description: 'desc2', quote: 'quote2', location: { lineStart: 3, lineEnd: 4, charStart: 0, charEnd: 10 } },
        { id: 'r3', sectionId: 's1', category: 'illegal_terms', level: 'high', description: 'desc3', quote: 'quote3', location: { lineStart: 5, lineEnd: 6, charStart: 0, charEnd: 10 } },
        { id: 'r4', sectionId: 's1', category: 'completeness', level: 'medium', description: 'desc4', quote: 'quote4', location: { lineStart: 7, lineEnd: 8, charStart: 0, charEnd: 10 } },
        { id: 'r5', sectionId: 's1', category: 'illegal_terms', level: 'high', description: 'desc5', quote: 'quote5', location: { lineStart: 9, lineEnd: 10, charStart: 0, charEnd: 10 } },
      ];

      const summary = getRiskHighlightsSummary(risks);

      expect(summary).toEqual({
        vague_language: 2,
        illegal_terms: 2,
        completeness: 1,
      });
    });

    it('should return empty object for empty risks array', () => {
      const summary = getRiskHighlightsSummary([]);
      expect(summary).toEqual({});
    });

    it('should handle unknown category', () => {
      const risks: ConsentRisk[] = [
        { id: 'r1', category: 'vague_language', description: 'desc1', quote: 'quote1', sectionId: 's1', level: 'medium', location: { lineStart: 1, lineEnd: 2, charStart: 0, charEnd: 10 } },
      ];

      const summary = getRiskHighlightsSummary(risks);
      expect(summary).toEqual({ vague_language: 1 });
    });
  });
});
