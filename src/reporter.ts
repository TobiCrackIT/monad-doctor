import { SecurityReport, DetectedRisk } from './types';
import { RiskScore } from './risk-scorer';

export class ReportGenerator {
  /**
   * Generate a formatted security report
   */
  generateReport(
    contractAddress: string,
    chain: string,
    detectedRisks: DetectedRisk[],
    score: RiskScore,
    metadata: SecurityReport['metadata']
  ): SecurityReport {
    return {
      contractAddress,
      chain,
      timestamp: new Date().toISOString(),
      bytecodeSize: metadata.bytecodeSize || 0,
      overallScore: score.totalScore,
      riskLevel: score.riskLevel,
      detectedRisks,
      summary: this.generateSummary(score, detectedRisks),
      recommendations: this.generateRecommendations(detectedRisks, score),
      metadata
    };
  }

  /**
   * Generate text report for Telegram
   */
  generateTelegramReport(report: SecurityReport): string {
    const emoji = this.getRiskEmoji(report.riskLevel);
    const lines: string[] = [
      `🔍 *Contract Doctor Security Report*`,
      ``,
      `📍 *Contract:* \`${report.contractAddress}\``,
      `⛓️ *Chain:* ${report.chain}`,
      ``,
      `${emoji} *Risk Level:* ${report.riskLevel.toUpperCase()}`,
      `📊 *Security Score:* ${report.overallScore}/100`,
      ``,
      `📝 *Summary:*`,
      `${report.summary}`,
      ``,
    ];

    // Add detected risks
    if (report.detectedRisks.length > 0) {
      lines.push(`⚠️ *Detected Issues (${report.detectedRisks.length}):*`);
      report.detectedRisks.forEach((risk, i) => {
        const severityEmoji = this.getSeverityEmoji(risk.pattern.severity);
        lines.push(`${i + 1}. ${severityEmoji} *${risk.pattern.name}*`);
        lines.push(`   └ ${risk.pattern.description}`);
      });
      lines.push('');
    }

    // Add recommendations
    if (report.recommendations.length > 0) {
      lines.push(`💡 *Recommendations:*`);
      report.recommendations.slice(0, 5).forEach((rec, i) => {
        lines.push(`${i + 1}. ${rec}`);
      });
      lines.push('');
    }

    lines.push(`_Analysis performed at ${new Date(report.timestamp).toUTCString()}_`);
    lines.push(`⚡ Powered by ContractDoctor on Monad`);

    return lines.join('\n');
  }

  /**
   * Generate HTML report
   */
  generateHtmlReport(report: SecurityReport): string {
    const riskColor = this.getRiskColor(report.riskLevel);
    const risks = report.detectedRisks.map(risk => `
      <div class="risk-item ${risk.pattern.severity}">
        <h4>${risk.pattern.name}</h4>
        <p>${risk.pattern.description}</p>
        <span class="severity">${risk.pattern.severity}</span>
        <p class="recommendation"><strong>Recommendation:</strong> ${risk.pattern.recommendation}</p>
      </div>
    `).join('');

    const recommendations = report.recommendations.map(r => `<li>${r}</li>`).join('');

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Security Report - ${report.contractAddress}</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 800px; margin: 40px auto; padding: 20px; background: #f5f5f5; }
    .header { background: ${riskColor}; color: white; padding: 20px; border-radius: 10px; margin-bottom: 20px; }
    .score { font-size: 48px; font-weight: bold; }
    .risk-item { background: white; padding: 15px; margin: 10px 0; border-radius: 8px; border-left: 4px solid #ddd; }
    .risk-item.critical { border-left-color: #ff4444; }
    .risk-item.high { border-left-color: #ff8800; }
    .risk-item.medium { border-left-color: #ffcc00; }
    .risk-item.low { border-left-color: #88cc00; }
    .severity { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; text-transform: uppercase; }
    .critical .severity { background: #ff4444; color: white; }
    .high .severity { background: #ff8800; color: white; }
    .medium .severity { background: #ffcc00; color: black; }
    .low .severity { background: #88cc00; color: white; }
    .recommendation { margin-top: 10px; padding: 10px; background: #f9f9f9; border-radius: 4px; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
    .info-item { display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <h1>🔍 Contract Doctor Security Report</h1>
    <div class="score">${report.overallScore}/100</div>
    <p>Risk Level: ${report.riskLevel.toUpperCase()}</p>
  </div>

  <div class="info-grid">
    <div class="info-item"><strong>Contract:</strong> ${report.contractAddress}</div>
    <div class="info-item"><strong>Chain:</strong> ${report.chain}</div>
    <div class="info-item"><strong>Bytecode Size:</strong> ${report.bytecodeSize} bytes</div>
    <div class="info-item"><strong>Analyzed:</strong> ${new Date(report.timestamp).toLocaleString()}</div>
  </div>

  <h2>📝 Summary</h2>
  <p>${report.summary}</p>

  <h2>⚠️ Detected Issues (${report.detectedRisks.length})</h2>
  ${risks || '<p>No issues detected!</p>'}

  <h2>💡 Recommendations</h2>
  <ol>${recommendations || '<li>No specific recommendations</li>'}</ol>

  <footer style="text-align: center; margin-top: 40px; color: #888;">
    <p>⚡ Powered by ContractDoctor on Monad</p>
  </footer>
</body>
</html>`;
  }

  /**
   * Generate JSON report
   */
  generateJsonReport(report: SecurityReport): string {
    return JSON.stringify(report, null, 2);
  }

  /**
   * Generate short summary
   */
  private generateSummary(score: RiskScore, risks: DetectedRisk[]): string {
    const parts: string[] = [];

    if (score.riskLevel === 'safe') {
      parts.push('This contract appears to be relatively safe with good security practices.');
    } else if (score.riskLevel === 'low') {
      parts.push('This contract has minor security considerations but is generally well-constructed.');
    } else if (score.riskLevel === 'medium') {
      parts.push('This contract has moderate security risks that should be reviewed before use.');
    } else if (score.riskLevel === 'high') {
      parts.push('This contract has significant security risks. Use with extreme caution.');
    } else {
      parts.push('CRITICAL WARNING: This contract has severe security vulnerabilities. DO NOT INTERACT without thorough review.');
    }

    if (risks.length > 0) {
      const criticalCount = risks.filter(r => r.pattern.severity === 'critical').length;
      const highCount = risks.filter(r => r.pattern.severity === 'high').length;

      if (criticalCount > 0) {
        parts.push(`Found ${criticalCount} critical issue${criticalCount > 1 ? 's' : ''}.`);
      }
      if (highCount > 0) {
        parts.push(`Found ${highCount} high-risk issue${highCount > 1 ? 's' : ''}.`);
      }
    }

    return parts.join(' ');
  }

  /**
   * Generate recommendations based on detected risks
   */
  private generateRecommendations(risks: DetectedRisk[], score: RiskScore): string[] {
    const recommendations: string[] = [];

    // Add specific recommendations from patterns
    for (const risk of risks) {
      if (!recommendations.includes(risk.pattern.recommendation)) {
        recommendations.push(risk.pattern.recommendation);
      }
    }

    // Add general recommendations based on score
    if (score.riskLevel === 'critical' || score.riskLevel === 'high') {
      recommendations.push('Consider a professional security audit before deployment or use');
      recommendations.push('Review all admin functions and access controls thoroughly');
    }

    if (score.breakdown.critical > 0) {
      recommendations.push('Address all critical vulnerabilities immediately');
    }

    recommendations.push('Regularly monitor the contract for suspicious activity');
    recommendations.push('Keep dependencies and libraries up to date');

    return recommendations;
  }

  private getRiskEmoji(level: string): string {
    switch (level) {
      case 'critical': return '🚨';
      case 'high': return '⚠️';
      case 'medium': return '⚡';
      case 'low': return '✅';
      case 'safe': return '🛡️';
      default: return '❓';
    }
  }

  private getSeverityEmoji(severity: string): string {
    switch (severity) {
      case 'critical': return '🔴';
      case 'high': return '🟠';
      case 'medium': return '🟡';
      case 'low': return '🟢';
      case 'info': return 'ℹ️';
      default: return '⚪';
    }
  }

  private getRiskColor(level: string): string {
    switch (level) {
      case 'critical': return '#ff4444';
      case 'high': return '#ff8804';
      case 'medium': return '#ffcc00';
      case 'low': return '#88cc00';
      case 'safe': return '#00cc44';
      default: return '#888888';
    }
  }
}