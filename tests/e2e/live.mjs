// Read-only checks of the built dist/ against the real registry named in dist/seal.config.json.
// There is no wallet in these pages, and any RPC call that is not a read is refused and fails the run.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node tests/e2e/live.mjs [screenshot-dir]
import { existsSync, readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, encodeAbiParameters, http as rpc, keccak256, parseAbi, stringToHex, toBytes } from "viem";

const engine = process.env.BROWSER ?? "chromium"; // or webkit
const { [engine]: launcher } = await import(process.env.PLAYWRIGHT ?? "playwright");
const dist = join(dirname(fileURLToPath(import.meta.url)), "../../dist");
const shots = process.argv[2];
const { token, registry, chain } = JSON.parse(readFileSync(join(dist, "seal.config.json"), "utf8"));
const failures = [];
const ok = (name, value, detail = "") => {
  if (!value) failures.push(name);
  console.log(`${value ? "ok  " : "FAIL"} ${name}${value ? "" : ` ${detail}`}`);
};

// ---- The registry itself, asked directly ----
const abi = parseAbi(["function symbol() view returns (string)", "function sealCount() view returns (uint256)", "function computeHash(bytes32,bytes32,address) view returns (bytes32)"]);
const client = createPublicClient({ transport: rpc(chain.rpcUrl) });
const args = [keccak256(toBytes("an input")), keccak256(toBytes("an output")), registry.address];
const [chainId, count, onchain, symbol] = await Promise.all([
  client.getChainId(),
  client.readContract({ address: registry.address, abi, functionName: "sealCount" }),
  client.readContract({ address: registry.address, abi, functionName: "computeHash", args }),
  client.readContract({ address: token.address, abi, functionName: "symbol" }),
]);
const local = keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "bytes32" }, { type: "bytes32" }, { type: "address" }], [stringToHex("SEAL_V1", { size: 32 }), ...args]));
ok(`contract: chain ${chainId}, sealCount ${count}`, chainId === chain.id);
ok("contract: the token address answers with the symbol SEAL", symbol === "SEAL", symbol);
ok("contract: computeHash equals the SEAL_V1 method", onchain === local, `${onchain} ${local}`);

// ---- The site ----
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };
const server = http.createServer((request, response) => {
  const path = request.url.split("?")[0].replace(/^\/ipfs\/seal/, "").replace(/^\/$/, "/index.html");
  if (!existsSync(dist + path)) return response.writeHead(404).end();
  response.setHeader("content-type", TYPES[extname(path)] ?? "application/octet-stream");
  response.end(readFileSync(dist + path));
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}/ipfs/seal/`;
const proxy = process.env.HTTPS_PROXY ?? process.env.HTTP_PROXY;
// Chromium and WebKit take the proxy login apart from its address.
const via = proxy && new URL(proxy);
const browser = await launcher.launch(via ? { proxy: { server: `${via.protocol}//${via.host}`, username: decodeURIComponent(via.username), password: decodeURIComponent(via.password), bypass: "127.0.0.1" } } : {});
const READS = new Set(["eth_call", "eth_chainId", "eth_blockNumber", "eth_getLogs", "eth_getBlockByNumber"]);
const calls = [];
const problems = [];

async function open(route, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 700 ? 844 : 900 } });
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  await page.route((url) => !url.href.startsWith(base), (request) => {
    const sent = JSON.parse(request.request().postData() ?? "[]");
    const batch = Array.isArray(sent) ? sent : [sent];
    calls.push(...batch.map((call) => ({ url: request.request().url(), method: call.method, data: call.params?.[0]?.data })));
    if (batch.some((call) => !READS.has(call.method))) return request.abort();
    return request.continue();
  });
  await page.goto(`${base}#/${route}`);
  await page.waitForSelector("h1");
  return page;
}
const shot = (page, name) => shots && page.screenshot({ path: join(shots, `live-${engine}-${name}.png`), fullPage: name.endsWith("full") });
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const empty = count === 0n;

const settledList = async (page) => {
  if (empty) await page.getByText("No seals yet").waitFor();
  else await page.locator(".seals tbody tr").first().waitFor();
  return empty ? 0 : page.locator(".seals tbody tr").count();
};

await Promise.all([
  ...[390, 1440].map(async (width) => {
    const page = await open("", width);
    ok(`verify ${width}: the list matches sealCount`, (await settledList(page)) === Number(count > 5n ? 5n : count));
    ok(`verify ${width}: "not live" is gone`, !(await page.locator("body").innerText()).includes("not live"));
    await shot(page, `${width}-verify`);
    await shot(page, `${width}-verify-full`);
    await page.getByLabel("Seal number or hash").fill(String(count + 1n));
    await page.getByLabel("Input", { exact: true }).fill("an input");
    await page.getByLabel("Output", { exact: true }).fill("an output");
    await page.getByRole("button", { name: "Check result" }).click();
    await page.locator(".verdict").filter({ hasText: "No seal found" }).waitFor();
    ok(`verify ${width}: a number past sealCount gives no verdict`, true);
    ok(`verify ${width}: no sideways scroll`, !(await overflow(page)));
  }),
  ...[390, 1440].map(async (width) => {
    const page = await open("create", width);
    await page.getByText("The deployed registry confirmed this method").waitFor();
    ok(`create ${width}: the live registry confirmed computeHash`, true);
    await page.getByLabel("Label (optional)").fill("😀".repeat(81));
    ok(`create ${width}: a label of 81 code points is reported`, await page.getByText("It has 81.").isVisible());
    await page.getByLabel("Label (optional)").scrollIntoViewIfNeeded();
    await shot(page, `${width}-create`);
    await shot(page, `${width}-create-full`);
    await page.getByLabel("Label (optional)").fill("😀".repeat(80));
    ok(`create ${width}: 80 code points are not`, !(await page.locator("#label-error").isVisible()));
    ok(`create ${width}: no sideways scroll`, !(await overflow(page)));
  }),
  (async () => {
    const page = await open("seals", 390);
    ok("seals: the list matches sealCount", (await settledList(page)) === Number(count > 20n ? 20n : count));
    await shot(page, "390-seals-full");
  })(),
  (async () => {
    const page = await open(`seals/${count + 1n}`, 390);
    await page.getByText("No seal with this number").waitFor();
    ok("seal page: a number past sealCount is not found", true);
  })(),
  ...[320, 390, 768, 1440].map(async (width) => {
    const page = await open("token", width);
    await page.getByRole("button", { name: "Copy token address" }).waitFor();
    const text = (await page.locator("main").innerText()).toLowerCase();
    const row = async (name) => (await page.locator(".facts > div", { has: page.locator("dt", { hasText: name }) }).locator(".value").innerText()).toLowerCase();
    const href = async (name) => (await page.getByRole("link", { name }).getAttribute("href")).toLowerCase();
    ok(`token ${width}: Token CA and Seal registry show the configured addresses`, (await row("Token CA")) === token.address && (await row("Seal registry")) === registry.address);
    ok(`token ${width}: no TBA, "not published" or other address`, !/tba|not published/.test(text) && text.match(/0x[0-9a-f]{40}/g).length === 2);
    ok(`token ${width}: Trade on IMD opens the token page`, (await href("Trade on IMD")) === token.pageUrl);
    ok(`token ${width}: explorer links use the same addresses`, (await href(/token address/)) === `${chain.explorerUrl}/address/${token.address}` && (await href(/registry address/)) === `${chain.explorerUrl}/address/${registry.address}`);
    ok(`token ${width}: no sideways scroll`, !(await overflow(page)));
    await shot(page, `${width}-token`);
    await shot(page, `${width}-token-full`);
    if (engine === "chromium") {
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: "Copy token address" }).focus();
      await page.keyboard.press("Enter");
      await page.getByText("Copied").waitFor();
      ok(`token ${width}: Copy puts the token address on the clipboard`, (await page.evaluate(() => navigator.clipboard.readText())).toLowerCase() === token.address);
      await shot(page, `${width}-token-copied`);
    }
  }),
]);

const used = [...new Set(calls.map((call) => call.method))];
const selector = (signature) => keccak256(toBytes(signature)).slice(0, 10);
const called = (signature) => calls.some((call) => call.data?.startsWith(selector(signature)));
ok("rpc: the site called sealCount and computeHash", called("sealCount()") && called("computeHash(bytes32,bytes32,address)"));
ok(`rpc: only reads were made (${used.join(", ")})`, used.every((method) => READS.has(method)));
ok("rpc: only the configured endpoint was contacted", calls.every((call) => new URL(call.url).origin === new URL(chain.rpcUrl).origin));
ok("no console errors", problems.length === 0, problems.join(" | "));
await browser.close();
server.close();
console.log(failures.length ? `\n${failures.length} failed` : "\nall passed");
process.exit(failures.length ? 1 : 0);
