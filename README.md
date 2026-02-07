# 🔍 ContractDoctor

A Monad smart contract security analyzer that detects common vulnerabilities and provides detailed security reports.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)
![Node](https://img.shields.io/badge/Node.js-18+-green.svg)

## Features

- 🔍 **Bytecode Analysis** - Deep inspection of contract bytecode
- 🚨 **Risk Detection** - Identifies critical vulnerabilities
- 📊 **Security Scoring** - 0-100 safety score with detailed breakdown
- 🤖 **Telegram Bot** - Analyze contracts via Telegram
- ⚡ **Fast Results** - Powered by Monad RPC

## Detected Vulnerabilities

| Severity | Patterns |
|----------|----------|
| 🚨 Critical | Self-destruct, Unrestricted mint, Reentrancy |
| ⚠️ High | Delegate call, tx.origin auth, Hidden owner |
| ⚡ Medium | Unchecked calls, Upgradeability, Timestamp dependence |
| ✅ Low | Pausable, Blacklist, Owner privileges |
| ℹ️ Info | Assembly usage, Fallback functions |

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- Telegram Bot Token (for bot functionality)
- Monad RPC access (default: testnet)

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/contract-doctor.git
cd contract-doctor

# Install dependencies
npm install

# Build the project
npm run build
```

### Configuration

Create a `.env` file in the project root:

```env
# Telegram Bot Token (get from @BotFather)
TELEGRAM_BOT_TOKEN=your_bot_token_here

# Monad RPC URL (optional, defaults to testnet)
MONAD_RPC_URL=https://testnet-rpc.monad.xyz
```

### Usage

#### CLI Analysis

```bash
# Analyze a contract
npm run dev 0x1234...abcd

# Or use the compiled version
npm start 0x1234...abcd
```

#### Telegram Bot

```bash
# Start the bot
npm run bot

# Or
node dist/telegram-bot.js
```

Once running, users can:
- Send `/start` to get started
- Send any contract address to analyze
- Use `/analyze <address>` for detailed analysis
- Use `/help` for instructions

#### Programmatic Usage

```typescript
import { ContractDoctor } from 'contract-doctor';

const doctor = new ContractDoctor({
  rpcUrl: 'https://testnet-rpc.monad.xyz'
});

// Analyze a contract
const result = await doctor.analyze('0x1234...abcd');

console.log('Score:', result.report.overallScore);
console.log('Risks:', result.report.detectedRisks);
```

## Project Structure

```
contract-doctor/
├── src/
│   ├── index.ts           # Main entry & ContractDoctor class
│   ├── fetcher.ts         # Monad RPC bytecode fetching
│   ├── analyzer.ts        # Bytecode pattern analysis
│   ├── risk-scorer.ts     # Risk scoring algorithm
│   ├── reporter.ts        # Report generation (HTML, JSON, Telegram)
│   ├── telegram-bot.ts    # Telegram bot implementation
│   └── types.ts           # TypeScript type definitions
├── demo/
│   └── index.html         # Interactive demo page
├── risks/
│   └── patterns.json      # Risk pattern database
├── db/
│   └── cache.json         # Analysis cache
├── package.json
├── tsconfig.json
└── README.md
```

## Risk Patterns

The analyzer detects the following patterns:

### Critical
- **SELFDESTRUCT** - Contract can be destroyed
- **UNRESTRICTED_MINT** - Anyone can mint tokens
- **REENTRANCY** - External calls before state updates

### High
- **DELEGATECALL** - Dangerous delegate call usage
- **TX_ORIGIN** - Using tx.origin for authentication
- **HIDDEN_OWNER** - Hidden admin privileges

### Medium
- **UNCHECKED_CALL** - Unchecked return values
- **UPGRADEABLE** - Upgradeable contract logic
- **BLOCK_TIMESTAMP** - Timestamp dependence

### Low/Info
- **PAUSABLE** - Contract can be paused
- **BLACKLIST** - Address blacklisting
- **ASSEMBLY_CODE** - Inline assembly usage

## Demo Page

Open `demo/index.html` in your browser to see sample security reports and interact with the analyzer UI.

## API Reference

### ContractDoctor

Main class for contract analysis.

```typescript
class ContractDoctor {
  constructor(options?: AnalysisOptions)
  
  analyze(contractAddress: string, chain?: string): Promise<AnalysisResult>
  getRiskPatterns(): RiskPattern[]
  generateHtmlReport(report: SecurityReport): string
  generateTelegramReport(report: SecurityReport): string
}
```

### BytecodeFetcher

Fetches and caches contract bytecode.

```typescript
class BytecodeFetcher {
  fetchBytecode(address: string): Promise<BytecodeInfo>
  isContract(address: string): Promise<boolean>
  getBalance(address: string): Promise<string>
}
```

### BytecodeAnalyzer

Analyzes bytecode for risk patterns.

```typescript
class BytecodeAnalyzer {
  analyze(bytecodeInfo: BytecodeInfo): DetectedRisk[]
  isProxy(bytecode: string): boolean
  detectTokenStandard(bytecode: string): string[]
}
```

## Security Considerations

⚠️ **Important Notes:**

1. This tool provides automated analysis based on bytecode patterns
2. It may not detect all vulnerabilities
3. Always get a professional audit for critical contracts
4. The tool cannot guarantee contract safety
5. False positives and false negatives are possible

## Development

```bash
# Run in development mode
npm run dev

# Type checking
npm run typecheck

# Build for production
npm run build

# Run linter
npm run lint
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing`)
5. Open a Pull Request

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Support

- 📧 Email: support@contractdoctor.io
- 💬 Telegram: @ContractDoctorBot
- 🐛 Issues: [GitHub Issues](https://github.com/yourusername/contract-doctor/issues)

## Roadmap

- [ ] Monad mainnet support
- [ ] AI-powered vulnerability detection
- [ ] Integration with verification APIs
- [ ] Historical analysis tracking
- [ ] Alert system for deployed contracts
- [ ] Multi-chain support

---

<p align="center">Built with ❤️ for the Monad ecosystem</p>