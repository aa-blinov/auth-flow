# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers, security engineers, and technical leads debugging or demonstrating OAuth 2.0 PKCE (`RFC 7636`) flows.

## Product Purpose

Let developers generate real `code_verifier` and `S256` `code_challenge` pairs, inspect every step of the OAuth 2.0 PKCE exchange, test CSRF `state` and `code_verifier` tamper rejection, and copy ready-to-run authorization URLs or `curl` commands.

## Positioning

Combines genuine browser Web Crypto (`crypto.getRandomValues`, `crypto.subtle.digest`) with a keyboard-first Unix TUI (`j/k` navigation and box-drawing borders) built on `@monos/ui`.

## Operating Context

Static web application deployed on GitHub Pages (`https://aa-blinov.github.io/oauth-pkce-tui/`) and runnable locally with Vite (`npm run dev`).

## Capabilities and Constraints

- 100% client-side execution using Web Crypto API; no backend or OAuth secrets required.
- Simulates authorization code issuance, CSRF `state` verification, and server-side `S256` challenge verification locally.
- Persists theme preference (`dark`/`light`) in `localStorage`.

## Brand Commitments

- Keep every panel framed with crisp box-drawing borders and full keyboard accessibility.
- Never transmit generated `code_verifier` values over any network.

## Evidence on Hand

- `svelte-check` passed with `0 errors and 0 warnings` and `vite build` succeeded cleanly.
- Keyboard-driven `j`/`k` and `Enter` walkthrough from Step 01 to `200 OK - PKCE VERIFIED`, plus `390×844` mobile layout verified in Playwright.

## Product Principles

- **Keyboard first:** `j/k`, `1-4`, `Enter`, `r`, `c`, `t`, and `Esc` operate the entire flow.
- **Cryptographic honesty:** every hash and Base64URL challenge is computed live with Web Crypto.

## Accessibility & Inclusion

- Every navigation step and control works with both mouse/touch and keyboard (`Tab`, `Enter`, `Space`, and vim `j/k` shortcuts).
- Uses `@monos/ui` `gruvbox` dark and light themes for WCAG AA contrast.
