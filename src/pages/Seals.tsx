import { useState } from "react";
import { Empty, LoadError, SealList } from "../components/SealTable";
import type { Registry, SealRecord } from "../lib/registry";
import { offlineReason, useLoad, useSite } from "../lib/site";

const PAGE = 20;

export function Seals() {
  const { config, registry } = useSite();
  const offline = offlineReason(config);
  return (
    <>
      <div className="page-head">
        <h1 tabIndex={-1}>Seals</h1>
        <p className="lede">Every seal in the registry, newest first. Open one to check your copy against it.</p>
      </div>
      <section className="panel stack" aria-label="Seals from the registry">
        {registry ? <LiveSeals registry={registry} /> : (
          <Empty title="No seals to show">
            <p className="muted">{offline} This list fills from the registry after launch.</p>
            <a className="button" href="#/create">See how sealing works</a>
          </Empty>
        )}
      </section>
    </>
  );
}

function LiveSeals({ registry }: { registry: Registry }) {
  const [first, retry] = useLoad(() => registry.recent(PAGE), [registry]);
  const [older, setOlder] = useState<{ seals: SealRecord[]; more: boolean } | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  if (first.state === "loading") return <p className="muted" role="status">Loading seals…</p>;
  if (first.state === "error") return <LoadError retry={retry}>The registry could not be read, so no seals are shown.</LoadError>;
  const seals = [...first.data.seals, ...(older?.seals ?? [])];
  const more = older ? older.more : first.data.more;
  if (!seals.length)
    return <Empty title="No seals yet"><a className="button" href="#/create">Create the first seal</a></Empty>;
  return (
    <>
      <SealList seals={seals} />
      {more && (
        <button type="button" className="button" disabled={state === "loading"} onClick={async () => {
          setState("loading");
          try {
            const next = await registry.recent(PAGE, seals[seals.length - 1]!.id);
            setOlder((now) => ({ seals: [...(now?.seals ?? []), ...next.seals], more: next.more }));
            setState("idle");
          } catch {
            setState("error");
          }
        }}>
          {state === "loading" ? "Loading…" : "Show older seals"}
        </button>
      )}
      <p role="status" className="error">{state === "error" ? "Older seals could not be loaded. Try again." : ""}</p>
    </>
  );
}
