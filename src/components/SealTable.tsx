import type { ReactNode } from "react";
import { sealedDate, short } from "../lib/format";
import type { SealRecord } from "../lib/registry";
import { offlineReason, useLoad, useSite, useVerdicts } from "../lib/site";
import { ChangedIcon, IntactIcon } from "./Icons";

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><p className="empty-title">{title}</p>{children}</div>;
}

export function LoadError({ children, retry }: { children: ReactNode; retry(): void }) {
  return (
    <div className="empty" role="alert">
      <p>{children}</p>
      <button type="button" className="button" onClick={retry}>Try again</button>
    </div>
  );
}

const name = (seal: SealRecord) => seal.label || `Seal ${seal.id}`;

/** The three newest-first columns under the verification card. */
export function RecentSeals() {
  const { config, registry } = useSite();
  const verdicts = useVerdicts();
  const [page, retry] = useLoad(async () => (registry ? registry.recent(5) : { seals: [], more: false }), [registry]);
  const offline = offlineReason(config);
  const seals = page.state === "ready" ? page.data.seals : [];
  return (
    <section className="panel stack" aria-labelledby="recent">
      <h2 id="recent">Recent seals</h2>
      <table className="seals">
        <thead><tr><th scope="col">Result</th><th scope="col">Creator</th><th scope="col">Status</th></tr></thead>
        <tbody>
          {seals.map((seal) => {
            const verdict = verdicts.get(String(seal.id));
            return (
              <tr key={String(seal.id)}>
                <td className="wrap"><a href={`#/seals/${seal.id}`}>{name(seal)}</a></td>
                <td className="mono" title={seal.creator}>{short(seal.creator)}</td>
                <td data-verdict={verdict}>
                  {verdict === "intact" ? <span className="verdict-tag"><IntactIcon size={16} /> INTACT</span>
                    : verdict === "changed" ? <span className="verdict-tag"><ChangedIcon size={16} /> Changed</span>
                    : <span className="muted">Not checked</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {offline ? <Empty title="No seals yet"><p className="muted">{offline} New seals will be listed here after launch.</p></Empty>
        : page.state === "loading" ? <p className="muted" role="status">Loading seals…</p>
        : page.state === "error" ? <LoadError retry={retry}>Recent seals could not be loaded from the registry.</LoadError>
        : seals.length === 0 ? <Empty title="No seals yet"><a className="button" href="#/create">Create the first seal</a></Empty>
        : <a href="#/seals">Open all seals</a>}
    </section>
  );
}

/** Explicit roles keep the table semantics when narrow screens restyle rows as blocks. */
export function SealList({ seals }: { seals: SealRecord[] }) {
  return (
    <table className="seals wide" role="table">
      <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Number</th><th scope="col" role="columnheader">Result</th><th scope="col" role="columnheader">Creator</th><th scope="col" role="columnheader">Sealed</th><th scope="col" role="columnheader">Hash</th></tr></thead>
      <tbody role="rowgroup">
        {seals.map((seal) => (
          <tr role="row" key={String(seal.id)}>
            <td role="cell"><a href={`#/seals/${seal.id}`} aria-label={`Open seal ${seal.id}`}>#{String(seal.id)}</a></td>
            <td role="cell" data-label="Result" className="wrap">{seal.label || <span className="muted">No label</span>}</td>
            <td role="cell" data-label="Creator" className="mono" title={seal.creator}>{short(seal.creator)}</td>
            <td role="cell" data-label="Sealed">{sealedDate(seal.sealedAt)}</td>
            <td role="cell" data-label="Hash" className="mono" title={seal.hash}>{short(seal.hash)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
