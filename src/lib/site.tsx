import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { SiteConfig } from "./config";
import { Registry } from "./registry";

type Site = { config: SiteConfig; registry: Registry | null };
const SiteContext = createContext<Site | null>(null);

export function SiteProvider({ config, children }: { config: SiteConfig; children: ReactNode }) {
  const value = useMemo(() => ({ config, registry: config.registry && new Registry(config.registry) }), [config]);
  return <SiteContext value={value}>{children}</SiteContext>;
}

export const useSite = () => {
  const site = useContext(SiteContext);
  if (!site) throw new Error("useSite needs SiteProvider");
  return site;
};

/** Hash routes: a static host has no server to rewrite paths. */
export type Route =
  | { page: "verify" }
  | { page: "create" }
  | { page: "seals" }
  | { page: "seal"; id: bigint }
  | { page: "token" }
  | { page: "missing" };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, "").replace(/\/$/, "");
  if (path === "" || path === "verify") return { page: "verify" };
  if (path === "create" || path === "seals" || path === "token") return { page: path };
  const seal = /^seals\/(\d{1,30})$/.exec(path);
  return seal ? { page: "seal", id: BigInt(seal[1]!) } : { page: "missing" };
}

const onHash = (notify: () => void) => {
  addEventListener("hashchange", notify);
  return () => removeEventListener("hashchange", notify);
};
export const useHash = () => useSyncExternalStore(onHash, () => location.hash);

/** Outcomes of checks made during this visit, so a list row can show one. Never persisted. */
const verdicts = new Map<string, "intact" | "changed">();
const listeners = new Set<() => void>();
let snapshot: ReadonlyMap<string, "intact" | "changed"> = new Map();
export function rememberVerdict(id: bigint, verdict: "intact" | "changed" | null) {
  if (verdict) verdicts.set(String(id), verdict);
  else verdicts.delete(String(id));
  snapshot = new Map(verdicts);
  listeners.forEach((notify) => notify());
}
export const useVerdicts = () =>
  useSyncExternalStore((notify) => (listeners.add(notify), () => listeners.delete(notify)), () => snapshot);

export type Loaded<T> = { state: "loading" } | { state: "error"; error: unknown } | { state: "ready"; data: T };

export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): [Loaded<T>, () => void] {
  const [result, setResult] = useState<Loaded<T>>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setResult({ state: "loading" });
    load().then(
      (data) => current && setResult({ state: "ready", data }),
      (error) => current && setResult({ state: "error", error }),
    );
    return () => void (current = false);
  }, [...deps, attempt]);
  return [result, () => setAttempt((n) => n + 1)];
}

/** One sentence for why the registry cannot be used, or null when it is live. */
export const offlineReason = ({ registry, problem }: SiteConfig) =>
  problem
    ? `The registry settings cannot be used: ${problem}.`
    : registry
      ? null
      : "The seal registry is not live yet.";
