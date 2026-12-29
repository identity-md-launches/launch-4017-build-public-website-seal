import {
  createPublicClient,
  defineChain,
  http,
  keccak256,
  parseAbi,
  parseEventLogs,
  toBytes,
  zeroAddress,
  type Address,
  type Chain,
  type Hex,
  type PublicClient,
  type TransactionReceipt,
} from "viem";
import type { ChainConfig, RegistryConfig } from "./config";
import { sealHash } from "./hash";

/**
 * The registry interface this site expects. The registry is not deployed, so this is a proposal.
 * If the deployed contract differs, this file is the only one that has to change. See README.md.
 */
export const registryAbi = parseAbi([
  "event Sealed(uint256 indexed id, address indexed creator, bytes32 indexed hash, uint64 sealedAt, string label)",
  "function seal(bytes32 inputHash, bytes32 outputHash, string label) returns (uint256 id)",
  "function sealCount() view returns (uint256)",
  "function getSeal(uint256 id) view returns (bytes32 hash, address creator, uint64 sealedAt, string label)",
  "function sealIdByHash(bytes32 hash) view returns (uint256)",
  "function computeHash(bytes32 inputHash, bytes32 outputHash, address creator) view returns (bytes32)",
]);

export type SealRecord = { id: bigint; hash: Hex; creator: Address; sealedAt: number; label: string };
export type Lookup = { by: "id"; id: bigint } | { by: "hash"; hash: Hex };

export class SealNotFound extends Error {}
export class HashMethodMismatch extends Error {}

/** What a check needs from the registry. All of it is a read. */
export interface RegistryReader {
  find(lookup: Lookup): Promise<SealRecord>;
  /** Throws unless the deployed contract hashes a fixed example the way this site does. */
  confirmMethod(): Promise<void>;
}

export const toViemChain = (chain: ChainConfig): Chain =>
  defineChain({
    id: chain.id,
    name: chain.name,
    nativeCurrency: chain.currency,
    rpcUrls: { default: { http: [chain.rpcUrl] } },
    ...(chain.explorerUrl ? { blockExplorers: { default: { name: "Explorer", url: chain.explorerUrl } } } : {}),
  });

export class Registry implements RegistryReader {
  readonly client: PublicClient;
  readonly chain: Chain;
  private confirmed: Promise<void> | null = null;

  constructor(readonly config: RegistryConfig) {
    this.chain = toViemChain(config.chain);
    this.client = createPublicClient({
      chain: this.chain,
      transport: http(config.chain.rpcUrl, { batch: true, retryCount: 1, timeout: 15_000 }),
    });
  }

  private get contract() {
    return { address: this.config.address, abi: registryAbi } as const;
  }

  count(): Promise<bigint> {
    return this.client.readContract({ ...this.contract, functionName: "sealCount" });
  }

  private async read(id: bigint): Promise<SealRecord> {
    const [hash, creator, sealedAt, label] = await this.client.readContract({
      ...this.contract,
      functionName: "getSeal",
      args: [id],
    });
    if (creator === zeroAddress) throw new SealNotFound();
    return { id, hash, creator, sealedAt: Number(sealedAt), label };
  }

  async find(lookup: Lookup): Promise<SealRecord> {
    if (lookup.by === "id") {
      const count = await this.count();
      if (lookup.id < 1n || lookup.id > count) throw new SealNotFound();
      return this.read(lookup.id);
    }
    // The typed hash only finds the entry. The stored hash always comes from the contract.
    const id = await this.client.readContract({
      ...this.contract,
      functionName: "sealIdByHash",
      args: [lookup.hash],
    });
    if (id === 0n) throw new SealNotFound();
    return this.read(id);
  }

  /** Newest first. Pass the lowest number already shown to load the next page. */
  async recent(limit: number, before?: bigint): Promise<{ seals: SealRecord[]; more: boolean }> {
    const top = before === undefined ? await this.count() : before - 1n;
    const ids: bigint[] = [];
    for (let id = top; id >= 1n && ids.length < limit; id--) ids.push(id);
    const seals = await Promise.all(ids.map((id) => this.read(id)));
    return { seals, more: ids.length > 0 && ids[ids.length - 1]! > 1n };
  }

  confirmMethod(): Promise<void> {
    this.confirmed ??= this.compareMethod().catch((error) => {
      this.confirmed = null;
      throw error;
    });
    return this.confirmed;
  }

  private async compareMethod() {
    // A fixed example, so nothing about the visitor's files is sent while checking.
    const input = keccak256(toBytes("seal method check: input"));
    const output = keccak256(toBytes("seal method check: output"));
    const creator = this.config.address;
    const [chainId, onchain] = await Promise.all([
      this.client.getChainId(),
      this.client.readContract({ ...this.contract, functionName: "computeHash", args: [input, output, creator] }),
    ]);
    if (chainId !== this.config.chain.id) throw new Error(`RPC answered for chain ${chainId}`);
    if (onchain !== sealHash(input, output, creator)) throw new HashMethodMismatch();
  }

  /** The transaction that created a seal, or null when the node cannot answer. It is only a link. */
  async transactionOf(id: bigint): Promise<Hex | null> {
    try {
      const logs = await this.client.getContractEvents({
        ...this.contract,
        eventName: "Sealed",
        args: { id },
        fromBlock: this.config.deployBlock,
        strict: true,
      });
      return logs[0]?.transactionHash ?? null;
    } catch {
      return null;
    }
  }

  sealedIn(receipt: TransactionReceipt): { id: bigint; hash: Hex } | null {
    const own = receipt.logs.filter((log) => log.address.toLowerCase() === this.config.address.toLowerCase());
    const [event] = parseEventLogs({ abi: registryAbi, eventName: "Sealed", logs: own });
    return event ? { id: event.args.id, hash: event.args.hash } : null;
  }
}
