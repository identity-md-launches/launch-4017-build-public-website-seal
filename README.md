# Seal website

The public site for Seal ($SEAL), an onchain record for AI work results. It is a static single page app: Vite, React, TypeScript, viem. The finished export is committed in `dist/`.

Seal proves a result was not changed since it was sealed. It does not prove the result is true, good, or made by a specific model.

## Install, preview, rebuild

Needs Node 22 or newer.

```sh
npm ci
npm run dev        # development server
npm run build      # typecheck, then write dist/
npm run preview    # serve dist/ locally
npm run typecheck
npm test           # unit tests
```

All asset URLs are relative and pages use hash routes, so `dist/` works at a domain root, a gateway subpath or an ENS name. It has to be served over HTTP; opening `index.html` from disk does not work.

| Page | Route |
| --- | --- |
| Verify | `#/` |
| Create a seal | `#/create` |
| Seals | `#/seals` |
| Single seal | `#/seals/12` |
| Token | `#/token` |

## Addresses

`public/seal.config.json` holds every address. The site reads the file when it starts, so editing `dist/seal.config.json` directly also works; keep the two the same.

| Field | Now | Notes |
| --- | --- | --- |
| `token.address` | [`0x1415…9b6a`](https://etherscan.io/address/0x1415bc9f7a8b051405f8214651bb9e6b749c9b6a) | Shown on the Token page. `null` shows TBA. |
| `token.pageUrl` | [IMD Explorer](https://explorer.imd.fun/token/0x1415bc9f7a8b051405f8214651bb9e6b749c9b6a) | Where "Trade on IMD" goes. `null` links to https://imd.fun. |
| `registry.address` | [`0x468a…6412`](https://etherscan.io/address/0x468a85a86aaee6e0b003daa76d570c621e706412) | Needs `chain` as well. |
| `registry.deployBlock` | 26733210 | Used to find a seal's transaction. |
| `chain` | Ethereum mainnet, PublicNode RPC | `rpcUrl` must be public and allow browser requests. |

The site displays and copies addresses with checksum capitals. They are the same addresses as the lowercase ones in the file. A malformed or zero address is refused with a message and never displayed.

PublicNode serves only recent history without a personal token. On 29 December 2026 it answered log queries 9,000 blocks back (a little over a day) and refused them at 12,000. When the search from `deployBlock` is refused, a seal page links to the registry on the explorer instead of the sealing transaction. Checks and seal records are not affected. An RPC with full log history restores the link.

### The registry

`src/lib/registry.ts` matches the deployed [SealRegistry](https://github.com/identity-md-launches/launch-4018-build-small-registry-contract) at commit `8281aef0fb2000f3d7b178012dd065b34567cdd1`:

```solidity
event Sealed(uint256 indexed id, address indexed creator, bytes32 indexed hash, uint64 sealedAt, string label);
function seal(bytes32 inputHash, bytes32 outputHash, string label) returns (uint256 id);
function sealCount() view returns (uint256);                       // seals are numbered 1 to sealCount
function getSeal(uint256 id) view returns (bytes32 hash, address creator, uint64 sealedAt, string label);
function sealIdByHash(bytes32 hash) view returns (uint256);        // the first seal with this hash, 0 when there is none
function computeHash(bytes32 inputHash, bytes32 outputHash, address creator) view returns (bytes32);
```

- **Labels** hold at most 80 Unicode code points. `src/lib/label.ts` counts the trimmed label the same way. A longer one shows an error as soon as it is typed or pasted, and the form does not ask for a signature until it is shortened. There is no `maxlength`, because it counts UTF-16 units. One visible emoji can be several code points.
- **Repeats** are allowed. Sealing the same result again from the same address creates another seal and costs gas again. A lookup by hash finds the first one.
- **Fees**: there is none, and `src/pages/Create.tsx` sends no value.

## Hash method

```
keccak256(abi.encode(bytes32("SEAL_V1"), keccak256(inputBytes), keccak256(outputBytes), creator))
```

The deployed registry uses this method. Before the first check or seal in a visit, the site asks the registry to hash a fixed example and compares the answer with its own. If they differ, or the registry cannot answer, the site shows no verdict and does not ask for a signature.

- Files are hashed byte for byte. File names and dates are not included.
- Pasted text is hashed as UTF-8, untrimmed. Browsers turn every line break in a text box into a single LF, so upload the original file when its line endings matter.

## How a verdict is reached

`src/lib/check.ts` is the only code that produces INTACT or Changed. It reads the record from the registry, confirms the hash method, hashes the supplied bytes in the browser, then compares. A typed hash is only used to find a record. Any other outcome is "Not checked", "No seal found" or "Check not completed". Editing the copy withdraws the verdict. Verification never touches the wallet.

## Wallet

Only wallets injected into the browser are used, as the requester asked: EIP-6963 discovery, then `window.ethereum`. There is no WalletConnect, Coinbase SDK or app ID. On a phone with no injected wallet, the sheet links to open the page inside MetaMask, Coinbase Wallet or Phantom.

## Checks

Results and limitations are in [docs/validation.md](docs/validation.md). The design system is in [DESIGN.md](DESIGN.md).

`npm test` runs the unit tests. The browser suite is optional. It needs Foundry (`forge`, `anvil`) and Playwright installed outside this project, and it tests the built `dist/`:

```sh
export PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs
node tests/e2e/live.mjs [screenshot-dir]    # the real registry, read only
node tests/e2e/run.mjs [screenshot-dir]     # every flow, on a local chain
BROWSER=webkit node tests/e2e/run.mjs       # or firefox with ONLY=verifying,sealing
```

- `live.mjs` compares the site with the registry and token on Ethereum. It has no wallet and blocks any RPC call that is not a read. It does not need Foundry.
- `run.mjs` reads the registry's deployed code from Ethereum and places it on a local chain, so sealing is tested against the real contract without a real transaction. It also deploys `tests/e2e/TestRegistry.sol` there, a fixture that uses a different hash method. That is not the Seal registry. Do not deploy it.
- Behind a proxy, also set `NODE_USE_ENV_PROXY=1` and `NO_PROXY=127.0.0.1`.

## Third-party assets

Archivo and JetBrains Mono come from Fontsource (SIL Open Font License 1.1). The MetaMask, Coinbase and Phantom marks in `public/wallets/` belong to their owners.
