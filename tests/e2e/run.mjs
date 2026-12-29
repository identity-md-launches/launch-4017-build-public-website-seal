// Browser checks of the built dist/ against a local copy of the deployed registry. Needs Playwright and Foundry (forge, anvil). See README.md.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node tests/e2e/run.mjs [screenshot-dir]
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createWalletClient, createPublicClient, defineChain, http as rpc, keccak256, toBytes, stringToHex, encodeAbiParameters, parseAbi } from "viem";

const engine = process.env.BROWSER ?? "chromium"; // or webkit
const { [engine]: launcher } = await import(process.env.PLAYWRIGHT ?? "playwright");
const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "../../dist");
const shots = process.argv[2];
const settings = JSON.parse(readFileSync(join(dist, "seal.config.json"), "utf8"));
let passed = 0;
const failures = [];
const ok = (name, value, detail = "") => {
  if (value) passed++;
  else failures.push(name);
  console.log(`${value ? "ok  " : "FAIL"} ${name}${value ? "" : ` ${detail}`}`);
};

// ---- Serve dist/ under a subpath, with a replaceable seal.config.json ----
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };
async function serve(config) {
  const server = http.createServer((request, response) => {
    const path = request.url.split("?")[0].replace(/^\/ipfs\/seal/, "").replace(/^\/$/, "/index.html");
    response.setHeader("content-type", TYPES[extname(path)] ?? "application/octet-stream");
    if (path === "/seal.config.json" && config) return response.end(JSON.stringify(config));
    if (!existsSync(dist + path)) return response.writeHead(404).end();
    response.end(readFileSync(dist + path));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${server.address().port}/ipfs/seal/`, close: () => server.close() };
}

// ---- A local chain with the fixture registry ----
const PORT = Number(process.env.PORT ?? (engine === "chromium" ? 18545 : 18546));
const RPC = `http://127.0.0.1:${PORT}`;
const chain = defineChain({ id: 31337, name: "Test chain", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const out = mkdtempSync(join(tmpdir(), "seal-e2e-"));
execFileSync("forge", ["build", "--root", out, "--contracts", here, "--out", join(out, "out"), "--cache-path", join(out, "cache"), "--offline"], { stdio: ["ignore", "ignore", "inherit"] });
const artifact = JSON.parse(readFileSync(join(out, "out/TestRegistry.sol/TestRegistry.json"), "utf8"));
const anvil = spawn("anvil", ["--port", String(PORT), "--silent"], { stdio: "ignore" });
const reader = createPublicClient({ chain, transport: rpc(RPC), pollingInterval: 50 });
for (let i = 0; i < 100; i++) { try { await reader.getChainId(); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
const [creator] = await reader.request({ method: "eth_accounts" });
const writer = createWalletClient({ account: creator, chain, transport: rpc(RPC) });
const deploy = async (version) => (await reader.waitForTransactionReceipt({ hash: await writer.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode.object, args: [stringToHex(version, { size: 32 })] }) })).contractAddress;
// The exact code deployed on mainnet, read once and placed on the local chain. It has no constructor or immutables.
const registry = settings.registry.address;
const mainnet = createPublicClient({ transport: rpc(settings.chain.rpcUrl) });
const code = await mainnet.getCode({ address: registry });
if (!code) throw new Error("The deployed registry could not be read");
await reader.request({ method: "anvil_setCode", params: [registry, code] });
const otherMethod = await deploy("SEAL_V2");
const abi = parseAbi(["function seal(bytes32,bytes32,string) returns (uint256)"]);
const put = (address, i, o, label) => writer.writeContract({ address, abi, functionName: "seal", args: [keccak256(toBytes(i)), keccak256(toBytes(o)), label] });
for (let n = 1; n <= 24; n++) await put(registry, `in ${n}`, `out ${n}`, n % 3 ? `Research report ${n}` : "");
await put(otherMethod, "in 1", "out 1", "Other method");
const expected = (i, o, who) => keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "bytes32" }, { type: "bytes32" }, { type: "address" }], [stringToHex("SEAL_V1", { size: 32 }), keccak256(toBytes(i)), keccak256(toBytes(o)), who]));
const unset = { token: { address: null, pageUrl: null }, registry: { address: null, deployBlock: null }, chain: null };
const live = (address, over = {}) => ({ token: { address: null, pageUrl: null }, registry: { address, deployBlock: 0 }, chain: { id: 31337, name: "Test chain", rpcUrl: RPC, explorerUrl: "https://explorer.invalid" }, ...over });

// A window.ethereum backed by the local chain. It records every request it receives.
const wallet = ({ rpcUrl, account, startChain }) => {
  let current = startChain;
  const listeners = {};
  window.walletCalls = [];
  window.rejectNext = false;
  window.ethereum = {
    on: (event, fn) => void (listeners[event] ??= []).push(fn),
    removeListener: (event, fn) => void (listeners[event] = (listeners[event] ?? []).filter((x) => x !== fn)),
    async request({ method, params }) {
      window.walletCalls.push(method);
      if (window.rejectNext && /requestAccounts|sendTransaction|switch/.test(method)) { window.rejectNext = false; throw Object.assign(new Error("User rejected"), { code: 4001 }); }
      if (method === "eth_requestAccounts" || method === "eth_accounts") return [account];
      if (method === "eth_chainId") return current;
      if (method === "wallet_switchEthereumChain") { current = params[0].chainId; (listeners.chainChanged ?? []).forEach((fn) => fn(current)); return null; }
      const answer = await (await fetch(rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json();
      if (answer.error) throw Object.assign(new Error(answer.error.message), { code: answer.error.code });
      return answer.result;
    },
  };
};

/** Together in Chromium; one at a time elsewhere, where software rendering is slow. */
async function each(tasks) {
  if (engine === "chromium") return Promise.all(tasks.map((task) => task()));
  for (const task of tasks) await task();
}

const browser = await launcher.launch();
async function open(site, route = "", { width = 1280, height = 900, withWallet, startChain = "0x7a69", mobile } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, ...(mobile ? { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1", hasTouch: true, isMobile: true } : {}) });
  if (withWallet) await context.addInitScript(wallet, { rpcUrl: RPC, account: creator, startChain });
  const page = await context.newPage();
  page.setDefaultTimeout(engine === "chromium" ? 6000 : 20000);
  page.problems = [];
  page.outside = [];
  page.on("pageerror", (error) => page.problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && page.problems.push(message.text()));
  page.on("request", (request) => !request.url().startsWith(site.url) && !/^(data|blob):/.test(request.url()) && page.outside.push(request.url()));
  await page.goto(`${site.url}#/${route}`);
  await page.waitForSelector("h1");
  return page;
}
const status = (page) => page.locator(".verdict").innerText();
const submit = (page) => page.getByRole("button", { name: "Check result" }).click();
const settled = async (page, pattern) => { await page.locator(".verdict").filter({ hasText: pattern }).waitFor(); return status(page); };
const fill = async (page, id, i, o) => { if (id) await page.getByLabel("Seal number or hash").fill(id); await page.getByLabel("Input", { exact: true }).fill(i); await page.getByLabel("Output", { exact: true }).fill(o); };
const shot = (page, name, fullPage = true) => shots && page.screenshot({ path: join(shots, `${name}.png`), fullPage });

async function beforeLaunch() {
  const site = await serve(unset);
  const page = await open(site);
  ok("before launch: nothing is shown as checked", (await status(page)) === "Not checked yet");
  await fill(page, "1", "in", "out");
  await submit(page);
  ok("before launch: a check says the registry is not live", (await settled(page, "Not checked")) === "Not checked" && (await page.locator(".card").innerText()).includes("not live yet"));
  ok("before launch: no verdict appears", !/INTACT|Changed/.test(await page.locator(".card").innerText()));
  ok("before launch: Recent seals is empty with its columns", (await page.locator(".seals th").allInnerTexts()).join() === "Result,Creator,Status" && (await page.locator(".seals tbody tr").count()) === 0);
  await page.getByRole("link", { name: "Token" }).click();
  await page.getByRole("heading", { name: "Token", level: 1 }).waitFor();
  ok("token: both addresses are TBA", (await page.locator("dd", { hasText: /^TBA$/ }).count()) === 2);
  ok("token: trade link is imd.fun", (await page.getByRole("link", { name: "Trade on IMD" }).getAttribute("href")) === "https://imd.fun");
  ok("token: no address anywhere", !/0x[0-9a-fA-F]{40}/.test(await page.locator("body").innerText()));
  await page.getByRole("link", { name: "Seals", exact: true }).click();
  await page.getByText("No seals to show").waitFor();
  ok("focus moves to the new page heading", await page.evaluate(() => document.activeElement?.tagName === "H1"));
  await page.goto(`${site.url}#/seals/3`);
  await page.getByText("This seal cannot be loaded").waitFor();
  await page.goto(`${site.url}#/nope`);
  await page.getByText("Page not found").waitFor();
  ok("before launch: no request leaves the site", page.outside.length === 0, page.outside.join());
  ok("before launch: no console errors", page.problems.length === 0, page.problems.join());

  const none = await open(site);
  await none.getByRole("button", { name: "Connect wallet" }).click();
  ok("wallet: says when no extension exists", await none.getByText("No browser wallet found").isVisible());
  await none.keyboard.press("Escape");
  ok("wallet: Escape closes and returns focus", await none.evaluate(() => !document.querySelector("dialog").open && document.activeElement?.textContent === "Connect wallet"));
  const phone = await open(site, "", { width: 390, height: 844, mobile: true });
  await phone.getByRole("button", { name: "Connect wallet" }).click();
  ok("wallet: a phone gets links into wallet browsers", (await phone.locator(".wallet-rows a").count()) === 3);
  await shot(phone, "390-wallet-sheet", false);

  const maker = await open(site, "create", { withWallet: true });
  await maker.getByRole("button", { name: "Connect wallet to seal" }).click();
  await maker.evaluate(() => (window.rejectNext = true));
  await maker.getByRole("button", { name: "Browser wallet" }).click();
  ok("wallet: a declined connection explains itself", await maker.getByText("Connection declined").waitFor().then(() => true));
  await maker.getByRole("button", { name: "Browser wallet" }).click();
  await fill(maker, null, "prompt", "result");
  const hash = maker.locator(".facts .strong .value");
  await hash.waitFor();
  ok("create: the hash is shown before signing", (await hash.innerText()) === expected("prompt", "result", creator));
  ok("create: disabled before launch", await maker.getByRole("button", { name: "Create seal" }).isDisabled());
  await maker.reload();
  await maker.locator(".connect .mono").waitFor();
  ok("wallet: restored on reload without a prompt", !(await maker.evaluate(() => window.walletCalls)).includes("eth_requestAccounts"));
  await maker.locator(".connect").click();
  await maker.getByRole("button", { name: "Disconnect" }).click();
  ok("wallet: disconnects", await maker.getByRole("button", { name: "Connect wallet", exact: true }).isVisible());
  site.close();
}

async function verifying() {
  const site = await serve(live(registry));
  const page = await open(site, "", { withWallet: true });
  await submit(page);
  ok("verify: empty fields show errors and focus the first", (await page.locator(".error:visible").count()) === 3 && (await page.evaluate(() => document.activeElement?.getAttribute("name"))) === "seal");
  await fill(page, "1", "in 1", "out 1");
  await submit(page);
  ok("verify: matching copy is INTACT", (await settled(page, "INTACT")) === "INTACT");
  ok("verify: card shows the stored record", (await page.locator(".card").innerText()).includes("Research report 1") && (await page.locator(".card").innerText()).includes(expected("in 1", "out 1", creator)));
  ok("recent: only the checked row could carry a verdict", (await page.locator(".seals .verdict-tag").count()) === 0);
  await shot(page, "1280-intact");
  await page.getByLabel("Output", { exact: true }).fill("out 1 ");
  ok("verify: an edit withdraws the verdict", (await status(page)) === "Not checked yet");
  await submit(page);
  ok("verify: one extra space is Changed", (await settled(page, "Changed")) === "Changed");
  await shot(page, "1280-changed");
  await page.getByRole("button", { name: "Check again" }).click();
  ok("verify: Check again repeats the check", (await settled(page, "Changed")) === "Changed");
  await fill(page, expected("in 2", "out 2", creator), "in 2", "out 2");
  await submit(page);
  ok("verify: lookup by hash", (await settled(page, "INTACT")) === "INTACT");
  await fill(page, expected("mine", "mine", creator), "mine", "mine");
  await submit(page);
  ok("verify: a typed hash that is not stored gives no verdict", (await settled(page, "No seal")) === "No seal found");
  await page.getByLabel("Seal number or hash").fill("3");
  await page.getByLabel("Input file", { exact: true }).setInputFiles({ name: "in.txt", mimeType: "text/plain", buffer: Buffer.from("in 3") });
  await page.getByLabel("Output file", { exact: true }).setInputFiles({ name: "out.txt", mimeType: "text/plain", buffer: Buffer.from("out 3") });
  await submit(page);
  ok("verify: uploaded files are INTACT", (await settled(page, "INTACT")) === "INTACT");
  ok("verify: the wallet was never asked for anything", (await page.evaluate(() => window.walletCalls)).length === 0);
  ok("verify: only the RPC was contacted", page.outside.every((url) => url.startsWith(RPC)));
  await page.getByRole("button", { name: "Remove in.txt" }).click();
  await page.getByRole("button", { name: "Remove out.txt" }).click();
  await fill(page, "24", "x", "y");
  await submit(page);
  await settled(page, "Changed");
  ok("recent: a row shows Changed only after a failed recheck", (await page.locator(".seals .verdict-tag").allInnerTexts()).map((t) => t.trim()).join() === "Changed" && (await page.locator(".seals tbody tr").count()) === 5);
  // The registry stops answering.
  await page.route(`${RPC}/**`, (route) => route.abort());
  await page.getByRole("button", { name: "Check again" }).click();
  ok("verify: an unreadable registry gives no verdict", (await settled(page, "Check not completed")) === "Check not completed");

  const other = await serve(live(otherMethod));
  const mismatch = await open(other);
  await fill(mismatch, "1", "in 1", "out 1");
  await submit(mismatch);
  ok("verify: a registry with another hash method gives no verdict", (await settled(mismatch, "Check not completed")) && (await mismatch.locator(".card").innerText()).includes("different hash method"));
  other.close();
  const broken = await serve(live("0x123"));
  const refused = await open(broken, "token");
  ok("config: a bad address is refused, not shown", (await refused.locator("dd", { hasText: /^TBA$/ }).count()) === 2 && (await refused.getByText("was refused").count()) === 1 && (await refused.getByText("not published yet").count()) === 0);
  broken.close();
  site.close();
}

async function sealing() {
  const site = await serve(live(registry, { token: { address: otherMethod, pageUrl: "https://imd.fun/test" } }));
  const page = await open(site, "create", { withWallet: true, startChain: "0x1" });
  await page.getByText("confirmed this method").waitFor();
  ok("create: the deployed method is confirmed", true);
  await page.getByRole("button", { name: "Connect wallet to seal" }).click();
  await page.getByRole("button", { name: "Browser wallet" }).click();
  await page.locator("section").getByRole("button", { name: "Switch to Test chain" }).click();
  await fill(page, null, "a prompt", "an answer");
  await page.getByLabel("Label (optional)").fill("Agent 214");
  await page.locator(".facts .strong .value").waitFor();
  const shown = await page.locator(".facts .strong .value").innerText();
  const create = page.getByRole("button", { name: "Create seal" });
  await page.evaluate(() => (window.rejectNext = true));
  await create.click();
  ok("create: a declined signature creates nothing", await page.getByText("Signature declined").waitFor().then(() => true));
  await create.click();
  await page.getByRole("link", { name: /Open seal/ }).waitFor({ timeout: 15000 });
  ok("create: sealed through the wallet", true);
  await shot(page, "1280-sealed");
  await labels(page, create);
  await page.goto(`${site.url}#/seals/25`);
  await page.getByRole("link", { name: "View the sealing transaction" }).waitFor();
  ok("seal page: stored hash equals the previewed hash", (await page.locator(".card").innerText()).includes(shown));
  ok("seal page: no verdict before a comparison", (await status(page)) === "Not checked yet");
  await fill(page, null, "a prompt", "an answer");
  await submit(page);
  ok("seal page: recheck is INTACT", (await settled(page, "INTACT")) === "INTACT");
  await page.goto(`${site.url}#/seals/999`);
  await page.getByText("No seal with this number").waitFor();
  await page.goto(`${site.url}#/seals`);
  await page.locator(".seals tbody tr").first().waitFor();
  ok("seals: newest 20 first", (await page.locator(".seals tbody tr").count()) === 20 && (await page.locator(".seals tbody a").first().innerText()) === "#28");
  await page.getByRole("button", { name: "Show older seals" }).click();
  await page.locator(".seals tbody tr").nth(27).waitFor();
  ok("seals: older seals load to the first", (await page.locator(".seals tbody a").last().innerText()) === "#1" && !(await page.getByRole("button", { name: "Show older seals" }).isVisible()));
  ok("seals: no row says Changed", !(await page.locator(".seals").innerText()).includes("Changed"));
  await page.goto(`${site.url}#/token`);
  await page.getByRole("button", { name: "Copy token address" }).waitFor();
  ok("token: supplied addresses and link are used", (await page.locator("main").innerText()).toLowerCase().includes(otherMethod.toLowerCase()) && (await page.getByRole("link", { name: "Trade on IMD" }).getAttribute("href")) === "https://imd.fun/test");
  ok("live: no console errors", page.problems.length === 0, page.problems.join());
  site.close();
}

/** The registry accepts 80 code points after trimming. Longer labels must stop before the wallet. */
async function labels(page, create) {
  const field = page.getByLabel("Label (optional)");
  const sent = () => page.evaluate(() => window.walletCalls.filter((method) => method === "eth_sendTransaction").length);
  const before = await sent();
  for (const [name, unit] of [["ASCII", "W"], ["emoji", "😀"]]) {
    await field.fill(unit.repeat(81));
    ok(`label: 81 ${name} characters are reported before signing`, await page.getByText("Shorten the label to 80 characters or fewer. It has 81.").isVisible() && (await field.getAttribute("aria-invalid")) === "true");
    await create.click();
    ok(`label: 81 ${name} characters stop before the wallet, with focus on the label`, (await sent()) === before && (await page.evaluate(() => document.activeElement?.id)) === "label");
  }
  await shot(page, "1280-label-too-long");
  for (const [name, unit, id] of [["ASCII", "W", 26], ["emoji", "😀", 27], ["CJK", "漢", 28]]) {
    await field.fill(`  ${unit.repeat(80)}  `);
    ok(`label: 80 ${name} characters plus spaces are accepted`, !(await page.locator("#label-error").isVisible()));
    await create.click();
    await page.getByRole("link", { name: `Open seal ${id}` }).waitFor({ timeout: 15000 });
    const [, , , stored] = await reader.readContract({ address: registry, abi: parseAbi(["function getSeal(uint256) view returns (bytes32,address,uint64,string)"]), functionName: "getSeal", args: [BigInt(id)] });
    ok(`label: the registry stored 80 ${name} characters, trimmed`, stored === unit.repeat(80));
  }
  // Anyone can write a label with no spaces, so the longest one has to wrap at the narrowest width.
  const narrow = await page.context().newPage();
  await narrow.setViewportSize({ width: 320, height: 844 });
  for (const route of ["", "seals", "seals/26"]) {
    await narrow.goto(`${page.url().split("#")[0]}#/${route}`);
    await narrow.getByText("W".repeat(80)).first().waitFor();
    ok(`label: 80 unbroken characters fit at 320 on /${route}`, await narrow.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await shot(narrow, `320-long-label-${route.replace("/", "-") || "verify"}`);
  }
  await narrow.close();
}

async function layouts() {
  const [empty, full] = await Promise.all([serve(unset), serve(live(registry))]);
  await each([320, 390, 768, 1024, 1440].map((width) => async () => {
    for (const [state, site] of [["empty", empty], ["live", full]]) for (const route of ["", "create", "seals", "seals/1", "token"]) {
      const page = await open(site, route, { width, height: width < 700 ? 844 : 900 });
      if (state === "live") await page.waitForLoadState("networkidle");
      if (state === "live" && route === "seals/1") { await fill(page, null, "in 1", "out 1"); await submit(page); await settled(page, "INTACT"); }
      const over = await page.evaluate(() => {
        const limit = document.documentElement.clientWidth;
        const wide = [...document.querySelectorAll("main *, header *, footer *")].filter((e) => !e.closest("svg, pre, thead, .sr-only") && e.getBoundingClientRect().right > limit + 1).map((e) => e.className || e.tagName);
        return document.documentElement.scrollWidth > limit || wide.length ? wide.join() || "scroll" : "";
      });
      if (over || page.problems.length) ok(`layout ${width} ${state} /${route}`, false, over + page.problems.join());
      else passed++;
      if (width !== 1024) await shot(page, `${width}-${state}-${route.replace("/", "-") || "verify"}`);
      await page.context().close();
    }
  }));
  console.log("ok   layout: 50 page, width and state combinations measured for overflow");
  empty.close();
  full.close();
}

const groups = [beforeLaunch, verifying, sealing, layouts].filter((group) => !process.env.ONLY || process.env.ONLY.split(",").includes(group.name));
await each(groups.map((group) => () => group().catch((error) => { failures.push(error.message); console.log("FAIL", error.stack); })));
await browser.close();
anvil.kill();
console.log(`\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
