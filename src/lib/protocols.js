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
  }
];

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
