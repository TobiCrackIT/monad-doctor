import { BytecodeInfo } from './fetcher';
import { RiskPattern, DetectedRisk } from './types';
import * as fs from 'fs';
import * as path from 'path';

export class BytecodeAnalyzer {
  private patterns: RiskPattern[];

  constructor() {
    this.patterns = this.loadPatterns();
  }

  /**
   * Load risk patterns from JSON file
   */
  private loadPatterns(): RiskPattern[] {
    try {
      const patternsPath = path.join(__dirname, '..', 'risks', 'patterns.json');
      const data = JSON.parse(fs.readFileSync(patternsPath, 'utf-8'));
      return data.patterns;
    } catch (error) {
      console.error('Failed to load risk patterns:', error);
      return [];
    }
  }

  /**
   * Analyze bytecode for risk patterns
   */
  analyze(bytecodeInfo: BytecodeInfo): DetectedRisk[] {
    const detected: DetectedRisk[] = [];
    const bytecode = bytecodeInfo.bytecode.toLowerCase();
    const deployedBytecode = bytecodeInfo.deployedBytecode.toLowerCase();

    for (const pattern of this.patterns) {
      const matches = this.checkPattern(pattern, bytecode, deployedBytecode);
      if (matches.length > 0) {
        detected.push({
          pattern,
          confidence: this.calculateConfidence(pattern, matches.length),
          evidence: matches,
          location: `bytecode:${matches[0].substring(0, 10)}...`
        });
      }
    }

    return detected;
  }

  /**
   * Check if a specific pattern exists in bytecode
   */
  private checkPattern(pattern: RiskPattern, bytecode: string, deployedBytecode: string): string[] {
    const matches: string[] = [];

    // Check bytecode signatures
    for (const signature of pattern.bytecodeSignatures) {
      const sig = signature.toLowerCase().replace('0x', '');
      if (bytecode.includes(sig) || deployedBytecode.includes(sig)) {
        matches.push(`Found signature: ${signature}`);
      }
    }

    // Check for opcode patterns in hex (simplified detection)
    if (pattern.opcodePatterns) {
      const opcodeHexMap: { [key: string]: string } = {
        'SELFDESTRUCT': 'ff',
        'selfdestruct': 'ff',
        'DELEGATECALL': 'f4',
        'delegatecall': 'f4',
        'CALL': 'f1',
        'call': 'f1',
        'CALLCODE': 'f2',
        'ORIGIN': '32',
        'origin': '32',
        'TIMESTAMP': '42',
        'timestamp': '42',
        'SSTORE': '55',
        'SLOAD': '54',
        'MSTORE': '52',
        'MLOAD': '51'
      };

      for (const opcode of pattern.opcodePatterns) {
        const hexOpcode = opcodeHexMap[opcode];
        if (hexOpcode && (bytecode.includes(hexOpcode) || deployedBytecode.includes(hexOpcode))) {
          matches.push(`Found opcode: ${opcode}`);
        }
      }
    }

    // Check function signatures (4-byte selectors)
    if (pattern.functionSignatures) {
      for (const funcSig of pattern.functionSignatures) {
        const selector = this.getFunctionSelector(funcSig);
        if (bytecode.includes(selector) || deployedBytecode.includes(selector)) {
          matches.push(`Found function: ${funcSig} (${selector})`);
        }
      }
    }

    return matches;
  }

  /**
   * Calculate 4-byte function selector from signature
   */
  private getFunctionSelector(signature: string): string {
    const crypto = require('crypto');
    const hash = crypto.createHash('sha3-256').update(signature).digest('hex');
    return hash.substring(0, 8);
  }

  /**
   * Calculate confidence level based on number of matches
   */
  private calculateConfidence(pattern: RiskPattern, matchCount: number): number {
    const baseConfidence = 0.5;
    const perMatch = 0.15;
    return Math.min(0.95, baseConfidence + (matchCount * perMatch));
  }

  /**
   * Get all available patterns
   */
  getPatterns(): RiskPattern[] {
    return this.patterns;
  }

  /**
   * Analyze specific opcode sequences for advanced patterns
   */
  analyzeOpcodeSequence(bytecode: string): DetectedRisk[] {
    const risks: DetectedRisk[] = [];
    const cleanBytecode = bytecode.toLowerCase().replace('0x', '');

    // Check for reentrancy pattern: CALL followed by SSTORE without intermediate state checks
    if (this.hasReentrancyPattern(cleanBytecode)) {
      const pattern = this.patterns.find(p => p.id === 'REENTRANCY');
      if (pattern) {
        risks.push({
          pattern,
          confidence: 0.75,
          evidence: ['Potential reentrancy pattern detected: external call before state update'],
          location: 'opcode_sequence'
        });
      }
    }

    // Check for unchecked send pattern
    if (this.hasUncheckedSend(cleanBytecode)) {
      const pattern = this.patterns.find(p => p.id === 'UNCHECKED_CALL');
      if (pattern) {
        risks.push({
          pattern,
          confidence: 0.7,
          evidence: ['Unchecked external call return value'],
          location: 'opcode_sequence'
        });
      }
    }

    return risks;
  }

  /**
   * Detect reentrancy patterns
   */
  private hasReentrancyPattern(bytecode: string): boolean {
    // Simplified: Look for CALL followed by SSTORE in close proximity
    const callIndex = bytecode.indexOf('f1');
    if (callIndex === -1) return false;

    // Check if there's an SSTORE after CALL within reasonable distance
    const afterCall = bytecode.substring(callIndex, Math.min(callIndex + 200, bytecode.length));
    return afterCall.includes('55'); // SSTORE
  }

  /**
   * Detect unchecked external calls
   */
  private hasUncheckedSend(bytecode: string): boolean {
    // Look for CALL without subsequent ISZERO check
    const callIndex = bytecode.indexOf('f1');
    if (callIndex === -1) return false;

    const afterCall = bytecode.substring(callIndex, Math.min(callIndex + 50, bytecode.length));
    // If no ISZERO (15) after CALL, it might be unchecked
    return !afterCall.includes('15');
  }

  /**
   * Check if contract is a proxy
   */
  isProxy(bytecode: string): boolean {
    const lowerBytecode = bytecode.toLowerCase();
    // Common proxy patterns
    const proxyPatterns = [
      '3660008037', // EIP-1167 minimal proxy
      '363d3d373d3d3d363d73', // EIP-1167 pattern
      '5b3d356020', // OpenZeppelin proxy pattern
    ];
    return proxyPatterns.some(pattern => lowerBytecode.includes(pattern));
  }

  /**
   * Detect token standard
   */
  detectTokenStandard(bytecode: string): string[] {
    const standards: string[] = [];
    const lowerBytecode = bytecode.toLowerCase();

    // ERC20: check for transfer, approve, totalSupply selectors
    if (lowerBytecode.includes('a9059cbb') || lowerBytecode.includes('095ea7b3')) {
      standards.push('ERC20');
    }

    // ERC721: check for transferFrom, ownerOf
    if (lowerBytecode.includes('23b872dd') || lowerBytecode.includes('6352211e')) {
      standards.push('ERC721');
    }

    // ERC1155: check for safeTransferFrom
    if (lowerBytecode.includes('f242432a')) {
      standards.push('ERC1155');
    }

    return standards;
  }
}