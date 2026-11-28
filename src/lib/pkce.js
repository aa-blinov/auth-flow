const UNRESERVED = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';

export const PROVIDER_PRESETS = [
  {
    value: 'generic',
    label: 'Generic OIDC',
    authEndpoint: 'https://auth.example.com/oauth2/authorize',
    tokenEndpoint: 'https://auth.example.com/oauth2/token',
    scope: 'openid profile email',
    clientId: 'pkce_demo_web_client',
    redirectUri: 'https://app.example.com/callback'
  },
  {
    value: 'github',
    label: 'GitHub OAuth',
    authEndpoint: 'https://github.com/login/oauth/authorize',
    tokenEndpoint: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
    clientId: 'Ov23liDemoPkceApp01',
    redirectUri: 'http://localhost:5173/auth/callback'
  },
  {
    value: 'google',
    label: 'Google OAuth 2.0',
    authEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenEndpoint: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
    clientId: '104928371-demo.apps.googleusercontent.com',
    redirectUri: 'http://127.0.0.1:8080/callback'
  },
  {
    value: 'keycloak',
    label: 'Keycloak Realm',
    authEndpoint: 'https://sso.internal/realms/prod/protocol/openid-connect/auth',
    tokenEndpoint: 'https://sso.internal/realms/prod/protocol/openid-connect/token',
    scope: 'openid profile roles',
    clientId: 'spa-dashboard',
    redirectUri: 'https://dash.internal/oauth/cb'
  }
];

function randomString(length, alphabet = UNRESERVED) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateVerifier(length = 64) {
  const clamped = Math.max(43, Math.min(128, Number(length) || 64));
  return randomString(clamped, UNRESERVED);
}

export function generateState() {
  return randomString(24, 'abcdefghijklmnopqrstuvwxyz0123456789');
}

export function generateAuthCode() {
  return `ac_${randomString(32, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789')}`;
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function derivePkce(verifier, method = 'S256') {
  const encoder = new TextEncoder();
  const data = encoder.encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  const sha256Hex = bytesToHex(bytes);
  const s256Challenge = bytesToBase64Url(bytes);
  return {
    sha256Hex,
    s256Challenge,
    challenge: method === 'plain' ? verifier : s256Challenge
  };
}

export function buildAuthorizeUrl(cfg, challenge, method, state) {
  const base = (cfg.authEndpoint || 'https://auth.example.com/oauth2/authorize').trim();
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: cfg.clientId.trim() || 'pkce_demo_web_client',
    redirect_uri: cfg.redirectUri.trim() || 'https://app.example.com/callback',
    scope: cfg.scope.trim() || 'openid profile',
    state: state.trim(),
    code_challenge: challenge,
    code_challenge_method: method
  });
  return `${base}?${params.toString()}`;
}

export function buildCallbackUrl(redirectUri, code, state) {
  const base = (redirectUri || 'https://app.example.com/callback').trim();
  const params = new URLSearchParams({ code, state });
  return `${base}?${params.toString()}`;
}

export function buildTokenCurl(cfg, code, verifier) {
  const endpoint = (cfg.tokenEndpoint || 'https://auth.example.com/oauth2/token').trim();
  return [
    `curl -sS -X POST "${endpoint}" \\`,
    `  -H "Content-Type: application/x-www-form-urlencoded" \\`,
    `  -d "grant_type=authorization_code" \\`,
    `  -d "client_id=${cfg.clientId.trim() || 'pkce_demo_web_client'}" \\`,
    `  -d "redirect_uri=${cfg.redirectUri.trim() || 'https://app.example.com/callback'}" \\`,
    `  -d "code=${code}" \\`,
    `  -d "code_verifier=${verifier}"`
  ].join('\n');
}
