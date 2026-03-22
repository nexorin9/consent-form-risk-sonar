/**
 * 调试辅助工具
 * 提供分析状态转储和调试功能
 */

import { AnalysisResult, ConsentForm, ConsentRisk } from '../types';

export interface DebugState {
  timestamp: string;
  analysisPhase: string;
  inputData?: {
    textLength: number;
    sectionCount?: number;
    hasSignatures?: boolean;
  };
  intermediateResults?: Record<string, unknown>;
  finalResult?: {
    overallRisk: number;
    riskLevel: string;
    dimensionScores?: Record<string, number>;
    riskCount: number;
  };
  performanceMetrics?: {
    parsingTime?: number;
    ruleEngineTime?: number;
    scoringTime?: number;
    llmTime?: number;
    totalTime: number;
  };
  errors?: string[];
  warnings?: string[];
}

export interface AnalysisCheckpoint {
  name: string;
  timestamp: string;
  data: Record<string, unknown>;
}

const checkpoints: AnalysisCheckpoint[] = [];
let currentPhase = 'init';
let phaseStartTime = 0;
let analysisStartTime = 0;
const phaseTimings: Record<string, number> = {};

function formatTimestamp(): string {
  return new Date().toISOString();
}

export function startAnalysis(): void {
  analysisStartTime = Date.now();
  currentPhase = 'init';
  phaseStartTime = analysisStartTime;
  checkpoints.length = 0;
  phaseTimings.length = 0;
}

export function setAnalysisPhase(phase: string): void {
  const now = Date.now();
  const elapsed = now - phaseStartTime;
  phaseTimings[currentPhase] = elapsed;

  currentPhase = phase;
  phaseStartTime = now;

  addCheckpoint(`phase:${phase}`, { phaseStarted: true, elapsed: `${elapsed}ms` });
}

export function addCheckpoint(name: string, data: Record<string, unknown>): void {
  checkpoints.push({
    name,
    timestamp: formatTimestamp(),
    data,
  });
}

export function dumpAnalysisState(
  consentForm?: ConsentForm,
  analysisResult?: AnalysisResult
): DebugState {
  const now = Date.now();
  const totalTime = now - analysisStartTime;

  const state: DebugState = {
    timestamp: formatTimestamp(),
    analysisPhase: currentPhase,
    inputData: consentForm
      ? {
          textLength: consentForm.rawText?.length || 0,
          sectionCount: consentForm.sections?.length,
          hasSignatures: !!(
            consentForm.signatures?.patientSignature?.present ||
            consentForm.signatures?.doctorSignature?.present
          ),
        }
      : undefined,
    intermediateResults: checkpoints.reduce(
      (acc, cp) => {
        acc[cp.name] = cp.data;
        return acc;
      },
      {} as Record<string, unknown>
    ),
    finalResult: analysisResult
      ? {
          overallRisk: analysisResult.riskScores?.overall,
          riskLevel: analysisResult.riskScores?.level,
          dimensionScores: analysisResult.riskScores?.dimensions?.reduce(
            (acc, d) => {
              acc[d.dimension] = d.score;
              return acc;
            },
            {} as Record<string, number>
          ),
          riskCount: analysisResult.highlights?.length || 0,
        }
      : undefined,
    performanceMetrics: {
      ...phaseTimings,
      totalTime,
    },
  };

  return state;
}

export function dumpToConsole(state: DebugState): void {
  console.log('\n========== DEBUG STATE DUMP ==========');
  console.log(`Timestamp: ${state.timestamp}`);
  console.log(`Analysis Phase: ${state.analysisPhase}`);
  console.log(
    `Total Time: ${state.performanceMetrics?.totalTime || 'N/A'}`
  );

  if (state.inputData) {
    console.log('\n--- Input Data ---');
    console.log(
      `  Text Length: ${state.inputData.textLength} chars`
    );
    console.log(
      `  Sections: ${state.inputData.sectionCount || 'N/A'}`
    );
    console.log(
      `  Has Signatures: ${state.inputData.hasSignatures}`
    );
  }

  if (state.finalResult) {
    console.log('\n--- Final Result ---');
    console.log(
      `  Overall Risk: ${state.finalResult.overallRisk}`
    );
    console.log(`  Risk Level: ${state.finalResult.riskLevel}`);
    console.log(
      `  Risk Count: ${state.finalResult.riskCount}`
    );
    if (state.finalResult.dimensionScores) {
      console.log('  Dimension Scores:');
      Object.entries(state.finalResult.dimensionScores).forEach(
        ([dim, score]) => {
          console.log(`    ${dim}: ${score}`);
        }
      );
    }
  }

  if (state.performanceMetrics) {
    console.log('\n--- Performance ---');
    Object.entries(state.performanceMetrics).forEach(([key, value]) => {
      if (key !== 'totalTime') {
        console.log(`  ${key}: ${value}`);
      }
    });
  }

  if (state.errors && state.errors.length > 0) {
    console.log('\n--- Errors ---');
    state.errors.forEach((err) => console.log(`  - ${err}`));
  }

  if (state.warnings && state.warnings.length > 0) {
    console.log('\n--- Warnings ---');
    state.warnings.forEach((warn) => console.log(`  - ${warn}`));
  }

  console.log('\n========== END DEBUG DUMP ==========\n');
}

export function dumpToString(state: DebugState): string {
  return JSON.stringify(state, null, 2);
}

export function saveDebugDump(
  state: DebugState,
  filePath: string
): void {
  try {
    const fs = require('fs');
    const path = require('path');

    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(filePath, dumpToString(state));
  } catch (err) {
    console.error('Failed to save debug dump:', err);
  }
}

export function getCheckpoints(): AnalysisCheckpoint[] {
  return [...checkpoints];
}

export function clearCheckpoints(): void {
  checkpoints.length = 0;
}

export function getRiskHighlightsSummary(
  risks: ConsentRisk[]
): Record<string, number> {
  return risks.reduce(
    (acc, risk) => {
      const category = risk.category || 'unknown';
      acc[category] = (acc[category] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
}
