import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./styles.css";
import { App } from "./App";
import { loadConfig } from "./lib/config";
import { SiteProvider } from "./lib/site";
import { WalletProvider } from "./lib/wallet";

const config = await loadConfig();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SiteProvider config={config}>
      <WalletProvider>
        <App />
      </WalletProvider>
    </SiteProvider>
  </StrictMode>,
);
