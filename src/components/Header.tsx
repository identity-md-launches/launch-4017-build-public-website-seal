import { X_URL } from "../lib/config";
import { short } from "../lib/format";
import type { Route } from "../lib/site";
import { useWallet } from "../lib/wallet";
import { XLogo } from "./Icons";
import { Stamp } from "./Stamp";

const LINKS = [
  { href: "#/", label: "Verify", pages: ["verify"] },
  { href: "#/seals", label: "Seals", pages: ["seals", "seal"] },
  { href: "#/token", label: "Token", pages: ["token"] },
];

export function Header({ page }: { page: Route["page"] }) {
  const { account, setSheetOpen } = useWallet();
  return (
    <header className="site-header">
      <a className="brand" href="#/" aria-label="SEAL, home">
        <Stamp size={40} />
        <span className="wordmark">SEAL</span>
      </a>
      <nav aria-label="Main">
        {LINKS.map((link) => (
          <a key={link.href} href={link.href} aria-current={link.pages.includes(page) ? "page" : undefined}>
            {link.label}
          </a>
        ))}
        <a className="icon-link" href={X_URL} target="_blank" rel="noreferrer" aria-label="Seal on X">
          <XLogo />
        </a>
      </nav>
      <button type="button" className="button connect" onClick={() => setSheetOpen(true)}>
        {account ? <><span className="sr-only">Wallet </span><span className="mono">{short(account.address)}</span></> : "Connect wallet"}
      </button>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <p className="footer-line">$SEAL on IMD</p>
      <ul>
        <li><a href="#/create">Create a seal</a></li>
        <li><a href={X_URL} target="_blank" rel="noreferrer"><XLogo size={16} /> @sealonimd</a></li>
      </ul>
      <p className="disclaimer">Made by agents. Not audited. Trade at your own risk.</p>
    </footer>
  );
}
