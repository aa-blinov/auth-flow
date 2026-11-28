# OAuth PKCE Visualizer (TUI)

Keyboard-driven Unix TUI web app built with Svelte 4, Tailwind CSS, and [@monos/ui](https://github.com/aa-blinov/monos-ui) (`gruvbox` theme) to generate RFC 7636 `code_verifier` / `S256` `code_challenge` pairs and step through the full OAuth 2.0 PKCE authorization exchange.

[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![CI](https://github.com/aa-blinov/oauth-pkce-tui/actions/workflows/ci.yml/badge.svg)](https://github.com/aa-blinov/oauth-pkce-tui/actions/workflows/ci.yml)

Live app: [aa-blinov.github.io/oauth-pkce-tui](https://aa-blinov.github.io/oauth-pkce-tui/)

---

## Quick start

```bash
git clone https://github.com/aa-blinov/oauth-pkce-tui.git
cd oauth-pkce-tui
npm install
npm run dev
```

## What it does

- **Real Web Crypto PKCE:** generates RFC 7636 `code_verifier` (43–128 chars) via `crypto.getRandomValues` and derives `S256` `code_challenge` via `crypto.subtle.digest('SHA-256', ...)`.
- **4-step exchange simulator:** inspect Step 01 (Verifier & Challenge), Step 02 (Authorize URL), Step 03 (Callback & CSRF `state` verification), and Step 04 (Token `cURL` & server-side `S256` verification).
- **Tamper testing:** simulate a CSRF `state` mismatch or a wrong `code_verifier` to see `400 invalid_grant` rejection in real time.
- **Vim-style keyboard navigation:** `j`/`k` (or `↓`/`↑`) step through the flow, `1`–`4` jump directly, `Enter`/`Space` execute the current step, `r` regenerates, `c` copies the active artifact, `t` toggles dark/light mode, and `Esc` blurs inputs.

## Configuration

| Control / Key | Default | Effect |
| --- | --- | --- |
| `j` / `k` | Step 01 | Move down / up through the 4 exchange steps |
| `Enter` / `Space` | — | Advance or execute the current step simulation |
| `r` | — | Regenerate `code_verifier` and `state` |
| `t` | `dark` | Toggle `gruvbox` dark/light mode (saved in `localStorage`) |

## How it works

Crypto and OAuth URL/cURL builders live in [src/lib/pkce.js](src/lib/pkce.js), box-drawing frames live in [src/lib/TuiBox.svelte](src/lib/TuiBox.svelte), and the keyboard-driven TUI state lives in [src/App.svelte](src/App.svelte). See [docs/architecture.md](docs/architecture.md).

## Development

```bash
npm run dev     # start Vite dev server
npm run check   # run svelte-check
npm run build   # build static bundle to dist/
```

## License

[MIT](LICENSE)
