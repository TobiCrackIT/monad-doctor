import { BytecodeFetcher } from './fetcher';
import { BytecodeAnalyzer } from './analyzer';
import { RiskScorer } from './risk-scorer';
import { ReportGenerator } from './reporter';
import { ContractDoctorBot } from './telegram-bot';

export { BytecodeFetcher, BytecodeAnalyzer, RiskScorer, ReportGenerator, ContractDoctorBot };

export interface AnalysisOptions {
  rpcUrl?: string;
  chain?: string;
}

/**
 * ContractDoctor - Main class for contract security analysis
 */
export class ContractDoctor {
  private fetcher: BytecodeFetcher;
  private analyzer: BytecodeAnalyzer;
  private riskScorer: RiskScorer;
  private reportGenerator: ReportGenerator;

  constructor(options: AnalysisOptions = {}) {
    const rpcUrl = options.rpcUrl || 'https://testnet-rpc.monad.xyz';
    this.fetcher = new BytecodeFetcher(rpcUrl);
    this.analyzer = new BytecodeAnalyzer();
    this.riskScorer = new RiskScorer();
    this.reportGenerator = new ReportGenerator();
  }

  /**
   * Analyze a smart contract
   */
  async analyze(contractAddress: string, chain: string = 'Monad Testnet') {
    // Fetch bytecode
    const bytecodeInfo = await this.fetcher.fetchBytecode(contractAddress);

    // Analyze for risks
    const detectedRisks = this.analyzer.analyze(bytecodeInfo);
    const opcodeRisks = this.analyzer.analyzeOpcodeSequence(bytecodeInfo.bytecode);
    const allRisks = [...detectedRisks, ...opcodeRisks];

    // Calculate risk score
    const score = this.riskScorer.calculateScore(allRisks);

    // Generate report
    const metadata = {
      hasSourceCode: bytecodeInfo.hasSourceCode,
      isVerified: bytecodeInfo.isVerified,
      compilerVersion: bytecodeInfo.compilerVersion,
      optimizationEnabled: bytecodeInfo.optimizationEnabled,
      bytecodeSize: bytecodeInfo.size
    };

    const report = this.reportGenerator.generateReport(
      contractAddress,
      chain,
      allRisks,
      score,
      metadata
    );

    return {
      report,
      bytecodeInfo,
      score,
      isProxy: this.analyzer.isProxy(bytecodeInfo.bytecode),
      tokenStandards: this.analyzer.detectTokenStandard(bytecodeInfo.bytecode)
    };
  }

  /**
   * Get available risk patterns
   */
  getRiskPatterns() {
    return this.analyzer.getPatterns();
  }

  /**
   * Generate HTML report
   */
  generateHtmlReport(report: any): string {
    return this.reportGenerator.generateHtmlReport(report);
  }

  /**
   * Generate Telegram formatted report
   */
  generateTelegramReport(report: any): string {
    return this.reportGenerator.generateTelegramReport(report);
  }
}

// CLI usage
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log(`
🔍 ContractDoctor - Monad Smart Contract Security Analyzer

Usage:
  npm run dev <contract-address>    Analyze a contract
  npm run bot                       Start Telegram bot

Example:
  npm run dev 0x1234...abcd

Environment Variables:
  TELEGRAM_BOT_TOKEN    Required for Telegram bot
  MONAD_RPC_URL         Custom RPC URL (default: testnet-rpc.monad.xyz)
    `);
    return;
  }

  const address = args[0];
  const doctor = new ContractDoctor();

  try {
    console.log(`🔍 Analyzing contract: ${address}`);
    const result = await doctor.analyze(address);

    console.log('\n' + '='.repeat(50));
    console.log('📊 SECURITY REPORT');
    console.log('='.repeat(50));
    console.log(`Contract: ${result.report.contractAddress}`);
    console.log(`Risk Level: ${result.report.riskLevel.toUpperCase()}`);
    console.log(`Security Score: ${result.report.overallScore}/100`);
    console.log(`Bytecode Size: ${result.bytecodeInfo.size} bytes`);
    console.log(`Is Proxy: ${result.isProxy ? 'Yes' : 'No'}`);
    console.log(`Token Standards: ${result.tokenStandards.join(', ') || 'None detected'}`);
    console.log('\nSummary:');
    console.log(result.report.summary);

    if (result.report.detectedRisks.length > 0) {
      console.log('\n⚠️ Detected Issues:');
      result.report.detectedRisks.forEach((risk, i) => {
        console.log(`  ${i + 1}. [${risk.pattern.severity}] ${risk.pattern.name}`);
        console.log(`     ${risk.pattern.description}`);
      });
    }

    if (result.report.recommendations.length > 0) {
      console.log('\n💡 Recommendations:');
      result.report.recommendations.forEach((rec, i) => {
        console.log(`  ${i + 1}. ${rec}`);
      });
    }

    console.log('\n' + '='.repeat(50));

  } catch (error) {
    console.error('❌ Analysis failed:', (error as Error).message);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

export default ContractDoctor;