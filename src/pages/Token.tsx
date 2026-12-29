import { useState } from "react";
import { Stamp } from "../components/Stamp";
import { DEFAULT_TRADE_URL } from "../lib/config";
import { useSite } from "../lib/site";

export function Token() {
  const { config } = useSite();
  const explorer = config.chain?.explorerUrl ?? null;
  return (
    <>
      <div className="page-head">
        <h1 tabIndex={-1}>Token</h1>
        <p className="lede">Verification is free. You do not need to hold $SEAL to create, view or check a seal.</p>
      </div>
      <section className="panel token" aria-label="Token details">
        <Stamp size={176} title="Seal logo" />
        <div className="stack">
          <dl className="facts">
            <div><dt>Name</dt><dd>Seal</dd></div>
            <div><dt>Ticker</dt><dd>$SEAL</dd></div>
            <div><dt>Token CA</dt><dd><AddressOrTba value={config.tokenAddress} explorer={explorer} name="token address" /></dd></div>
            <div><dt>Seal registry</dt><dd><AddressOrTba value={config.registry?.address ?? null} explorer={explorer} name="registry address" /></dd></div>
            {config.chain && <div><dt>Network</dt><dd>{config.chain.name}</dd></div>}
          </dl>
          {config.problem && <p className="error">An address in the site settings was refused: {config.problem}.</p>}
          <p><a className="button primary" href={config.tokenPageUrl ?? DEFAULT_TRADE_URL} target="_blank" rel="noreferrer">Trade on IMD</a></p>
          {!config.tokenAddress && !config.problem && (
            <p className="muted">The official address is not published yet. Until it appears on this page, treat any address you find elsewhere as unofficial.</p>
          )}
        </div>
      </section>
    </>
  );
}

function AddressOrTba({ value, explorer, name }: { value: string | null; explorer: string | null; name: string }) {
  const [note, setNote] = useState("");
  if (!value) return <>TBA</>;
  return (
    <span className="address">
      <span className="mono value">{value}</span>
      <button type="button" className="text-button" aria-label={`Copy ${name}`} onClick={() =>
        navigator.clipboard.writeText(value).then(() => setNote("Copied"), () => setNote("Select the address to copy it"))}>Copy</button>
      {explorer && <a href={`${explorer}/address/${value}`} target="_blank" rel="noreferrer">Explorer<span className="sr-only"> page for the {name}</span></a>}
      <span role="status" className="muted small">{note}</span>
    </span>
  );
}
