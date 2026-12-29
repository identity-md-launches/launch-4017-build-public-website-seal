import { useEffect, useRef } from "react";
import { Backdrop } from "./components/Backdrop";
import { Footer, Header } from "./components/Header";
import { WalletSheet } from "./components/WalletSheet";
import { parseRoute, useHash, type Route } from "./lib/site";
import { Create } from "./pages/Create";
import { SealPage } from "./pages/SealPage";
import { Seals } from "./pages/Seals";
import { Token } from "./pages/Token";
import { Verify } from "./pages/Verify";

const TITLES: Record<Route["page"], string> = {
  verify: "Seal: prove the result was not changed",
  create: "Create a seal | Seal",
  seals: "Seals | Seal",
  seal: "Seal record | Seal",
  token: "Token $SEAL | Seal",
  missing: "Page not found | Seal",
};

function Page({ route }: { route: Route }) {
  switch (route.page) {
    case "verify": return <Verify />;
    case "create": return <Create />;
    case "seals": return <Seals />;
    case "seal": return <SealPage key={String(route.id)} id={route.id} />;
    case "token": return <Token />;
    case "missing": return (
      <div className="page-head">
        <h1 tabIndex={-1}>Page not found</h1>
        <p className="lede">This address does not match a page on the site.</p>
        <p><a className="button" href="#/">Go to Verify</a></p>
      </div>
    );
  }
}

export function App() {
  const hash = useHash();
  const route = parseRoute(hash);
  const main = useRef<HTMLElement>(null);
  const shown = useRef(hash);

  useEffect(() => {
    document.title = TITLES[route.page];
    if (shown.current === hash) return;
    shown.current = hash;
    scrollTo(0, 0);
    main.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [hash, route.page]);

  return (
    <>
      <Backdrop />
      <button type="button" className="skip" onClick={() => main.current?.focus()}>Skip to content</button>
      <Header page={route.page} />
      <main ref={main} tabIndex={-1}><Page route={route} /></main>
      <Footer />
      <WalletSheet />
    </>
  );
}
