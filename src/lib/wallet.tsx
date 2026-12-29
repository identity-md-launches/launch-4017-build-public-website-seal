import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getAddress, numberToHex, type Address } from "viem";
import type { ChainConfig } from "./config";

/** Browser wallets only: EIP-6963 discovery, then window.ethereum. No relay, no app ID. */
export type Provider = {
  request(args: { method: string; params?: unknown }): Promise<unknown>;
  on?(event: string, listener: (...args: never[]) => void): void;
  removeListener?(event: string, listener: (...args: never[]) => void): void;
};

export type WalletOption = { id: string; name: string; icon?: string; provider: Provider };
type Account = { address: Address; option: WalletOption };

type Wallet = {
  options: WalletOption[];
  account: Account | null;
  chainId: number | null;
  /** The wallet whose prompt is open, by option id. */
  pending: string | null;
  note: string | null;
  sheetOpen: boolean;
  setSheetOpen(open: boolean): void;
  connect(option: WalletOption): Promise<void>;
  disconnect(): void;
  switchTo(chain: ChainConfig): Promise<void>;
};

const STORED = "seal.wallet";
const WalletContext = createContext<Wallet | null>(null);

export const useWallet = () => {
  const wallet = useContext(WalletContext);
  if (!wallet) throw new Error("useWallet needs WalletProvider");
  return wallet;
};

export const errorCode = (error: unknown): number | undefined => {
  for (let at = error as { code?: unknown; cause?: unknown } | undefined; at; at = at.cause as typeof at)
    if (typeof at.code === "number") return at.code;
  return undefined;
};

const stored = {
  get: () => { try { return localStorage.getItem(STORED); } catch { return null; } },
  set: (id: string) => { try { localStorage.setItem(STORED, id); } catch { /* private mode */ } },
  clear: () => { try { localStorage.removeItem(STORED); } catch { /* private mode */ } },
};

function useWalletOptions(): WalletOption[] {
  const [announced, setAnnounced] = useState<WalletOption[]>([]);
  const [legacy, setLegacy] = useState<Provider | null>(null);
  useEffect(() => {
    const onAnnounce = (event: Event) => {
      const { info, provider } = (event as CustomEvent<{ info: { rdns: string; name: string; icon?: string }; provider: Provider }>).detail;
      const icon = info.icon?.startsWith("data:image/") ? info.icon : undefined;
      setAnnounced((list) =>
        list.some((item) => item.id === info.rdns) ? list : [...list, { id: info.rdns, name: info.name, icon, provider }],
      );
    };
    const readLegacy = () => setLegacy((window as { ethereum?: Provider }).ethereum ?? null);
    addEventListener("eip6963:announceProvider", onAnnounce);
    addEventListener("ethereum#initialized", readLegacy);
    dispatchEvent(new Event("eip6963:requestProvider"));
    readLegacy();
    return () => {
      removeEventListener("eip6963:announceProvider", onAnnounce);
      removeEventListener("ethereum#initialized", readLegacy);
    };
  }, []);
  return useMemo(
    () => (announced.length || !legacy ? announced : [{ id: "browser", name: "Browser wallet", provider: legacy }]),
    [announced, legacy],
  );
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const options = useWalletOptions();
  const [account, setAccount] = useState<Account | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sheetOpen, setSheet] = useState(false);
  const restored = useRef(false);

  const setSheetOpen = useCallback((open: boolean) => {
    setNote(null);
    setSheet(open);
  }, []);

  const accept = useCallback(async (option: WalletOption, accounts: unknown) => {
    const first = Array.isArray(accounts) ? accounts[0] : undefined;
    if (typeof first !== "string") return false;
    setChainId(Number(await option.provider.request({ method: "eth_chainId" })));
    setAccount({ address: getAddress(first), option });
    return true;
  }, []);

  // Restore the last wallet without opening a prompt.
  useEffect(() => {
    const option = restored.current ? undefined : options.find((item) => item.id === stored.get());
    if (!option) return;
    restored.current = true;
    option.provider.request({ method: "eth_accounts" }).then((accounts) => accept(option, accounts)).catch(() => {});
  }, [options, accept]);

  const provider = account?.option.provider;
  useEffect(() => {
    if (!provider?.on) return;
    const onAccounts = (accounts: string[]) =>
      setAccount((now) => (now && accounts[0] ? { ...now, address: getAddress(accounts[0]) } : null));
    const onChain = (id: string) => setChainId(Number(id));
    provider.on("accountsChanged", onAccounts);
    provider.on("chainChanged", onChain);
    return () => {
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, [provider]);

  const connect = useCallback(
    async (option: WalletOption) => {
      setNote(null);
      setPending(option.id);
      restored.current = true;
      try {
        if (!(await accept(option, await option.provider.request({ method: "eth_requestAccounts" }))))
          throw new Error("no account");
        stored.set(option.id);
        setSheet(false);
      } catch (error) {
        const code = errorCode(error);
        setNote(
          code === 4001
            ? "Connection declined in the wallet. Select it to try again."
            : code === -32002
              ? `A request is already open in ${option.name}. Finish it there.`
              : `Unable to connect to ${option.name}. Unlock it and try again.`,
        );
      } finally {
        setPending(null);
      }
    },
    [accept],
  );

  const disconnect = useCallback(() => {
    stored.clear();
    setAccount(null);
    setChainId(null);
    setSheet(false);
  }, []);

  const switchTo = useCallback(
    async (chain: ChainConfig) => {
      if (!provider) return;
      const id = numberToHex(chain.id);
      try {
        await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: id }] });
      } catch (error) {
        if (errorCode(error) !== 4902) throw error;
        await provider.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: id,
            chainName: chain.name,
            nativeCurrency: chain.currency,
            rpcUrls: [chain.rpcUrl],
            ...(chain.explorerUrl ? { blockExplorerUrls: [chain.explorerUrl] } : {}),
          }],
        });
      }
      setChainId(Number(await provider.request({ method: "eth_chainId" })));
    },
    [provider],
  );

  const value = useMemo(
    () => ({ options, account, chainId, pending, note, sheetOpen, setSheetOpen, connect, disconnect, switchTo }),
    [options, account, chainId, pending, note, sheetOpen, setSheetOpen, connect, disconnect, switchTo],
  );
  return <WalletContext value={value}>{children}</WalletContext>;
}
