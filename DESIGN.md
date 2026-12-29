# Design

Describes the final source. Tokens and all styles are in `src/styles.css`.

## Overview

Seal is a tool for checking one thing: whether a copy matches a sealed hash. The look follows the brief: black background, dark glass panels, silver edges, cyan light streaks and a metallic seal stamp.

One idea carries the interface. The stamp's face is blank until your copy matches, and the check mark is struck only on INTACT. Do not show a struck stamp next to an unverified result. The struck logo is used only as the brand mark (header, Token page, favicon, share image).

System rules: work sits in panels, one filled button per view, hashes in monospace, short plain sentences.

## Colors

`:root` in `src/styles.css`, in `oklch()`.

| Token | Job |
| --- | --- |
| `--bg` `#000` | Page and footer |
| `--bg-panel` `oklch(0.19 0.014 225 / 0.74)` | Glass panel over the streaks |
| `--bg-field`, `--bg-control`, `--bg-control-hover`, `--bg-sheet` | Inputs, neutral buttons, wallet sheet |
| `--text` `oklch(0.97 0.004 220)`, `--text-muted` `oklch(0.79 0.012 220)` | Primary and secondary text |
| `--on-accent` | Text on the filled button |
| `--edge` | Silver gradient for panel edges only |
| `--line`, `--line-field` | Row dividers; control borders |
| `--accent` `oklch(0.87 0.125 210)`, `--accent-hover` | Links and the filled button |
| `--intact` `oklch(0.87 0.17 155)` | INTACT only |
| `--changed` `oklch(0.79 0.14 50)` | Changed, and error text |

Focus rings use `--text`. The streaks in `src/components/Backdrop.tsx` are the only decorative cyan, plus one short glint on the stamp. The metal colors live in `src/components/Stamp.tsx`. Measured contrast is in `docs/validation.md`.

## Typography

- **Archivo Variable** (weight and width axes) for everything except data. Headings use `font-stretch` 118 to 125%; body text is normal width.
- **JetBrains Mono Variable** (`.mono`) for hashes, addresses and code.
- Both are bundled from Fontsource in `src/main.tsx`.

| Token | Size | Use |
| --- | --- | --- |
| `--size-small` | 14px | Notes, hashes, upload buttons |
| `--size-body` | 16px, line height 1.5 | Text, inputs, buttons |
| `--size-title` | 20px | `h2`, wordmark, desktop hero line |
| `--size-page` | 28px | `h1` on inner pages, status |
| `--size-display` | 32 to 64px, fluid | Verify `h1` only |

Weights are 400, 600 and 700. Headings are balanced; paragraphs stop at 62 to 65 characters. Full hashes wrap with `.value`; lists show `0x1234…abcd` with the full value in the title and on the seal page. Labels can be 80 characters with no spaces, so any element that shows one needs `.wrap` or `.facts dd`, which break anywhere. Tables use tabular figures.

## Layout

- Spacing: `--s1` to `--s7` (4, 8, 12, 16, 24, 40, 72px). Panels are 24px apart.
- Content width is 1200px including gutters of 16px, or 24px from 45rem.
- `.stack` is one column with 16px gaps. `.split` is the paired form and card.

| Width | Change |
| --- | --- |
| Under 45rem | Two-row header, full-width primary button, the Seals table becomes labelled blocks, the wallet sheet sits at the bottom |
| 45rem and up | One-row header, 24px panel padding, paired text panels, centred wallet sheet |
| 60rem and up | `.split` and the hash method become two columns |

Below 60rem, page heads span the full width, so the sharp streaks (`.cores`) are masked out behind them and only the soft glow remains. Text outside a panel must stay clear of the sharp streaks.

## Elevation & Depth

Depth comes from translucency, not shadows. `.panel` blurs what is behind it and draws its silver edge with a masked `::before`. The backdrop is fixed behind everything. The footer is solid black across the full width. The wallet sheet is an opaque native `<dialog>`. With `prefers-reduced-transparency`, panels become opaque.

## Shapes

Panels and the sheet use a 22px radius; buttons, inputs and rows use 12px. The stamp is a rounded square with a milled rim. Icons (`src/components/Icons.tsx`) are 1.75px outlines in `currentColor`.

## Components

- **Button** (`.button`, `.button.primary`): 44px high, 48px for a primary action in a panel. Hover, press (scale 0.96), focus and disabled states.
- **Text button** (`.text-button`): small secondary actions, such as Upload file and Copy.
- **Header, Footer** (`src/components/Header.tsx`): current page is marked with `aria-current` and a cyan underline.
- **WalletSheet** (`src/components/WalletSheet.tsx`): wallet list, phone links, or the connected account with network switch and Disconnect. Closes with Escape, the backdrop or the close button, and returns focus.
- **SourceField** (`src/components/SourceField.tsx`): paste or upload, with the live hash and byte count below. `useDigest` does the hashing.
- **Label field** (`src/pages/Create.tsx`): a plain input in `.field` with its error in `.error` below, then the permanent note. The error appears while the label is over 80 code points (`src/lib/label.ts`), sets `aria-invalid`, and takes focus if the form is submitted.
- **Checker** (`src/components/Checker.tsx`): check form plus verification card. Pass `seal` when the record is already known.
- **Facts** (`dl.facts`): label and value rows.
- **Address row** (`AddressOrTba` in `src/pages/Token.tsx`): a full address in `.mono.value`, then Copy and an Explorer link in `.address`, which wraps them below the address when space is short. Copy reports its result in a `role="status"` note. With no address it shows TBA. The note that the token address is not published appears only when the setting is empty, not when it failed to load.
- **SealTable** (`src/components/SealTable.tsx`): `RecentSeals`, `SealList`, `Empty`, `LoadError`.
- **Stamp** (`src/components/Stamp.tsx`): `size`, `struck`, `title`.

The strike animation runs once for 320ms and only when reduced motion is not requested. Statuses always pair color with an icon and a word.

## Do's and Don'ts

- Do put new content in a `.panel`. It keeps text readable over the streaks.
- Do use `--intact` and `--changed` only for the result of a real comparison, plus `--changed` for errors.
- Do say what is missing (TBA, not live yet) instead of showing sample data.
- Don't put a panel inside a panel, or add shadows.
- Don't add a second filled button to a view, or a sixth text size.
- Don't place an X behind the logo.

To add a page: add its route in `src/lib/site.tsx`, its title and case in `src/App.tsx`, then start with `.page-head` (an `h1` with `tabIndex={-1}` and a `.lede`) followed by one or more `.panel.stack` sections.
