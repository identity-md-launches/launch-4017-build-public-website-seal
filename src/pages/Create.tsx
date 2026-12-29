import { useMemo, useRef, useState } from "react";
import { BaseError, ContractFunctionRevertedError, createWalletClient, custom, type Hex } from "viem";
import { SourceField, useDigest } from "../components/SourceField";
import { HASH_METHOD, sealHash, type Source } from "../lib/hash";
import { cleanLabel, labelError } from "../lib/label";
import { HashMethodMismatch, registryAbi } from "../lib/registry";
import { offlineReason, useLoad, useSite } from "../lib/site";
import { errorCode, useWallet } from "../lib/wallet";

type Progress =
  | { step: "idle" }
  | { step: "busy"; text: string; tx?: Hex }
  | { step: "failed"; text: string; tx?: Hex }
  | { step: "done"; id: bigint; tx: Hex };

export function Create() {
  const { config, registry } = useSite();
  const { account, chainId, setSheetOpen, switchTo } = useWallet();
  const [input, setInput] = useState<Source | null>(null);
  const [output, setOutput] = useState<Source | null>(null);
  const [label, setLabel] = useState("");
  const labelRef = useRef<HTMLInputElement>(null);
  const labelTooLong = labelError(label);
  const [errors, setErrors] = useState<{ input?: string; output?: string }>({});
  const [progress, setProgress] = useState<Progress>({ step: "idle" });
  const inputHash = useDigest(input);
  const outputHash = useDigest(output);
  const [method] = useLoad(async () => registry?.confirmMethod(), [registry]);
  const offline = offlineReason(config);
  const chain = config.registry?.chain;
  const wrongChain = account && chain && chainId !== chain.id ? chain : null;
  const busy = progress.step === "busy";

  const hash = useMemo(
    () =>
      account && inputHash.state === "ready" && outputHash.state === "ready"
        ? sealHash(inputHash.hash, outputHash.hash, account.address)
        : null,
    [account, inputHash, outputHash],
  );

  const change = (set: (value: Source | null) => void, key: "input" | "output") => (value: Source | null) => {
    set(value);
    setErrors((now) => ({ ...now, [key]: undefined }));
    setProgress({ step: "idle" });
  };

  async function create() {
    setErrors({ input: input ? undefined : "Paste or upload the input.", output: output ? undefined : "Paste or upload the output." });
    if (labelTooLong) return labelRef.current?.focus();
    if (!registry || !account || !hash || inputHash.state !== "ready" || outputHash.state !== "ready") return;
    let tx: Hex | undefined;
    try {
      setProgress({ step: "busy", text: "Checking the registry…" });
      await registry.confirmMethod();
      const { request } = await registry.client.simulateContract({
        address: registry.config.address,
        abi: registryAbi,
        functionName: "seal",
        args: [inputHash.hash, outputHash.hash, cleanLabel(label)],
        account: account.address,
      });
      setProgress({ step: "busy", text: "Confirm the seal in your wallet." });
      const wallet = createWalletClient({ account: account.address, chain: registry.chain, transport: custom(account.option.provider) });
      tx = await wallet.writeContract(request);
      setProgress({ step: "busy", text: "Waiting for the network to confirm…", tx });
      const receipt = await registry.client.waitForTransactionReceipt({ hash: tx });
      const sealed = receipt.status === "success" ? registry.sealedIn(receipt) : null;
      if (!sealed) return setProgress({ step: "failed", text: "The transaction failed. No seal was created.", tx });
      if (sealed.hash !== hash)
        return setProgress({ step: "failed", text: `Seal ${sealed.id} was created with a different hash from the one shown here. Do not rely on it.`, tx });
      setProgress({ step: "done", id: sealed.id, tx });
    } catch (error) {
      setProgress({ step: "failed", text: explain(error, tx), tx });
    }
  }

  return (
    <>
      <div className="page-head">
        <h1 tabIndex={-1}>Create a seal</h1>
        <p className="lede">Record the hash of an input and its output, with your address as the creator. The files stay on your device.</p>
      </div>
      <form className="split" noValidate onSubmit={(event) => { event.preventDefault(); void create(); }}>
        <fieldset className="panel stack" disabled={busy}>
          <h2>Your result</h2>
          <SourceField label="Input" placeholder="The prompt or source" value={input} hash={inputHash} onChange={change(setInput, "input")} error={errors.input} />
          <SourceField label="Output" placeholder="The AI result" value={output} hash={outputHash} onChange={change(setOutput, "output")} error={errors.output} />
          <div className="field">
            <label htmlFor="label">Label (optional)</label>
            <input id="label" ref={labelRef} name="label" autoComplete="off" placeholder="Research report" value={label}
              onChange={(event) => { setLabel(event.target.value); setProgress({ step: "idle" }); }}
              aria-invalid={labelTooLong ? true : undefined} aria-describedby="label-error label-note" />
            <p id="label-error" className="error">{labelTooLong}</p>
            <p id="label-note" className="muted small">Public and permanent. It is a description, not proof of identity.</p>
          </div>
        </fieldset>
        <section className="panel stack" aria-labelledby="fingerprint">
          <h2 id="fingerprint">Fingerprint</h2>
          <p className="muted">Review this before you sign anything.</p>
          <dl className="facts">
            <Fact name="Input hash" value={inputHash.state === "ready" ? inputHash.hash : null} />
            <Fact name="Output hash" value={outputHash.state === "ready" ? outputHash.hash : null} />
            <Fact name="Creator" value={account?.address ?? null} empty="Your wallet address" />
            <Fact name="Seal hash" value={hash} empty={account ? "Needs both the input and the output" : "Needs the input, the output and a wallet"} strong />
          </dl>
          {!account ? <button type="button" className="button primary" onClick={() => setSheetOpen(true)}>Connect wallet to seal</button>
            : wrongChain ? (
              <button type="button" className="button primary" onClick={() =>
                switchTo(wrongChain).catch(() => setProgress({ step: "failed", text: `Choose ${wrongChain.name} in your wallet, then try again.` }))}>
                Switch to {wrongChain.name}
              </button>
            ) : <button type="submit" className="button primary" disabled={!!offline || busy}>{busy ? "Creating seal…" : "Create seal"}</button>}
          <p className="muted small">
            {offline ? `${offline} Seals can be created after launch. ` : ""}
            No sealing fee is set. Your wallet shows the network cost before you sign. You do not need $SEAL.
          </p>
          <div role="status" className={progress.step === "failed" ? "error" : undefined}>
            {progress.step === "busy" || progress.step === "failed" ? <p>{progress.text}</p> : null}
            {progress.step === "done" && (
              <p>Seal {String(progress.id)} is recorded. Keep the exact input and output: a check needs both. <a href={`#/seals/${progress.id}`}>Open seal {String(progress.id)}</a></p>
            )}
            {"tx" in progress && progress.tx && chain?.explorerUrl && (
              <p><a href={`${chain.explorerUrl}/tx/${progress.tx}`} target="_blank" rel="noreferrer">View the transaction</a></p>
            )}
          </div>
        </section>
      </form>
      <section className="panel method">
        <h2>Hash method</h2>
        <p>
          {offline ? "This is the proposed method. The deployed registry has to confirm it before the site compares or creates seals."
            : method.state === "ready" ? "The deployed registry confirmed this method: it returned the same hash as this site for a fixed example."
            : method.state === "loading" ? "Asking the deployed registry to confirm this method…"
            : method.error instanceof HashMethodMismatch ? "The deployed registry does not use this method. Seals cannot be created or checked here until the site is updated."
            : "The deployed registry could not be asked to confirm this method. Reload the page to try again."}
        </p>
        <pre tabIndex={0} aria-label="Hash method"><code>{HASH_METHOD}</code></pre>
        <ul>
          <li>An uploaded file is hashed byte for byte. Its name and dates are not included.</li>
          <li>Pasted text is hashed as UTF-8. Nothing is trimmed, and browsers turn every line break into a single LF.</li>
          <li>A space, a line break or a different file encoding changes the hash. Upload the original file when you can.</li>
          <li>The hash is public. Someone who can guess a short input and output can confirm the guess.</li>
        </ul>
      </section>
    </>
  );
}

function Fact({ name, value, empty = "Not added yet", strong }: { name: string; value: string | null; empty?: string; strong?: boolean }) {
  return (
    <div className={strong ? "strong" : undefined}>
      <dt>{name}</dt>
      <dd>{value ? <span className="mono value">{value}</span> : <span className="muted">{empty}</span>}</dd>
    </div>
  );
}

function explain(error: unknown, tx: Hex | undefined): string {
  if (tx) return "The transaction was sent, but its result could not be read. Check it in your wallet before you try again.";
  if (error instanceof HashMethodMismatch) return "The registry uses a different hash method from this site. Nothing was signed.";
  if (errorCode(error) === 4001) return "Signature declined in the wallet. No seal was created.";
  if (error instanceof BaseError && error.walk((e) => e instanceof ContractFunctionRevertedError))
    return "The registry refused this seal. Nothing was signed.";
  return "Unable to create the seal. Check your connection and wallet, then try again.";
}
