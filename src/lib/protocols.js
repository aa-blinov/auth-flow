export const STEP_GUIDES = {
  pkce: [
    {
      what: 'Your app creates a random secret password (code_verifier) and hashes it into a public lock (code_challenge).',
      why: 'Public apps (SPA, mobile, CLI) cannot safely store a client_secret. Sending only the one-way SHA-256 hash first lets the server verify the app later without ever exposing the secret over the browser.',
      terms: [
        { term: 'code_verifier', hint: 'Random 43-128 char secret kept in app memory' },
        { term: 'S256', hint: 'One-way SHA-256 hash + Base64URL encoding' }
      ],
      tryIt: 'Switch S256 to plain or click Regenerate [r], then press [Enter] to continue.'
    },
    {
      what: 'The app opens the Authorization Server in the browser with code_challenge and a random state token.',
      why: 'The user logs in directly on the trusted Authorization Server, never giving their password to your app. Meanwhile, the server stores code_challenge so only the owner of code_verifier can finish.',
      terms: [
        { term: '302 Redirect', hint: 'Browser navigation back to your redirect_uri' },
        { term: 'state', hint: 'Random CSRF token verified when the browser returns' }
      ],
      tryIt: 'Inspect the query params in Authorization URL, then press [Enter] to simulate user consent.'
    },
    {
      what: 'The browser returns to redirect_uri with a one-time authorization code and the same state value.',
      why: 'Before trusting the code, the app checks callbackState === state. This blocks CSRF attacks where an attacker tricks a user browser into using the attacker login code.',
      terms: [
        { term: 'auth_code', hint: 'Short-lived, single-use ticket (useless without verifier)' },
        { term: 'CSRF check', hint: 'Matching state proves this redirect came from your flow' }
      ],
      tryIt: 'Verify that state matches, then press [Enter] to exchange the code for a token.'
    },
    {
      what: 'The app sends code + the original code_verifier to POST /token; the server hashes it and checks against code_challenge.',
      why: 'Even if malware or a malicious browser extension intercepts the auth_code from the redirect URL, it cannot exchange it without the secret code_verifier.',
      terms: [
        { term: 'POST /token', hint: 'Direct back-channel request returning access_token' },
        { term: 'S256 match', hint: 'Server verifies SHA256(verifier) == stored challenge' }
      ],
      tryIt: 'Try editing code_verifier on Step 01 and re-running Exchange & Verify to watch the server reject a mismatch.'
    }
  ],
  oidc: [
    {
      what: 'The app generates PKCE secrets plus two session-bound tokens: state (for CSRF) and nonce (for ID Token replay).',
      why: 'OAuth 2.0 only grants API access; OpenID Connect adds identity (who the user is). The nonce binds the returned identity JWT to this exact login attempt.',
      terms: [
        { term: 'RP / APP', hint: 'Relying Party — your app asking who the user is' },
        { term: 'nonce', hint: 'Random value echoed inside the signed id_token JWT' }
      ],
      tryIt: 'Press [Enter] to build the OIDC authorization URL with scope=openid.'
    },
    {
      what: 'The browser redirects to the OIDC Provider with scope=openid, code_challenge, state, and nonce.',
      why: 'Including openid tells the provider to return an id_token alongside the access_token, while code_challenge protects the authorization code in transit.',
      terms: [
        { term: 'scope=openid', hint: 'Required scope that activates OpenID Connect identity' },
        { term: 'OIDC Provider', hint: 'Trusted identity server that signs the JWT' }
      ],
      tryIt: 'Press [Enter] to simulate user login and consent on the provider.'
    },
    {
      what: 'The provider redirects back with a one-time code and echoes state so the app can validate the session.',
      why: 'No user identity or access token ever appears in the browser URL bar; only a short-lived code is passed back to the app.',
      terms: [
        { term: 'callback', hint: 'Your app endpoint receiving code and state' },
        { term: 'state', hint: 'Prevents cross-site login injection (CSRF)' }
      ],
      tryIt: 'Press [Enter] to exchange the code and decode the returned id_token.'
    },
    {
      what: 'POST /token returns both access_token and a signed id_token (JWT); the app checks signature and payload.nonce.',
      why: 'Decoding the JWT reveals user claims (sub, email, aud). Verifying nonce ensures an attacker cannot replay an old captured id_token.',
      terms: [
        { term: 'id_token', hint: 'Signed JWT proving user identity (header.payload.sig)' },
        { term: 'sub / aud', hint: 'Subject (user ID) and Audience (your client_id)' }
      ],
      tryIt: 'Inspect the decoded JWT header and payload claims below.'
    }
  ],
  client_creds: [
    {
      what: 'A trusted backend service loads its client_id and client_secret from server environment variables.',
      why: 'There is no human user and no browser here — two backend services are authenticating directly. A client_secret must NEVER be shipped in frontend JS or mobile apps.',
      terms: [
        { term: 'M2M', hint: 'Machine-to-Machine communication without a user' },
        { term: 'client_secret', hint: 'Long-lived server credential kept strictly on backend' }
      ],
      tryIt: 'Press [Enter] to move to the server-to-server token request.'
    },
    {
      what: 'The backend sends POST /token with grant_type=client_credentials and HTTP Basic Auth credentials.',
      why: 'Because the backend can keep secrets and talk directly over HTTPS, it skips browser redirects and PKCE completely.',
      terms: [
        { term: 'Basic Auth', hint: 'Base64(client_id:client_secret) in Authorization header' },
        { term: 'client_credentials', hint: 'OAuth grant type for service accounts' }
      ],
      tryIt: 'Press [Enter] to execute the token request and receive a Bearer JWT.'
    },
    {
      what: 'The Auth Server validates the secret and issues a short-lived Bearer access_token for the requested scopes.',
      why: 'Instead of sending client_secret to every microservice, the backend uses a scoped, expiring Bearer token.',
      terms: [
        { term: 'Bearer token', hint: 'Anyone holding this token can use its granted scopes' },
        { term: 'expires_in', hint: 'Lifetime in seconds (e.g. 3600s = 1 hour)' }
      ],
      tryIt: 'Press [Enter] to call the protected Resource API with this token.'
    },
    {
      what: 'The backend calls GET /v1/data with Authorization: Bearer <token> and gets 200 OK.',
      why: 'The Resource API only needs to verify the token signature/claims and scopes — it never needs to know the backend client_secret.',
      terms: [
        { term: 'Resource API', hint: 'Protected service validating the Bearer token' },
        { term: '200 OK', hint: 'Authorized response for the machine client' }
      ],
      tryIt: 'Review both the cURL request and JSON response returned by the API.'
    }
  ],
  device: [
    {
      what: 'The CLI or smart TV calls POST /device/code to get a long device_code (secret) and a short user_code.',
      why: 'Devices without a full browser or keyboard cannot handle normal OAuth login forms, so login is split onto a second device (phone/laptop).',
      terms: [
        { term: 'user_code', hint: 'Short 8-char code shown on screen for human typing' },
        { term: 'device_code', hint: 'Private code the TV/CLI uses to poll for approval' }
      ],
      tryIt: 'Press [Enter] to request a device_code and user_code pair.'
    },
    {
      what: 'The user opens verification_uri on their phone or laptop, enters user_code, and approves the device.',
      why: 'The user logs in comfortably on their own trusted device with password managers/passkeys, without typing passwords on a TV remote.',
      terms: [
        { term: 'verification_uri', hint: 'Short URL displayed on the CLI/TV screen' },
        { term: '2nd device', hint: 'Phone or browser where user authentication happens' }
      ],
      tryIt: 'Press [Enter] to simulate the user approving the code in their browser.'
    },
    {
      what: 'Meanwhile, the CLI/TV polls POST /token every few seconds with device_code (getting authorization_pending until approved).',
      why: 'Because the Auth Server cannot push directly to a CLI/TV behind NAT, the device polls at a safe interval until the user finishes.',
      terms: [
        { term: 'Polling', hint: 'Repeated POST /token checks every `interval` seconds' },
        { term: 'authorization_pending', hint: 'Normal response while waiting for user approval' }
      ],
      tryIt: 'Press [Enter] to poll /oauth/token now that the user approved.'
    },
    {
      what: 'Once approved, POST /token returns access_token + refresh_token, authorizing the CLI/TV.',
      why: 'A refresh_token lets the device stay signed in long-term without asking the user to re-enter a code every hour.',
      terms: [
        { term: 'access_token', hint: 'Short-lived token for API calls' },
        { term: 'refresh_token', hint: 'Long-lived token to silently renew access_token' }
      ],
      tryIt: 'Press [r] to reset and try another protocol with [h]/[l].'
    }
  ],
  refresh: [
    {
      what: 'The client calls the API with an expired access_token and gets 401 Unauthorized, so it prepares its stored refresh_token_v1.',
      why: 'Access tokens are intentionally short-lived (5-15 min) so leaked tokens expire fast. Refresh tokens let the app renew access silently without asking the user to log in again.',
      terms: [
        { term: '401 Unauthorized', hint: 'API signal that access_token is expired or invalid' },
        { term: 'refresh_token', hint: 'Longer-lived credential used only against /token' }
      ],
      tryIt: 'Press [Enter] to send refresh_token_v1 to POST /token.'
    },
    {
      what: 'The client sends POST /token with grant_type=refresh_token and refresh_token_v1.',
      why: 'Notice the client never sends refresh_token to the Resource API — only to the trusted Auth Server over HTTPS.',
      terms: [
        { term: 'grant_type=refresh_token', hint: 'OAuth 2.0 grant for silent token renewal' },
        { term: 'Silent renew', hint: 'User stays logged in with zero browser redirects' }
      ],
      tryIt: 'Press [Enter] to rotate the token and receive a fresh v2 pair.'
    },
    {
      what: 'The Auth Server marks refresh_token_v1 as used (invalid) and returns a brand-new access_token_v2 + refresh_token_v2.',
      why: 'In OAuth 2.1, public clients must use Refresh Token Rotation (single-use refresh tokens) or sender-constrained tokens so a stolen token cannot be used indefinitely alongside the real user.',
      terms: [
        { term: 'Rotation', hint: 'Every refresh issues a new refresh_token and burns the old one' },
        { term: 'Single-use', hint: 'Old refresh_token_v1 becomes invalid immediately' }
      ],
      tryIt: 'Press [Enter] to call the API with access_token_v2, or simulate an attacker replaying v1.'
    },
    {
      what: 'The client calls GET /v1/data with access_token_v2 (200 OK). If anyone replays old refresh_token_v1, the server revokes the entire session family.',
      why: 'Reuse detection is the superpower of rotation: if an attacker steals v1 and uses it after the real app rotated to v2, the server sees a burned token and locks out both.',
      terms: [
        { term: 'Reuse detection', hint: 'Replaying a burned refresh_token revokes the whole family' },
        { term: 'invalid_grant', hint: '400 error returned when a rotated token is reused' }
      ],
      tryIt: 'Click "Simulate Replay of v1 (Theft)" below to watch reuse detection revoke the session.'
    }
  ],
  bff: [
    {
      what: 'The browser clicks Login, and the BFF server generates PKCE + state and redirects to the Auth Server.',
      why: 'In the OAuth 2.0 Browser-Based Apps BCP, keeping tokens out of browser JavaScript protects against XSS token theft. The BFF acts as a confidential client on your backend.',
      terms: [
        { term: 'BFF', hint: 'Backend-for-Frontend proxy owning OAuth tokens on the server' },
        { term: 'XSS isolation', hint: 'Browser JS never sees access_token or refresh_token' }
      ],
      tryIt: 'Press [Enter] to start the BFF login redirect.'
    },
    {
      what: 'After login, the Auth Server redirects the browser to the BFF callback URL with a one-time code.',
      why: 'Because the redirect_uri points to the BFF backend, the authorization code goes straight to the server rather than staying in client-side SPA code.',
      terms: [
        { term: 'Confidential client', hint: 'Backend app that safely holds a client_secret' },
        { term: 'callback', hint: 'BFF endpoint receiving code + state over HTTPS' }
      ],
      tryIt: 'Press [Enter] to simulate the Auth Server returning the code to the BFF.'
    },
    {
      what: 'The BFF exchanges code + code_verifier + client_secret at POST /token, stores tokens server-side, and sets an HttpOnly cookie.',
      why: 'Combining PKCE with client_secret gives defense-in-depth, and an HttpOnly; Secure; SameSite=Lax cookie cannot be read by document.cookie.',
      terms: [
        { term: 'HttpOnly cookie', hint: 'Browser sends it automatically; JS cannot read it' },
        { term: 'SameSite=Lax', hint: 'Protects session cookie against cross-site POST CSRF' }
      ],
      tryIt: 'Press [Enter] to exchange the code on the BFF and issue the session cookie.'
    },
    {
      what: 'The SPA calls /bff/api using the HttpOnly cookie; the BFF attaches the stored Bearer token and calls the downstream API.',
      why: 'Your frontend stays simple with standard cookies, while downstream microservices still receive standard OAuth Bearer JWTs.',
      terms: [
        { term: 'Token mediation', hint: 'BFF swaps session cookie for Bearer token on each call' },
        { term: '200 OK', hint: 'API response proxied back to the browser' }
      ],
      tryIt: 'Press [Enter] to call /bff/api and inspect the proxied request.'
    }
  ],
  exchange: [
    {
      what: 'Service A receives an incoming user access_token (aud: orders-api) and needs to call Service B (billing-api).',
      why: 'Forwarding the original broad token across microservices violates least privilege — if Service B is compromised, it could replay the token elsewhere.',
      terms: [
        { term: 'subject_token', hint: 'Original user token received by Service A' },
        { term: 'STS', hint: 'Security Token Service (Auth Server) issuing exchanged tokens' }
      ],
      tryIt: 'Press [Enter] to build the RFC 8693 Token Exchange request.'
    },
    {
      what: 'Service A calls POST /token with grant_type=token-exchange, subject_token, and audience=billing-api.',
      why: 'Service A authenticates itself (client_credentials / Basic Auth) and asks the STS to mint a narrower token specifically for Service B.',
      terms: [
        { term: 'token-exchange', hint: 'urn:ietf:params:oauth:grant-type:token-exchange' },
        { term: 'audience', hint: 'Target service (billing-api) allowed to accept the new token' }
      ],
      tryIt: 'Press [Enter] to exchange the token at the STS.'
    },
    {
      what: 'The STS validates both Service A and subject_token, then returns a downscoped token with aud=billing-api and an act claim.',
      why: 'The act (actor) claim records that Service A is acting on behalf of the user (sub), giving Service B full auditability.',
      terms: [
        { term: 'Downscoping', hint: 'Narrower scope (billing:read) and strict target audience' },
        { term: 'act claim', hint: 'Identifies the delegating microservice ({ sub: service-a })' }
      ],
      tryIt: 'Press [Enter] to inspect the exchanged token and call Service B.'
    },
    {
      what: 'Service A calls Service B with the exchanged Bearer token; Service B verifies aud=billing-api and returns 200 OK.',
      why: 'Even if Service B logs or leaks this token, it cannot be used against orders-api because aud and scope are strictly restricted.',
      terms: [
        { term: 'Least privilege', hint: 'Each microservice only gets tokens scoped to its own API' },
        { term: 'On-Behalf-Of', hint: 'User identity (sub) preserved across service hops' }
      ],
      tryIt: 'Compare the original subject_token claims with the downscoped Service B token.'
    }
  ]
};

export const PROTOCOLS = [
  {
    id: 'pkce',
    short: 'PKCE',
    name: 'OAuth 2.0 + PKCE',
    rfc: 'RFC 7636',
    summary: 'Public clients (SPA, mobile, CLI) prove possession of code_verifier without a client_secret.'
  },
  {
    id: 'oidc',
    short: 'OIDC',
    name: 'OpenID Connect (Auth Code + PKCE)',
    rfc: 'OIDC Core 1.0',
    summary: 'Authentication layer on OAuth 2.0 returning a signed id_token (JWT) bound to nonce.'
  },
  {
    id: 'client_creds',
    short: 'M2M',
    name: 'Client Credentials',
    rfc: 'RFC 6749 §4.4',
    summary: 'Server-to-server (machine-to-machine) flow exchanging client_id + secret directly for a token.'
  },
  {
    id: 'device',
    short: 'DEVICE',
    name: 'Device Authorization',
    rfc: 'RFC 8628',
    summary: 'Input-constrained devices (CLI, TV) display a short user_code and poll while user approves elsewhere.'
  },
  {
    id: 'refresh',
    short: 'REFRESH',
    name: 'Refresh Token + Rotation',
    rfc: 'RFC 6749 §6 / OAuth 2.1',
    summary: 'Silently renew expired access_token and detect token theft via single-use refresh_token rotation.'
  },
  {
    id: 'bff',
    short: 'BFF',
    name: 'Backend-for-Frontend (Cookie)',
    rfc: 'OAuth Browser BCP',
    summary: 'Confidential backend holds tokens & client_secret; browser SPA uses an HttpOnly session cookie.'
  },
  {
    id: 'exchange',
    short: 'EXCHANGE',
    name: 'Token Exchange (Microservices)',
    rfc: 'RFC 8693',
    summary: 'Service A exchanges a user token for a downscoped, audience-bound token to call Service B.'
  }
];

export function makeRefreshToken(prefix = 'rt_v1_') {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return prefix + Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export function makeUserCode() {
  const chars = 'BCDFGHJKLMNPQRSTVWXZ';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 8; i++) {
    if (i === 4) out += '-';
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function makeDeviceCode() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(28);
  crypto.getRandomValues(bytes);
  return 'dc_' + Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export function makeClientSecret() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return 'cs_' + Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function toB64UrlJson(obj) {
  const json = JSON.stringify(obj);
  return btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function buildDemoIdToken({ clientId, nonce, issuer = 'https://auth.example.com' }) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT', kid: 'key-2026-01' };
  const payload = {
    iss: issuer,
    sub: 'usr_9481a',
    aud: clientId,
    nonce,
    email: 'dev@example.com',
    iat: now,
    exp: now + 3600
  };
  return {
    jwt: `${toB64UrlJson(header)}.${toB64UrlJson(payload)}.demo_rsa_signature`,
    header,
    payload
  };
}

export function getFlowDiagram(protocolId, activeStep) {
  if (protocolId === 'pkce') {
    return [
      { step: -1, text: '  [CLIENT]                 [BROWSER]                [AUTH / TOKEN]' },
      { step: 0, text: '     │── gen verifier + S256(challenge) ──┐ (kept secret locally)' },
      { step: 1, text: '     │── GET /authorize (challenge, state) ──────────────▶│' },
      { step: 2, text: '     │◀─ 302 redirect_uri?code=...&state=... ────────────│' },
      { step: 3, text: '     │── POST /token (code + code_verifier) ─────────────▶│ verify S256 -> token' }
    ];
  }
  if (protocolId === 'oidc') {
    return [
      { step: -1, text: '  [RP / APP]               [BROWSER]                [OIDC PROVIDER]' },
      { step: 0, text: '     │── gen verifier, state, nonce ─────┐ (stored in session)' },
      { step: 1, text: '     │── GET /authorize (scope=openid, nonce) ──────────▶│' },
      { step: 2, text: '     │◀─ 302 callback?code=...&state=... ────────────────│' },
      { step: 3, text: '     │── POST /token -> access_token + id_token (JWT) ───▶│ verify nonce & sig' }
    ];
  }
  if (protocolId === 'client_creds') {
    return [
      { step: -1, text: '  [BACKEND SERVICE]        [AUTH SERVER]            [RESOURCE API]' },
      { step: 0, text: '     │── load client_id + client_secret ──┐ (never in browser)' },
      { step: 1, text: '     │── POST /token (grant=client_credentials) ──▶│' },
      { step: 2, text: '     │◀─ 200 OK { access_token, expires_in } ───────│' },
      { step: 3, text: '     │── GET /v1/data (Authorization: Bearer ...) ───────────▶│ 200 OK' }
    ];
  }
  return [
    { step: -1, text: '  [CLI / TV]               [AUTH SERVER]            [USER BROWSER]' },
    { step: 0, text: '     │── POST /device/code ────▶│                            │' },
    { step: 1, text: '     │◀─ user_code + uri ───────│◀── user enters user_code ──│' },
    { step: 2, text: '     │── POST /token (polling: authorization_pending...) ──▶│' },
    { step: 3, text: '     │◀─ 200 OK { access_token, refresh_token } ────────────│' }
  ];
}
