# Validation

The builder's own checks of the final source and `dist/`, run on 29 December 2026. They are not an independent audit.

## Scope and assumptions

- This update adds the live $SEAL token to the site: its address on the Token page, and its IMD Explorer page behind "Trade on IMD". The design, registry and chain settings are unchanged.
- No transaction was sent to Ethereum. Sealing was tested on a local chain that held the registry's deployed code.
- The page shows the token address with checksum capitals, as it already did for the registry. It is the same address as the lowercase one in `seal.config.json`.
- An earlier request asked for the injected browser wallet only, so the network's usual Coinbase Smart Wallet row is left out.

## The live token

`0x1415bc9f7a8b051405f8214651bb9e6b749c9b6a`, chain 1.

| Check | Result |
| --- | --- |
| Contract at the address | Present. `name` is Seal, `symbol` is SEAL, `decimals` is 18 |
| The token page on explorer.imd.fun | Opens (HTTP 200). Its title is "IMD › Explorer › $SEAL" and it names the same address |
| `public/seal.config.json` and `dist/seal.config.json` | Identical, with the requested values |

## Results

The browser was headless Chromium 158, driven by Playwright 1.64.1.

| Check | Result |
| --- | --- |
| `npm run build` (runs `tsc --noEmit`, then Vite) and `npm run typecheck` | Passed. A second build matched `dist/` exactly |
| `npm test` | 14 of 14 passed |
| `tests/e2e/live.mjs`, the real registry and token | 49 of 49 passed |
| `tests/e2e/run.mjs`, local chain | 108 of 108 passed |
| Design probe (`taste.mjs`, 320, 390 and 1440 wide), entry page only | 16 of 16 passed |

What the Token page checks cover, at 320, 390, 768 and 1440 wide against the real settings:

- Token CA and Seal registry each show their configured address, and no other address appears.
- TBA and the "not published" note are gone.
- "Trade on IMD" links to the token page. Both Explorer links use the matching address.
- Copy, pressed from the keyboard, puts the token address on the clipboard and says "Copied".
- Nothing scrolls sideways. There were no console errors.

The other flows were run again: INTACT and Changed, no verdict when the registry cannot answer, wallet connection, network switch, declined signature, label limits, paging, and 50 page, width and state combinations measured for overflow.

## Better Interface review

The review covered the Token page, which is the only page that changed. Screenshots were viewed at 320, 390, 768 and 1440 wide. The first screen of the entry page was also viewed at 390: it shows the check form and its button.

| Domain | Coverage |
| --- | --- |
| Accessibility | Checked: Copy and Explorer have names that tell the two addresses apart. Copy works from the keyboard, its focus ring was viewed, and its result is in a status region |
| Layout | Checked: the address wraps at 320, 390 and 768 and fits one line at 1440. Right-to-left not applicable (English only) |
| Writing | Checked: no text still says the token is unpublished |
| Typography | Checked: the address uses the existing monospace size. No new sizes or weights |
| Colors | Checked: no new colors. Contrast was not measured again on the Token page. One dark theme |
| UI | Checked: copied, refused setting and empty setting states. Hover and press read from source only |

### Findings

| Severity | Finding | Result |
| --- | --- | --- |
| Medium | If the settings file was refused or did not load, Token said the official address "is not published yet" and to treat others as unofficial. That is now false | Fixed: the note is hidden when there is a settings error (`src/pages/Token.tsx:27`) |
| Low | On Token at 390 by 844, the address now takes three lines, so only the top edge of "Trade on IMD" shows before scrolling | Open: the design was to stay the same |
| Medium | Because repeats are allowed, pressing Create seal again after a success starts a second paid transaction. The wallet still asks first | Open from the previous version: preventing it is a product decision |
| Low | The transaction link on a seal page falls back to the registry link once PublicNode refuses the log search | Open from the previous version: needs an RPC with full log history. See the README |

## Not checked

- Trading. The token page was opened, but nothing was bought or sold.
- The token contract's source or behavior, beyond the reads listed above.
- Firefox and WebKit for this update. The previous version was checked in both, partly.
- A real wallet, or a real seal on Ethereum. The wallet was a scripted `window.ethereum`.
- The phone links inside the MetaMask, Coinbase Wallet and Phantom apps.
- Screen readers, physical phones and native browser zoom.
- The share image on a live link. `og:image` is a relative path, and some services need an absolute one.

Completion: complete for the stated scope, with the limitations above.
