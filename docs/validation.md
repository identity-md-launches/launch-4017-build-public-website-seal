# Validation

The builder's own checks of the final source and `dist/`, run on 29 December 2026. They are not an independent audit.

## Scope and assumptions

- This update connects the site to the live Seal registry on Ethereum and limits labels to 80 code points. The design is unchanged.
- One sentence of existing copy was removed, because it is not true of the deployed contract. See the findings.
- No transaction was sent to Ethereum. Sealing was tested on a local chain that held the registry's deployed code.
- The token is not deployed. Token CA stays TBA.
- An earlier request asked for the injected browser wallet only, so the network's usual Coinbase Smart Wallet row is left out.

## The live registry

`0x468a85a86aaee6e0b003daa76d570c621e706412`, chain 1.

| Check | Result |
| --- | --- |
| Deployed code compared with `SealRegistry.sol` at commit `8281aef`, compiled with its own settings | Identical |
| Deploy block | No code at 26733209, code at 26733210 |
| `sealCount` | 0. The site shows "No seals yet" |
| `computeHash` compared with the site's hash method | Same hash |
| The site's own method check, on Create | "The deployed registry confirmed this method" |
| RPC calls made by the site | `eth_call`, `eth_chainId`, `eth_getLogs`, all to the configured endpoint |

## Results

| Check | Result |
| --- | --- |
| `npm run build` (runs `tsc --noEmit`, then Vite) | Passed. A second build matched `dist/` exactly |
| `npm test` | 13 of 13 passed |
| `tests/e2e/live.mjs`, the real registry, Chromium and Firefox | 27 of 27 passed in each |
| `tests/e2e/run.mjs`, local chain, Chromium | 108 of 108 passed |
| `tests/e2e/run.mjs`, local chain, WebKit | 58 of 58 passed in the before launch, verify and seal groups. The verify group timed out once while other suites were running, then passed twice alone. The layout group was not run |
| `tests/e2e/run.mjs`, local chain, Firefox | 40 of 40 passed in the verify and seal groups. The other groups were not run |
| Design probe (`taste.mjs`, 320, 390 and 1440 wide) | 16 of 16 passed |
| Contrast of the new label error, from rendered pixels at 320, 390, 768 and 1440 | 8.65:1 or higher |
| `npm audit` | 0 known vulnerabilities |

What the label checks cover, in all three browsers:

- 81 letters and 81 emoji each show an error, move focus to the label on submit, and send the wallet no transaction.
- 80 letters, 80 emoji and 80 Chinese characters, each with spaces around them, are accepted. The contract stored them trimmed.
- An 80 character label with no spaces wraps at 320 wide on Verify, Seals and the seal page.

The other flows are unchanged and were run again: INTACT and Changed, no verdict when the registry cannot answer, wallet connection, network switch, declined signature, paging, and 50 page, width and state combinations measured for overflow (Chromium).

## Better Interface review

The review covered what changed and the pages that now show live data. The first screen at 390 wide was viewed on a screenshot: it shows the check form and its button.

| Domain | Coverage |
| --- | --- |
| Accessibility | Checked: the label error is tied to its field, marks it invalid and takes focus on submit. Focus ring viewed on the label |
| Layout | Checked at 320, 390, 768, 1024 and 1440 for overflow, and at 320 with the longest label. Right-to-left not applicable (English only) |
| Writing | Checked: the new error, live empty states, and existing copy against the deployed contract |
| Typography | Checked: the error reuses the existing small size. Five sizes, three weights |
| Colors | Checked: the error reuses `--changed`, contrast measured. One dark theme |
| UI | Checked: empty, error, not found and success states. Hover, press and slowed animation read from source only |

### Findings

| Severity | Finding | Result |
| --- | --- | --- |
| High | `maxlength="80"` counted UTF-16 units. It cut off valid labels, such as 41 emoji, and browsers have not all counted it the same way | Fixed: counted in code points (`src/lib/label.ts:8`), blocked before signing (`src/pages/Create.tsx:50`), shown at the field (`src/pages/Create.tsx:94`) |
| Medium | When the registry refused a seal, the site said the same result may already be sealed. The deployed contract allows repeats | Fixed: that sentence is removed (`src/pages/Create.tsx:164`) |
| Medium | Because repeats are allowed, pressing Create seal again after a success starts a second paid transaction. The wallet still asks first | Open: preventing it is a product decision |
| Low | The transaction link on a seal page falls back to the registry link once PublicNode refuses the log search, a day or two after deployment | Open: needs an RPC with full log history. See the README |
| Low | On Token, "The official address is not published yet" means the token, but the registry address is now shown above it | Open: the wording was to stay the same |

## Not checked

- A real wallet, or a real seal on Ethereum. The wallet was a scripted `window.ethereum`.
- WebKit against the real registry. The WebKit available for these checks had no TLS support, so it could only reach the local chain.
- The phone links inside the MetaMask, Coinbase Wallet and Phantom apps.
- Screen readers, physical phones and native browser zoom. Text at 200% was checked for the previous version only.
- The share image on a live link. `og:image` is a relative path, and some services need an absolute one.

Completion: complete for the stated scope, with the limitations above.
