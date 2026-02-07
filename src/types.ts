export interface RiskPattern {
  id: string;
  name: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  weight: number;
  bytecodeSignatures: string[];
  opcodePatterns?: string[];
  functionSignatures?: string[];
  riskLevel: string;
  recommendation: string;
}

export interface DetectedRisk {
  pattern: RiskPattern;
  confidence: number;
  evidence: string[];
  location?: string;
}

export interface SecurityReport {
  contractAddress: string;
  chain: string;
  timestamp: string;
  bytecodeSize: number;
  overallScore: number;
  riskLevel: 'safe' | 'low' | 'medium' | 'high' | 'critical';
  detectedRisks: DetectedRisk[];
  summary: string;
  recommendations: string[];
  metadata: {
    hasSourceCode: boolean;
    isVerified: boolean;
    compilerVersion?: string;
    optimizationEnabled?: boolean;
    bytecodeSize?: number;
  };
}