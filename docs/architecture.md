# Architecture

`oauth-pkce-tui` is a zero-backend Svelte 4 + Tailwind CSS + `@monos/ui` application:

1. **`src/lib/pkce.js`**
   - `generateVerifier(length)` creates RFC 7636 unreserved strings via `crypto.getRandomValues`.
   - `derivePkce(verifier, method)` computes `SHA-256` hex and `BASE64URL(SHA256(verifier))` via `crypto.subtle.digest`.
   - `buildAuthorizeUrl`, `buildCallbackUrl`, and `buildTokenCurl` format copyable OAuth 2.0 artifacts.

2. **`src/lib/TuiBox.svelte`**
   - Renders Unicode box-drawing borders (`┌─`, `─┐`, `└─`, `─┘`) and dashed rules backed by `@monos/ui` surface tokens.

3. **`src/App.svelte`**
   - Manages the 4-step exchange simulation, tamper scenarios (`tamperCallbackState`, `tamperVerifier`), and global vim-style `j/k` keyboard bindings.
