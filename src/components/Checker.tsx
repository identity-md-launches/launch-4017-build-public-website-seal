import { useEffect, useId, useRef, useState } from "react";
import { parseLookup, runCheck, type CheckResult } from "../lib/check";
import { sealedDate } from "../lib/format";
import type { Source } from "../lib/hash";
import type { Lookup, SealRecord } from "../lib/registry";
import { offlineReason, rememberVerdict, useSite } from "../lib/site";
import { ChangedIcon, IntactIcon } from "./Icons";
import { SourceField, useDigest } from "./SourceField";
import { Stamp } from "./Stamp";

type Errors = { lookup?: string; input?: string; output?: string };

/** The check form and its verification card. With `seal`, the record is already open and only copies are needed. */
export function Checker({ seal }: { seal?: SealRecord }) {
  const { config, registry } = useSite();
  const [query, setQuery] = useState("");
  const [input, setInput] = useState<Source | null>(null);
  const [output, setOutput] = useState<Source | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [result, setResult] = useState<CheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const inputHash = useDigest(input);
  const outputHash = useDigest(output);
  const run = useRef(0);
  const lookupRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const outputRef = useRef<HTMLTextAreaElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const id = useId();
  const offline = offlineReason(config);

  useEffect(() => () => void run.current++, []);

  /** A verdict belongs to the exact copy that was compared, so any edit withdraws it. */
  const edit = <T,>(set: (value: T) => void, key: keyof Errors) => (value: T) => {
    run.current++;
    set(value);
    setChecking(false);
    setResult(null);
    setErrors((now) => ({ ...now, [key]: undefined }));
  };

  async function check() {
    if (offline) {
      setResult({ verdict: "none", title: "Not checked", reason: `${offline} No check was made.` });
      return reveal();
    }
    const lookup: Lookup | null = seal ? { by: "id", id: seal.id } : parseLookup(query);
    const found: Errors = {
      lookup: lookup ? undefined : "Enter a seal number like 12, or a full hash starting with 0x.",
      input: input ? undefined : "Paste or upload the input.",
      output: output ? undefined : "Paste or upload the output.",
    };
    setErrors(found);
    if (!lookup || !input || !output) {
      (found.lookup ? lookupRef : found.input ? inputRef : outputRef).current?.focus();
      return;
    }
    const token = ++run.current;
    setChecking(true);
    setResult(null);
    const next = await runCheck(registry, lookup, input, output);
    if (token !== run.current) return;
    setChecking(false);
    setResult(next);
    if (next.record) rememberVerdict(next.record.id, next.verdict === "none" ? null : next.verdict);
    reveal();
  }
  const reveal = () => requestAnimationFrame(() => cardRef.current?.scrollIntoView({ block: "nearest" }));

  return (
    <div className="split">
      <form
        className="panel stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void check();
        }}
      >
        <h2>{seal ? "Recheck this seal" : "Check a result"}</h2>
        {!seal && (
          <div className="field">
            <label htmlFor={`${id}-lookup`}>Seal number or hash</label>
            <input
              id={`${id}-lookup`}
              ref={lookupRef}
              name="seal"
              autoComplete="off"
              spellCheck={false}
              placeholder="12 or 0x…"
              value={query}
              onChange={(event) => edit(setQuery, "lookup")(event.target.value)}
              aria-invalid={errors.lookup ? true : undefined}
              aria-describedby={`${id}-lookup-error`}
            />
            <p id={`${id}-lookup-error`} className="error">{errors.lookup}</p>
          </div>
        )}
        <SourceField label="Input" placeholder="The prompt or source, exactly as sealed" value={input} hash={inputHash} onChange={edit(setInput, "input")} error={errors.input} fieldRef={inputRef} />
        <SourceField label="Output" placeholder="The result you want to check" value={output} hash={outputHash} onChange={edit(setOutput, "output")} error={errors.output} fieldRef={outputRef} />
        <button type="submit" className="button primary" disabled={checking}>{checking ? "Checking…" : "Check result"}</button>
        <p className="muted small">{offline ?? "Free. No wallet, no signature, no $SEAL."}</p>
      </form>
      <VerificationCard ref={cardRef} result={result} record={result?.record ?? seal} checking={checking} onAgain={result ? () => void check() : undefined} />
    </div>
  );
}

const Blank = () => <><span aria-hidden="true" className="muted">–</span><span className="sr-only">Nothing loaded</span></>;

function VerificationCard({ ref, result, record, checking, onAgain }: {
  ref: React.Ref<HTMLElement>;
  result: CheckResult | null;
  record?: SealRecord;
  checking: boolean;
  onAgain?: () => void;
}) {
  const verdict = result?.verdict;
  return (
    <section className="panel card stack" aria-label="Verification" ref={ref} data-verdict={verdict ?? "none"}>
      <div className="card-status">
        <Stamp key={verdict} size={104} struck={verdict === "intact"} className={verdict === "intact" ? "strike" : undefined} />
        <div role="status">
          <p className="muted">Status</p>
          <p className="verdict">
            {checking ? "Checking…"
              : verdict === "intact" ? <><IntactIcon size={24} /> INTACT</>
              : verdict === "changed" ? <><ChangedIcon size={24} /> Changed</>
              : result?.verdict === "none" ? result.title
              : "Not checked yet"}
          </p>
          <p>
            {checking ? "Reading the registry and comparing hashes."
              : verdict === "intact" ? "Your copy matches the sealed hash."
              : verdict === "changed" ? "Your copy does not match the sealed hash."
              : result?.verdict === "none" ? result.reason
              : "The stamp is struck only when your copy matches."}
          </p>
        </div>
      </div>
      <dl className="facts">
        <div><dt>Result</dt><dd>{record ? record.label || "No label" : <Blank />}</dd></div>
        <div><dt>Creator</dt><dd>{record ? <span className="mono value">{record.creator}</span> : <Blank />}</dd></div>
        <div><dt>Sealed</dt><dd>{record ? sealedDate(record.sealedAt) : <Blank />}</dd></div>
        <div><dt>Stored hash</dt><dd>{record ? <span className="mono value">{record.hash}</span> : <Blank />}</dd></div>
        {result && result.verdict !== "none" && (
          <div><dt>Your copy</dt><dd><span className="mono value">{result.recomputed}</span></dd></div>
        )}
      </dl>
      <button type="button" className="button" onClick={onAgain} disabled={!onAgain || checking}>Check again</button>
    </section>
  );
}
