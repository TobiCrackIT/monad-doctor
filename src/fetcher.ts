import { ethers } from 'ethers';

export interface BytecodeInfo {
  bytecode: string;
  deployedBytecode: string;
  creationBytecode?: string;
  size: number;
  hasSourceCode: boolean;
  isVerified: boolean;
  compilerVersion?: string;
  optimizationEnabled?: boolean;
}

export class BytecodeFetcher {
  private provider: ethers.JsonRpcProvider;
  private cache: Map<string, BytecodeInfo>;

  constructor(rpcUrl: string = 'https://testnet-rpc.monad.xyz') {
    this.provider = new ethers.JsonRpcProvider(rpcUrl);
    this.cache = new Map();
  }

  /**
   * Fetch bytecode for a contract address
   */
  async fetchBytecode(address: string): Promise<BytecodeInfo> {
    // Normalize address
    const normalizedAddress = ethers.getAddress(address.toLowerCase());

    // Check cache
    if (this.cache.has(normalizedAddress)) {
      return this.cache.get(normalizedAddress)!;
    }

    try {
      // Fetch code at address
      const code = await this.provider.getCode(normalizedAddress);

      if (code === '0x' || code.length <= 2) {
        throw new Error('No bytecode found at address. Is this a contract?');
      }

      const bytecodeInfo: BytecodeInfo = {
        bytecode: code,
        deployedBytecode: code,
        size: (code.length - 2) / 2, // Remove 0x prefix and convert hex to bytes
        hasSourceCode: false,
        isVerified: false,
      };

      // Try to get additional info from trace or debug
      try {
        const trace = await this.provider.send('debug_traceTransaction', [
          normalizedAddress,
          { tracer: 'callTracer' }
        ]);
        if (trace) {
          bytecodeInfo.creationBytecode = trace.code;
        }
      } catch (e) {
        // Debug trace not available, that's fine
      }

      // Cache result
      this.cache.set(normalizedAddress, bytecodeInfo);

      return bytecodeInfo;
    } catch (error) {
      throw new Error(`Failed to fetch bytecode: ${(error as Error).message}`);
    }
  }

  /**
   * Check if address is a contract
   */
  async isContract(address: string): Promise<boolean> {
    try {
      const code = await this.provider.getCode(ethers.getAddress(address.toLowerCase()));
      return code.length > 2;
    } catch {
      return false;
    }
  }

  /**
   * Get contract balance
   */
  async getBalance(address: string): Promise<string> {
    const balance = await this.provider.getBalance(ethers.getAddress(address.toLowerCase()));
    return ethers.formatEther(balance);
  }

  /**
   * Get transaction count
   */
  async getTransactionCount(address: string): Promise<number> {
    return await this.provider.getTransactionCount(ethers.getAddress(address.toLowerCase()));
  }

  /**
   * Get provider instance
   */
  getProvider(): ethers.JsonRpcProvider {
    return this.provider;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}