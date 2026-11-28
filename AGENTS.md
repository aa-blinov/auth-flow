# AGENTS.md — agent context for `oauth-pkce-tui`

Keyboard-driven Unix TUI visualizer for OAuth 2.0 PKCE (`RFC 7636`) built with Svelte 4, Tailwind CSS, and `@monos/ui`.

## Run / build / test

```bash
npm ci
npm run check
npm run build
```

## Where things live

| Path | What it is |
| --- | --- |
| `src/App.svelte` | Main TUI layout, vim `j/k` keybindings, 4-step exchange inspector, status bar |
| `src/lib/TuiBox.svelte` | Box-drawing (`┌─┐│└─┘`) frame wrapper using `@monos/ui` tokens |
| `src/lib/pkce.js` | Web Crypto `code_verifier` & `S256` `code_challenge`, URL/cURL builders, provider presets |
| `docs/` | Architecture and screenshot notes |

## Traps

- **Keep `base: './'` in `vite.config.js`.** Required for GitHub Pages subpath hosting under `/oauth-pkce-tui/`.
- **Do not hijack keys while typing.** Keyboard shortcuts (`j`, `k`, `r`, `c`, `t`, `1-4`) must ignore events when focus is inside `INPUT`, `TEXTAREA`, or `SELECT` (except `Esc` to blur).
