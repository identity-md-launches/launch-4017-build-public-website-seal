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

## After launch: supply the addresses

Nothing is deployed yet, so the site shows TBA and "not live". No address is stored anywhere in this repository. Fill in `public/seal.config.json` and run `npm run build`. The site reads the file when it starts, so editing `dist/seal.config.json` directly also works.

| Field | Value |
| --- | --- |
| `token.address` | Official token address. `null` shows TBA. |
| `token.pageUrl` | Official token page. `null` links to https://imd.fun. |
| `registry.address` | Official registry address. Needs `chain` as well. |
| `registry.deployBlock` | Block the registry was deployed in. Used to find a seal's transaction. |
| `chain` | `{ "id", "name", "rpcUrl", "explorerUrl", "currency": { "name", "symbol", "decimals" } }`. Use a public RPC URL that allows browser requests. `explorerUrl` and `currency` are optional. |

A malformed or zero address is refused with a message and never displayed.

### Match the deployed registry

The registry's interface was not supplied. `src/lib/registry.ts` is written against this **proposed** interface:

```solidity
event Sealed(uint256 indexed id, address indexed creator, bytes32 indexed hash, uint64 sealedAt, string label);
function seal(bytes32 inputHash, bytes32 outputHash, string label) returns (uint256 id);
function sealCount() view returns (uint256);                       // seals are numbered 1 to sealCount
function getSeal(uint256 id) view returns (bytes32 hash, address creator, uint64 sealedAt, string label);
function sealIdByHash(bytes32 hash) view returns (uint256);        // 0 when there is none
function computeHash(bytes32 inputHash, bytes32 outputHash, address creator) view returns (bytes32);
```

If the deployed contract differs, change `src/lib/registry.ts`. If its hash method differs, also change `sealHash`, `HASH_VERSION` and `HASH_METHOD` in `src/lib/hash.ts`, and the notes in `src/pages/Create.tsx`. Then rebuild.

If a sealing fee is ever added, `src/pages/Create.tsx` must show it before signing and send it with the transaction. Today it says no fee is set and sends no value.

## Hash method

```
keccak256(abi.encode(bytes32("SEAL_V1"), keccak256(inputBytes), keccak256(outputBytes), creator))
```

This is the contract brief's proposal. Before the first check or seal in a visit, the site asks the registry to hash a fixed example and compares the answer with its own. If they differ, or the registry cannot answer, the site shows no verdict and does not ask for a signature.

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
PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node tests/e2e/run.mjs [screenshot-dir]
BROWSER=webkit PLAYWRIGHT=... node tests/e2e/run.mjs
```

It deploys `tests/e2e/TestRegistry.sol` to a local chain. That contract is a test fixture, not the Seal registry. Do not deploy it.

## Third-party assets

Archivo and JetBrains Mono come from Fontsource (SIL Open Font License 1.1). The MetaMask, Coinbase and Phantom marks in `public/wallets/` belong to their owners.
