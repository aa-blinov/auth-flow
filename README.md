# auth-flow-tui — Interactive OAuth 2.1 & OIDC Visualizer (TUI)

Keyboard-driven Unix TUI web app built with Svelte 4, Tailwind CSS, and [@monos/ui](https://github.com/aa-blinov/monos-ui) (`gruvbox` theme) to explore modern auth flows interactively: **OAuth 2.0 + PKCE**, **OpenID Connect (OIDC)**, **Client Credentials (M2M)**, **Device Authorization**, and **Refresh Token + Rotation**.

[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![CI](https://github.com/aa-blinov/auth-flow-tui/actions/workflows/ci.yml/badge.svg)](https://github.com/aa-blinov/auth-flow-tui/actions/workflows/ci.yml)

Live app: [aa-blinov.github.io/auth-flow-tui](https://aa-blinov.github.io/auth-flow-tui/)

---

## Quick start

```bash
git clone https://github.com/aa-blinov/auth-flow-tui.git
cd auth-flow-tui
npm install
npm run dev
```

## What it does

- **5 modern auth protocols:** PKCE (`RFC 7636`), OpenID Connect (`OIDC Core 1.0`), Client Credentials (`RFC 6749 §4.4`), Device Flow (`RFC 8628`), and Refresh Token Rotation (`RFC 6749 §6 / OAuth 2.1`).
- **Animated sequence diagram + interactive textbook:** live packet animation between actors plus a `What / Why / Terms / Try` guide (`g` to toggle) for every step.
- **Real Web Crypto PKCE & tamper testing:** generates RFC 7636 `code_verifier` (43–128 chars) and `S256` `code_challenge`, and lets you simulate CSRF `state` mismatch, `code_verifier` mismatch, or `refresh_token` reuse detection.
- **Vim-style keyboard navigation:** `j`/`k` step, `h`/`l` switch protocol, `1`–`4` jump directly, `Enter`/`Space` execute step, `g` toggle guide, `r` regenerate, `c` copy active artifact, `t` toggle dark/light mode.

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
