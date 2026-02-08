import TelegramBot from 'node-telegram-bot-api';
import { BytecodeFetcher } from './fetcher';
import { BytecodeAnalyzer } from './analyzer';
import { RiskScorer } from './risk-scorer';
import { ReportGenerator } from './reporter';
import { ethers } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

interface CacheEntry {
  address: string;
  report: any;
  timestamp: number;
}

export class ContractDoctorBot {
  private bot: TelegramBot;
  private fetcher: BytecodeFetcher;
  private analyzer: BytecodeAnalyzer;
  private riskScorer: RiskScorer;
  private reportGenerator: ReportGenerator;
  private cache: Map<string, CacheEntry>;
  private cacheFile: string;
  private readonly CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  constructor(token: string, rpcUrl: string = 'https://testnet-rpc.monad.xyz') {
    this.bot = new TelegramBot(token, { polling: true });
    this.fetcher = new BytecodeFetcher(rpcUrl);
    this.analyzer = new BytecodeAnalyzer();
    this.riskScorer = new RiskScorer();
    this.reportGenerator = new ReportGenerator();
    this.cache = new Map();
    this.cacheFile = path.join(__dirname, '..', 'db', 'cache.json');

    this.loadCache();
    this.setupHandlers();
  }

  /**
   * Setup message handlers
   */
  private setupHandlers(): void {
    // Start command
    this.bot.onText(/\/start/, (msg) => {
      this.handleStart(msg);
    });

    // Help command
    this.bot.onText(/\/help/, (msg) => {
      this.handleHelp(msg);
    });

    // Analyze command
    this.bot.onText(/\/analyze (.+)/, (msg, match) => {
      if (match && match[1]) {
        this.handleAnalyze(msg, match[1].trim());
      }
    });

    // Handle text messages (contract addresses)
    this.bot.on('message', (msg) => {
      if (msg.text && !msg.text.startsWith('/')) {
        this.handleMessage(msg);
      }
    });

    console.log('🤖 ContractDoctor bot is running...');
  }

  /**
   * Handle /start command
   */
  private handleStart(msg: TelegramBot.Message): void {
    const chatId = msg.chat.id;
    const welcomeMessage = `
🔍 *Welcome to ContractDoctor!*

I'm your Monad smart contract security analyzer. I can help you identify potential security risks in smart contracts.

*How to use:*
• Send me a contract address to analyze
• Use /analyze <address> for detailed analysis
• Use /help for more information

*Features:*
✅ Bytecode analysis
✅ Risk pattern detection
✅ Security scoring (0-100)
✅ Detailed recommendations

Let's keep the Monad ecosystem secure! 🔒
    `;

    this.bot.sendMessage(chatId, welcomeMessage, { parse_mode: 'Markdown' });
  }

  /**
   * Handle /help command
   */
  private handleHelp(msg: TelegramBot.Message): void {
    const chatId = msg.chat.id;
    const helpMessage = `
🔍 *ContractDoctor Help*

*Commands:*
/start - Start the bot
/help - Show this help message
/analyze <address> - Analyze a specific contract

*What I detect:*
🚨 Self-destruct functions
🚨 Unrestricted mint
🚨 Reentrancy vulnerabilities
⚠️ Delegate call usage
⚠️ Admin privileges
⚠️ Upgradeability risks
✅ Pausable contracts
✅ Blacklist functionality

*Supported Networks:*
• Monad Testnet
• Monad Mainnet (coming soon)

*Note:* Analysis is based on bytecode patterns and may not catch all vulnerabilities. Always get a professional audit for critical contracts.
    `;

    this.bot.sendMessage(chatId, helpMessage, { parse_mode: 'Markdown' });
  }

  /**
   * Handle direct messages (potential contract addresses)
   */
  private async handleMessage(msg: TelegramBot.Message): Promise<void> {
    const chatId = msg.chat.id;
    const text = msg.text || '';

    // Check if it looks like an Ethereum address
    if (this.isAddress(text)) {
      await this.analyzeContract(chatId, text);
    } else {
      this.bot.sendMessage(chatId, `
❓ I didn't recognize that as a contract address.

Please send a valid Ethereum address (0x...) or use /analyze <address>
      `);
    }
  }

  /**
   * Handle /analyze command
   */
  private async handleAnalyze(msg: TelegramBot.Message, address: string): Promise<void> {
    const chatId = msg.chat.id;
    await this.analyzeContract(chatId, address);
  }

  /**
   * Analyze a contract and send report
   */
  private async analyzeContract(chatId: number, address: string): Promise<void> {
    // Show typing indicator
    this.bot.sendChatAction(chatId, 'typing');

    // Normalize address
    let normalizedAddress: string;
    try {
      normalizedAddress = ethers.getAddress(address.toLowerCase());
    } catch (e) {
      this.bot.sendMessage(chatId, '❌ Invalid address format. Please provide a valid Ethereum address.');
      return;
    }

    // Check cache
    const cached = this.getCachedReport(normalizedAddress);
    if (cached) {
      this.bot.sendMessage(chatId, '📋 Using cached analysis (24h cache)', { parse_mode: 'Markdown' });
      const telegramReport = this.reportGenerator.generateTelegramReport(cached.report);
      this.bot.sendMessage(chatId, telegramReport, { parse_mode: 'Markdown' });
      return;
    }

    // Check if it's actually a contract
    const isContract = await this.fetcher.isContract(normalizedAddress);
    if (!isContract) {
      this.bot.sendMessage(chatId, '❌ No contract found at this address. Please check the address and try again.');
      return;
    }

    // Send processing message
    const processingMsg = await this.bot.sendMessage(chatId, '🔍 Analyzing contract... This may take a few seconds.');

    try {
      // Fetch bytecode
      const bytecodeInfo = await this.fetcher.fetchBytecode(normalizedAddress);

      // Analyze
      const detectedRisks = this.analyzer.analyze(bytecodeInfo);
      const opcodeRisks = this.analyzer.analyzeOpcodeSequence(bytecodeInfo.bytecode);
      const allRisks = [...detectedRisks, ...opcodeRisks];

      // Score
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
        normalizedAddress,
        'Monad Testnet',
        allRisks,
        score,
        metadata
      );

      // Cache the report
      this.cacheReport(normalizedAddress, report);

      // Generate and send Telegram report
      const telegramReport = this.reportGenerator.generateTelegramReport(report);

      // Delete processing message
      await this.bot.deleteMessage(chatId, processingMsg.message_id);

      // Send report
      await this.bot.sendMessage(chatId, telegramReport, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });

      // If critical risks, send additional warning
      if (score.riskLevel === 'critical') {
        await this.bot.sendMessage(chatId, `
⚠️ *CRITICAL WARNING*

This contract has severe security vulnerabilities. 

*DO NOT:*
• Send funds to this contract
• Approve token spending
• Interact without thorough review

Please consult a security professional before proceeding.
        `, { parse_mode: 'Markdown' });
      }

    } catch (error) {
      await this.bot.deleteMessage(chatId, processingMsg.message_id);
      this.bot.sendMessage(chatId, `❌ Analysis failed: ${(error as Error).message}`);
    }
  }

  /**
   * Check if text is a valid Ethereum address
   */
  private isAddress(text: string): boolean {
    try {
      ethers.getAddress(text.toLowerCase());
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get cached report if valid
   */
  private getCachedReport(address: string): CacheEntry | null {
    const entry = this.cache.get(address.toLowerCase());
    if (entry && Date.now() - entry.timestamp < this.CACHE_TTL) {
      return entry;
    }
    return null;
  }

  /**
   * Cache a report
   */
  private cacheReport(address: string, report: any): void {
    this.cache.set(address.toLowerCase(), {
      address,
      report,
      timestamp: Date.now()
    });
    this.saveCache();
  }

  /**
   * Load cache from file
   */
  private loadCache(): void {
    try {
      if (fs.existsSync(this.cacheFile)) {
        const data = JSON.parse(fs.readFileSync(this.cacheFile, 'utf-8'));
        for (const [key, value] of Object.entries(data)) {
          this.cache.set(key, value as CacheEntry);
        }
        console.log(`📦 Loaded ${this.cache.size} cached reports`);
      }
    } catch (error) {
      console.error('Failed to load cache:', error);
    }
  }

  /**
   * Save cache to file
   */
  private saveCache(): void {
    try {
      const data: { [key: string]: CacheEntry } = {};
      this.cache.forEach((value, key) => {
        data[key] = value;
      });
      fs.writeFileSync(this.cacheFile, JSON.stringify(data, null, 2));
    } catch (error) {
      console.error('Failed to save cache:', error);
    }
  }

  /**
   * Start the bot
   */
  start(): void {
    console.log('✅ Bot started successfully');
  }

  /**
   * Stop the bot
   */
  stop(): void {
    this.bot.stopPolling();
    console.log('🛑 Bot stopped');
  }
}

// Main execution
if (require.main === module) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const rpcUrl = process.env.MONAD_RPC_URL || 'https://testnet-rpc.monad.xyz';

  if (!token) {
    console.error('❌ TELEGRAM_BOT_TOKEN environment variable is required');
    process.exit(1);
  }

  console.log('🚀 Starting ContractDoctor Telegram Bot...');
  console.log(`📡 RPC URL: ${rpcUrl}`);

  const bot = new ContractDoctorBot(token, rpcUrl);
  bot.start();

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down bot...');
    bot.stop();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\n🛑 Shutting down bot...');
    bot.stop();
    process.exit(0);
  });
}