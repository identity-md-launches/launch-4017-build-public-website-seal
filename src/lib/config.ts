import { getAddress, isAddress, zeroAddress, type Address } from "viem";

/** Links the requester supplied. Everything that is not known yet lives in public/seal.config.json. */
export const X_URL = "https://x.com/sealonimd";
export const DEFAULT_TRADE_URL = "https://imd.fun";

export type ChainConfig = {
  id: number;
  name: string;
  rpcUrl: string;
  explorerUrl: string | null;
  currency: { name: string; symbol: string; decimals: number };
};

export type RegistryConfig = { address: Address; deployBlock: bigint; chain: ChainConfig };

export type SiteConfig = {
  tokenAddress: Address | null;
  tokenPageUrl: string | null;
  chain: ChainConfig | null;
  /** Null until both the registry address and its chain are supplied. */
  registry: RegistryConfig | null;
  /** Why a supplied value was refused. Shown instead of guessing. */
  problem: string | null;
};

const EMPTY: SiteConfig = { tokenAddress: null, tokenPageUrl: null, chain: null, registry: null, problem: null };

class ConfigError extends Error {}

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

function address(value: unknown, name: string): Address | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !isAddress(value) || getAddress(value) === zeroAddress)
    throw new ConfigError(`${name} is not a valid address`);
  return getAddress(value);
}

function url(value: unknown, name: string): string | null {
  if (value === null || value === undefined || value === "") return null;
  try {
    const parsed = new URL(String(value));
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.href.replace(/\/$/, "");
  } catch {
    /* reported below */
  }
  throw new ConfigError(`${name} is not a valid URL`);
}

function chain(value: unknown): ChainConfig | null {
  if (value === null || value === undefined) return null;
  const raw = record(value);
  const rpcUrl = url(raw.rpcUrl, "chain.rpcUrl");
  if (!Number.isSafeInteger(raw.id) || (raw.id as number) <= 0) throw new ConfigError("chain.id is not a valid chain ID");
  if (typeof raw.name !== "string" || !raw.name) throw new ConfigError("chain.name is missing");
  if (!rpcUrl) throw new ConfigError("chain.rpcUrl is missing");
  const currency = record(raw.currency);
  return {
    id: raw.id as number,
    name: raw.name,
    rpcUrl,
    explorerUrl: url(raw.explorerUrl, "chain.explorerUrl"),
    currency: {
      name: typeof currency.name === "string" ? currency.name : "Ether",
      symbol: typeof currency.symbol === "string" ? currency.symbol : "ETH",
      decimals: typeof currency.decimals === "number" ? currency.decimals : 18,
    },
  };
}

/** Turns seal.config.json into a checked config. A bad value is reported, never shown as an address. */
export function parseConfig(input: unknown): SiteConfig {
  try {
    const raw = record(input);
    const token = record(raw.token);
    const registry = record(raw.registry);
    const chainConfig = chain(raw.chain);
    const registryAddress = address(registry.address, "registry.address");
    if (registryAddress && !chainConfig) throw new ConfigError("registry.address is set but chain is missing");
    const deployBlock = registry.deployBlock ?? 0;
    if (!Number.isSafeInteger(deployBlock) || (deployBlock as number) < 0)
      throw new ConfigError("registry.deployBlock is not a block number");
    return {
      tokenAddress: address(token.address, "token.address"),
      tokenPageUrl: url(token.pageUrl, "token.pageUrl"),
      chain: chainConfig,
      registry:
        registryAddress && chainConfig
          ? { address: registryAddress, chain: chainConfig, deployBlock: BigInt(deployBlock as number) }
          : null,
      problem: null,
    };
  } catch (error) {
    if (error instanceof ConfigError) return { ...EMPTY, problem: error.message };
    throw error;
  }
}

/** Read at start-up so the requester can fill in the addresses without a rebuild. */
export async function loadConfig(): Promise<SiteConfig> {
  try {
    const response = await fetch(new URL("seal.config.json", document.baseURI), { cache: "no-cache" });
    if (!response.ok) throw new Error(String(response.status));
    return parseConfig(await response.json());
  } catch {
    return { ...EMPTY, problem: "seal.config.json could not be loaded" };
  }
}
