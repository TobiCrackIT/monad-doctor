import { DetectedRisk } from './types';

export interface RiskScore {
  totalScore: number;
  maxScore: number;
  percentage: number;
  riskLevel: 'safe' | 'low' | 'medium' | 'high' | 'critical';
  breakdown: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
}

export class RiskScorer {
  private readonly MAX_SCORE = 100;
  private readonly CRITICAL_THRESHOLD = 80;
  private readonly HIGH_THRESHOLD = 60;
  private readonly MEDIUM_THRESHOLD = 40;
  private readonly LOW_THRESHOLD = 20;

  /**
   * Calculate risk score from detected risks
   */
  calculateScore(detectedRisks: DetectedRisk[]): RiskScore {
    const breakdown = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      info: 0
    };

    let totalWeight = 0;

    for (const risk of detectedRisks) {
      const weight = risk.pattern.weight * risk.confidence;
      totalWeight += weight;

      switch (risk.pattern.severity) {
        case 'critical':
          breakdown.critical += weight;
          break;
        case 'high':
          breakdown.high += weight;
          break;
        case 'medium':
          breakdown.medium += weight;
          break;
        case 'low':
          breakdown.low += weight;
          break;
        case 'info':
          breakdown.info += weight;
          break;
      }
    }

    // Normalize score (lower is better)
    const percentage = Math.min(100, Math.max(0, totalWeight));
    const invertedScore = 100 - percentage;

    // Determine risk level
    let riskLevel: 'safe' | 'low' | 'medium' | 'high' | 'critical';
    if (percentage >= this.CRITICAL_THRESHOLD) {
      riskLevel = 'critical';
    } else if (percentage >= this.HIGH_THRESHOLD) {
      riskLevel = 'high';
    } else if (percentage >= this.MEDIUM_THRESHOLD) {
      riskLevel = 'medium';
    } else if (percentage >= this.LOW_THRESHOLD) {
      riskLevel = 'low';
    } else {
      riskLevel = 'safe';
    }

    return {
      totalScore: Math.round(invertedScore),
      maxScore: this.MAX_SCORE,
      percentage: Math.round(percentage),
      riskLevel,
      breakdown
    };
  }

  /**
   * Get risk level color for UI
   */
  getRiskColor(riskLevel: string): string {
    switch (riskLevel) {
      case 'critical': return '#ff4444';
      case 'high': return '#ff8800';
      case 'medium': return '#ffcc00';
      case 'low': return '#88cc00';
      case 'safe': return '#00cc44';
      default: return '#888888';
    }
  }

  /**
   * Get emoji for risk level
   */
  getRiskEmoji(riskLevel: string): string {
    switch (riskLevel) {
      case 'critical': return '🚨';
      case 'high': return '⚠️';
      case 'medium': return '⚡';
      case 'low': return '✅';
      case 'safe': return '🛡️';
      default: return '❓';
    }
  }

  /**
   * Get severity multiplier
   */
  getSeverityMultiplier(severity: string): number {
    switch (severity) {
      case 'critical': return 3.0;
      case 'high': return 2.0;
      case 'medium': return 1.0;
      case 'low': return 0.5;
      case 'info': return 0.1;
      default: return 1.0;
    }
  }

  /**
   * Generate risk summary text
   */
  generateSummary(score: RiskScore, contractType: string = 'unknown'): string {
    const parts: string[] = [];

    if (score.riskLevel === 'safe') {
      parts.push(`This ${contractType} contract appears to be relatively safe.`);
    } else if (score.riskLevel === 'low') {
      parts.push(`This ${contractType} contract has minor security considerations.`);
    } else if (score.riskLevel === 'medium') {
      parts.push(`This ${contractType} contract has moderate security risks that should be addressed.`);
    } else if (score.riskLevel === 'high') {
      parts.push(`This ${contractType} contract has significant security risks. Review carefully.`);
    } else {
      parts.push(`CRITICAL: This ${contractType} contract has severe security vulnerabilities.`);
    }

    // Add specific concerns
    if (score.breakdown.critical > 0) {
      parts.push(`Found ${Math.ceil(score.breakdown.critical / 20)} critical issues.`);
    }
    if (score.breakdown.high > 0) {
      parts.push(`Found ${Math.ceil(score.breakdown.high / 15)} high-risk issues.`);
    }

    return parts.join(' ');
  }
}