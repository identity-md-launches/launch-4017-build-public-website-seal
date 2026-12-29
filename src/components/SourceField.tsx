import { useEffect, useId, useRef, useState, type Ref } from "react";
import { byteCount } from "../lib/format";
import { digest, type Digest, type Source } from "../lib/hash";
import { CloseIcon, UploadIcon } from "./Icons";

export type DigestState = { state: "empty" } | { state: "hashing" } | { state: "failed" } | ({ state: "ready" } & Digest);

/** Hashes the exact bytes as they change. A newer value cancels the older one. */
export function useDigest(source: Source | null): DigestState {
  const [result, setResult] = useState<DigestState>({ state: "empty" });
  useEffect(() => {
    if (!source) return setResult({ state: "empty" });
    const abort = new AbortController();
    setResult({ state: "hashing" });
    digest(source, abort.signal).then(
      (value) => !abort.signal.aborted && setResult({ state: "ready", ...value }),
      () => !abort.signal.aborted && setResult({ state: "failed" }),
    );
    return () => abort.abort();
  }, [source]);
  return result;
}

type Props = {
  label: string;
  placeholder: string;
  value: Source | null;
  hash: DigestState;
  onChange(value: Source | null): void;
  error?: string;
  fieldRef?: Ref<HTMLTextAreaElement>;
};

export function SourceField({ label, placeholder, value, hash, onChange, error, fieldRef }: Props) {
  const id = useId();
  const picker = useRef<HTMLInputElement>(null);
  const file = value?.kind === "file" ? value.file : null;
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={file ? undefined : id}>{label}</label>
        <button type="button" className="text-button" onClick={() => picker.current?.click()} aria-label={`Upload ${label.toLowerCase()} file`}>
          <UploadIcon size={16} /> Upload file
        </button>
        <input
          ref={picker}
          type="file"
          hidden
          aria-label={`${label} file`}
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            event.target.value = "";
            if (chosen) onChange({ kind: "file", file: chosen });
          }}
        />
      </div>
      {file ? (
        <div className="file-row">
          <span className="value">{file.name}</span>
          <button type="button" className="icon-button" aria-label={`Remove ${file.name}`} onClick={() => {
            onChange(null);
            requestAnimationFrame(() => document.getElementById(id)?.focus());
          }}><CloseIcon size={16} /></button>
        </div>
      ) : (
        <textarea
          id={id}
          ref={fieldRef}
          rows={2}
          spellCheck={false}
          placeholder={placeholder}
          value={value?.kind === "text" ? value.text : ""}
          onChange={(event) => onChange(event.target.value === "" ? null : { kind: "text", text: event.target.value })}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
        />
      )}
      <div id={`${id}-note`}>
        {error && <p className="error">{error}</p>}
        {hash.state === "hashing" && file && <p className="muted small">Hashing {file.name}…</p>}
        {hash.state === "failed" && <p className="error">This file could not be read. Choose it again.</p>}
        {hash.state === "ready" && (
          <p className="muted small">{byteCount(hash.size)} <span className="mono value">{hash.hash}</span></p>
        )}
      </div>
    </div>
  );
}
