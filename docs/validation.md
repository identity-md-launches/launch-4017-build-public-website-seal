# Validation

The builder's own checks of the final source and `dist/`, run on 29 December 2026. They are not an independent audit.

## Scope and assumptions

- Reviewed: Verify, Create a seal, Seals, single seal, Token, the not-found page and the wallet sheet, before launch and with a live registry.
- The token and registry are not deployed. The live states ran against a test contract on a local chain, never a real Seal contract.
- The registry interface in `src/lib/registry.ts` is a proposal. The deployed contract may differ; the README says what to change.
- The requester asked for the injected browser wallet only, so the network's usual Coinbase Smart Wallet row is left out.

## Results

| Check | Result |
| --- | --- |
| `npm run build` (runs `tsc --noEmit`, then Vite) | Passed |
| `npm test` | 10 of 10 passed |
| `tests/e2e/run.mjs`, Chromium | 96 of 96 passed |
| `tests/e2e/run.mjs`, WebKit | 96 of 96 passed, run in two parts |
| Design probe (`taste.mjs`, 320, 390 and 1440 wide) | 16 of 16 passed |
| Text contrast from rendered pixels, Chromium, 320 to 1440 wide | 1,452 text boxes, none below 4.5:1 (3:1 for large text) |
| The same in WebKit, 390 and 1440 wide | 575 text boxes, none below |
| Text at 200%, 390 and 1280 wide | No horizontal scroll |
| `npm audit` | 0 known vulnerabilities |

The browser suite serves `dist/` under a subpath and covers:

- Before launch: no verdict, no address, no request leaves the site, empty states, TBA, trade link.
- Verify: INTACT for matching text and files, by number and by hash. Changed for one extra space. An edit withdraws the verdict. Check again.
- No verdict when the seal does not exist, a typed hash is not stored, the registry stops answering, or the registry uses another hash method.
- Verification with a wallet present sends the wallet no requests.
- Create: hash shown before signing and equal to the stored one, network switch, declined signature, success, refused duplicate.
- Wallet: declined connection, silent restore, disconnect, Escape and focus return, phone links.
- Seals: 20 per page, older seals, no row marked Changed without a check.
- 50 combinations of page, width (320 to 1440) and state, measured for overflow.

## Better Interface review

| Domain | Coverage |
| --- | --- |
| Accessibility | Checked: labels, names, tab order and focus rings on Verify, dialog focus, live status text, reduced motion, 200% text |
| Layout | Checked at 320, 390, 768, 1024 and 1440. Right-to-left not applicable (English only) |
| Writing | Checked: labels, errors, empty states, and the brief's limits on claims |
| Typography | Checked: five sizes, three weights, wrapping, bundled fonts |
| Colors | Checked: contrast measured on rendered pixels. One dark theme |
| UI | Checked: rest, disabled, focus, loading, empty, error and both verdict states. Hover, press and slowed animation read from source only |

### Findings, all fixed

| Severity | Finding | Fix |
| --- | --- | --- |
| High | Streaks crossed text outside panels; contrast fell to 1.04:1 at the worst pixel | Text sections moved into panels (`src/pages/Verify.tsx:14`, `src/pages/Create.tsx:125`), solid footer (`src/styles.css:114`), sharp streaks masked behind page heads (`src/styles.css:214`) |
| Medium | Streak lines showed through the glass in WebKit | Denser panels (`src/styles.css:6`) |
| Medium | Six font weights | Reduced to 400, 600 and 700 (`src/styles.css`) |
| Medium | Removing an uploaded file dropped keyboard focus, and its label pointed at nothing | Focus returns to the text box (`src/components/SourceField.tsx:41`, `:62`) |
| Medium | Verify scrolled sideways by 15px at 390 wide with 200% text | Headings and status can wrap (`src/styles.css:83`) |
| Low | Short addresses broke across two lines on phones | No wrapping in address cells (`src/styles.css:176`) |
| Low | Stamp crowded the status at 320 wide | Stamp scales with width (`src/styles.css:157`) |

## Not checked

- A real Seal registry or token, a real public RPC, or a real wallet. The wallet was a scripted `window.ethereum`.
- The phone links inside the MetaMask, Coinbase Wallet and Phantom apps.
- Screen readers, physical phones, Firefox and native browser zoom.
- The share image on a live link. `og:image` is a relative path until the site has an address, and some services need an absolute one.

Completion: complete for the stated scope, with the limitations above.
