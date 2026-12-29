import { useEffect, useRef, useState } from "react";
import { errorCode, useWallet } from "../lib/wallet";
import { useSite } from "../lib/site";
import { CloseIcon } from "./Icons";

/** Links each vendor documents for opening a page inside its own browser, where the wallet is injected. */
const OPEN_IN = [
  { id: "metamask", name: "MetaMask", href: (url: string) => `https://link.metamask.io/dapp/${url.replace(/^https?:\/\//, "")}` },
  { id: "coinbase", name: "Coinbase Wallet", href: (url: string) => `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(url)}` },
  { id: "phantom", name: "Phantom", href: (url: string) => `https://phantom.app/ul/browse/${encodeURIComponent(url)}?ref=${encodeURIComponent(new URL(url).origin)}` },
];

export function WalletSheet() {
  const { options, account, chainId, pending, note, sheetOpen, setSheetOpen, connect, disconnect, switchTo } = useWallet();
  const { config } = useSite();
  const dialog = useRef<HTMLDialogElement>(null);
  const [switchNote, setSwitchNote] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (sheetOpen && !element.open) {
      setSwitchNote(null);
      element.showModal();
    }
    if (!sheetOpen && element.open) element.close();
  }, [sheetOpen]);

  const mobile = options.length === 0 && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const wrongChain = account && config.chain && chainId !== config.chain.id ? config.chain : null;

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="sheet-title"
      onClose={() => setSheetOpen(false)}
      onClick={(event) => event.target === dialog.current && setSheetOpen(false)}
    >
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 id="sheet-title">{account ? "Wallet" : "Connect a wallet"}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={() => setSheetOpen(false)}><CloseIcon /></button>
        </div>
        {account ? (
          <>
            <p className="muted">Connected with {account.option.name}</p>
            <p className="mono value">{account.address}</p>
            {wrongChain && (
              <button
                type="button"
                className="button primary"
                onClick={() => {
                  setSwitchNote(null);
                  switchTo(wrongChain).catch((error) =>
                    setSwitchNote(errorCode(error) === 4001 ? "Network switch declined in the wallet." : `Unable to switch. Choose ${wrongChain.name} in your wallet.`));
                }}
              >
                Switch to {wrongChain.name}
              </button>
            )}
            <button type="button" className="button" onClick={disconnect}>Disconnect</button>
          </>
        ) : (
          <>
            <p className="muted">You need a wallet only to create a seal. Checking one never asks for it.</p>
            <ul className="wallet-rows">
              {options.map((option) => (
                <li key={option.id}>
                  <button type="button" disabled={pending !== null} onClick={() => connect(option)}>
                    {option.icon ? <img src={option.icon} width={28} height={28} alt="" /> : <GenericWallet />}
                    {option.name}
                    {pending === option.id && <span className="muted">Waiting for the wallet…</span>}
                  </button>
                </li>
              ))}
              {mobile && OPEN_IN.map((wallet) => (
                <li key={wallet.id}>
                  <a href={wallet.href(location.href)}>
                    <img src={`./wallets/${wallet.id}.svg`} width={28} height={28} alt="" />
                    Open in {wallet.name}
                  </a>
                </li>
              ))}
            </ul>
            {options.length === 0 && !mobile && (
              <p>
                No browser wallet found. <a href="https://metamask.io/download" target="_blank" rel="noreferrer">Install MetaMask</a> or
                another wallet extension, then reload this page.
              </p>
            )}
          </>
        )}
        <p role="status" className="sheet-note">{account ? switchNote : note}</p>
      </div>
    </dialog>
  );
}

const GenericWallet = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 9.5A2.5 2.5 0 0 1 7.5 7H20v3.5M5 9.5V19a2 2 0 0 0 2 2h14.5a1.5 1.5 0 0 0 1.5-1.5V12a1.5 1.5 0 0 0-1.5-1.5H6" /><circle cx="19" cy="15.7" r="1" fill="currentColor" />
  </svg>
);
