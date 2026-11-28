<script>
  import { onMount } from 'svelte';
  import {
    Badge,
    Button,
    SegmentedControl,
    SelectField,
    TextField,
    Toaster,
    toast
  } from '@monos/ui';
  import { BookOpen, Check, Copy, Moon, RefreshCw, Sun } from 'lucide-svelte';
  import TuiBox from './lib/TuiBox.svelte';
  import FlowDiagram from './lib/FlowDiagram.svelte';
  import TextbookCard from './lib/TextbookCard.svelte';
  import {
    PROVIDER_PRESETS,
    buildAuthorizeUrl,
    buildCallbackUrl,
    buildTokenCurl,
    derivePkce,
    generateAuthCode,
    generateState,
    generateVerifier
  } from './lib/pkce.js';
  import {
    PROTOCOLS,
    STEP_GUIDES,
    buildDemoIdToken,
    makeClientSecret,
    makeDeviceCode,
    makeRefreshToken,
    makeUserCode
  } from './lib/protocols.js';

  const MODE_KEY = 'auth-flow:mode';

  function loadInitialMode() {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'dark';
  }

  let mode = loadInitialMode();
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-mode', mode);
  }

  let protocolId = 'pkce'; // 'pkce' | 'oidc' | 'client_creds' | 'device'
  let activeStep = 0; // 0..3
  let preset = 'generic';
  let cfg = {
    authEndpoint: PROVIDER_PRESETS[0].authEndpoint,
    tokenEndpoint: PROVIDER_PRESETS[0].tokenEndpoint,
    clientId: PROVIDER_PRESETS[0].clientId,
    redirectUri: PROVIDER_PRESETS[0].redirectUri,
    scope: PROVIDER_PRESETS[0].scope
  };

  // PKCE & OIDC state
  let verifierLength = '64';
  let method = 'S256';
  let verifier = generateVerifier(64);
  let state = generateState();
  let nonce = generateState();
  let sha256Hex = '';
  let challenge = '';
  let authCode = '';
  let callbackState = '';
  let submittedVerifier = '';
  let verifyResult = null;
  let oidcResult = null;

  // Client Credentials (M2M) state
  let clientSecret = makeClientSecret();
  let m2mToken = '';
  let m2mApiResponse = '';

  // Device Flow state
  let deviceCode = '';
  let userCode = '';
  let deviceApproved = false;
  let deviceToken = '';

  // Refresh Token Rotation state
  let refreshTokenV1 = makeRefreshToken('rt_v1_');
  let refreshTokenV2 = '';
  let refreshAccessV2 = '';
  let refreshApiResponse = '';
  let refreshReuseRevoked = false;

  // BFF (Backend-for-Frontend) state
  let bffCode = '';
  let bffCookie = '';
  let bffApiResponse = '';

  // Token Exchange (RFC 8693) state
  let exchangeSubjectToken = `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
    JSON.stringify({ sub: 'usr_9481a', aud: 'orders-api', scope: 'orders:read billing:read' })
  ).replace(/=+$/g, '')}.sub_sig`;
  let exchangeOutToken = '';
  let exchangeApiResponse = '';

  let copiedKey = '';
  let copiedTimer = null;
  let showGuide = true;

  const lengthOptions = [
    { value: '43', label: '43' },
    { value: '64', label: '64' },
    { value: '96', label: '96' },
    { value: '128', label: '128' }
  ];

  const methodOptions = [
    { value: 'S256', label: 'S256' },
    { value: 'plain', label: 'plain' }
  ];

  const presetOptions = PROVIDER_PRESETS.map((p) => ({ value: p.value, label: p.label }));

  $: currentProtocol = PROTOCOLS.find((p) => p.id === protocolId) || PROTOCOLS[0];
  $: currentGuide = STEP_GUIDES[protocolId]?.[activeStep];

  $: steps =
    protocolId === 'pkce'
      ? [
          { id: 0, num: '01', title: 'Generate Verifier & S256', done: verifier.length >= 43 && Boolean(challenge) },
          { id: 1, num: '02', title: 'Authorization Request', done: Boolean(authCode) },
          { id: 2, num: '03', title: 'Callback & State Check', done: Boolean(authCode) && callbackState === state },
          { id: 3, num: '04', title: 'Token Exchange & Verify', done: Boolean(verifyResult?.ok) }
        ]
      : protocolId === 'oidc'
        ? [
            { id: 0, num: '01', title: 'Verifier, State & Nonce', done: Boolean(nonce && challenge) },
            { id: 1, num: '02', title: 'OIDC Authorize (openid)', done: Boolean(authCode) },
            { id: 2, num: '03', title: 'Callback & State Check', done: Boolean(authCode) && callbackState === state },
            { id: 3, num: '04', title: 'Token + Decode ID Token', done: Boolean(oidcResult?.ok) }
          ]
        : protocolId === 'client_creds'
          ? [
              { id: 0, num: '01', title: 'Client Secret & Basic Auth', done: Boolean(clientSecret) },
              { id: 1, num: '02', title: 'POST /token (M2M)', done: Boolean(m2mToken) },
              { id: 2, num: '03', title: 'Bearer Access Token', done: Boolean(m2mToken) },
              { id: 3, num: '04', title: 'Call Protected API', done: Boolean(m2mApiResponse) }
            ]
          : protocolId === 'device'
            ? [
                { id: 0, num: '01', title: 'Request Device Code', done: Boolean(deviceCode) },
                { id: 1, num: '02', title: 'User Enters user_code', done: deviceApproved },
                { id: 2, num: '03', title: 'Poll Token Endpoint', done: Boolean(deviceToken) },
                { id: 3, num: '04', title: 'Device Token Issued', done: Boolean(deviceToken) }
              ]
            : protocolId === 'refresh'
              ? [
                  { id: 0, num: '01', title: 'Expired Access (401)', done: Boolean(refreshTokenV1) },
                  { id: 1, num: '02', title: 'POST /token (refresh)', done: Boolean(refreshTokenV2) },
                  { id: 2, num: '03', title: 'Rotated Pair Issued', done: Boolean(refreshTokenV2) },
                  { id: 3, num: '04', title: 'Call API / Replay Check', done: Boolean(refreshApiResponse) }
                ]
              : protocolId === 'bff'
                ? [
                    { id: 0, num: '01', title: 'GET /bff/login (PKCE)', done: Boolean(bffCode) },
                    { id: 1, num: '02', title: 'Server Callback (code)', done: Boolean(bffCode) },
                    { id: 2, num: '03', title: 'BFF /token + Cookie', done: Boolean(bffCookie) },
                    { id: 3, num: '04', title: 'SPA -> BFF -> API', done: Boolean(bffApiResponse) }
                  ]
                : [
                    { id: 0, num: '01', title: 'Incoming Subject Token', done: Boolean(exchangeSubjectToken) },
                    { id: 1, num: '02', title: 'POST /token (exchange)', done: Boolean(exchangeOutToken) },
                    { id: 2, num: '03', title: 'Downscoped + act Claim', done: Boolean(exchangeOutToken) },
                    { id: 3, num: '04', title: 'Call Service B (billing)', done: Boolean(exchangeApiResponse) }
                  ];

  $: recomputePkce(verifier, method);

  async function recomputePkce(v, m) {
    if (!v) {
      sha256Hex = '';
      challenge = '';
      return;
    }
    const res = await derivePkce(v, m);
    sha256Hex = res.sha256Hex;
    challenge = res.challenge;
  }

  function switchProtocol(nextId) {
    protocolId = nextId;
    activeStep = 0;
  }

  function applyPreset(nextPreset) {
    preset = nextPreset;
    const found = PROVIDER_PRESETS.find((p) => p.value === nextPreset);
    if (!found) return;
    cfg = {
      authEndpoint: found.authEndpoint,
      tokenEndpoint: found.tokenEndpoint,
      clientId: found.clientId,
      redirectUri: found.redirectUri,
      scope: found.scope
    };
  }

  function regenerateAll() {
    verifier = generateVerifier(Number(verifierLength));
    state = generateState();
    nonce = generateState();
    authCode = '';
    callbackState = '';
    submittedVerifier = '';
    verifyResult = null;
    oidcResult = null;
    clientSecret = makeClientSecret();
    m2mToken = '';
    m2mApiResponse = '';
    deviceCode = '';
    userCode = '';
    deviceApproved = false;
    deviceToken = '';
    refreshTokenV1 = makeRefreshToken('rt_v1_');
    refreshTokenV2 = '';
    refreshAccessV2 = '';
    refreshApiResponse = '';
    refreshReuseRevoked = false;
    bffCode = '';
    bffCookie = '';
    bffApiResponse = '';
    exchangeOutToken = '';
    exchangeApiResponse = '';
    toast({ title: 'Regenerated cryptographic state', duration: 1800 });
  }

  function issueAuthCode() {
    authCode = generateAuthCode();
    callbackState = state;
    submittedVerifier = verifier;
    verifyResult = null;
    oidcResult = null;
    activeStep = 2;
  }

  function tamperCallbackState() {
    if (!authCode) authCode = generateAuthCode();
    callbackState = `${state.slice(0, -4)}evil`;
    verifyResult = null;
    oidcResult = null;
    toast({ title: 'Simulated CSRF state mismatch', tone: 'danger', duration: 2200 });
  }

  function restoreCallbackState() {
    callbackState = state;
    toast({ title: 'Restored matching state', tone: 'success', duration: 1800 });
  }

  async function runTokenExchange() {
    if (!authCode) {
      authCode = generateAuthCode();
      callbackState = state;
    }
    if (!submittedVerifier) submittedVerifier = verifier;

    if (callbackState !== state) {
      const reason = 'CSRF check failed: callback state does not match client state.';
      verifyResult = { ok: false, computed: '', reason };
      oidcResult = { ok: false, reason };
      toast({ title: 'Exchange blocked: state mismatch', tone: 'danger', duration: 2400 });
      return;
    }

    const check = await derivePkce(submittedVerifier, method);
    if (check.challenge === challenge) {
      const token = `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
        JSON.stringify({ sub: 'usr_9481a', scope: cfg.scope, pkce: method })
      ).replace(/=+$/g, '')}.sig`;
      verifyResult = { ok: true, computed: check.challenge, token };
      if (protocolId === 'oidc') {
        const idt = buildDemoIdToken({ clientId: cfg.clientId, nonce });
        oidcResult = { ok: true, accessToken: token, ...idt };
      }
      toast({ title: 'Verified — token issued', tone: 'success', duration: 2000 });
    } else {
      const reason = '400 invalid_grant: SHA256(code_verifier) !== stored code_challenge.';
      verifyResult = { ok: false, computed: check.challenge, reason };
      oidcResult = { ok: false, reason };
      toast({ title: '400 invalid_grant — verifier mismatch', tone: 'danger', duration: 2400 });
    }
  }

  function tamperVerifier() {
    const base = submittedVerifier || verifier;
    submittedVerifier = (base[0] === 'A' ? 'B' : 'A') + base.slice(1);
    void runTokenExchange();
  }

  function runM2mToken() {
    m2mToken = `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
      JSON.stringify({ sub: cfg.clientId, grant: 'client_credentials', scope: cfg.scope })
    ).replace(/=+$/g, '')}.m2m_sig`;
    activeStep = 2;
    toast({ title: 'Issued M2M access_token', tone: 'success', duration: 1800 });
  }

  function callM2mApi() {
    if (!m2mToken) runM2mToken();
    m2mApiResponse = JSON.stringify(
      { status: 200, client: cfg.clientId, scope: cfg.scope, items: ['svc-billing', 'svc-orders'] },
      null,
      2
    );
    activeStep = 3;
    toast({ title: '200 OK from Resource API', tone: 'success', duration: 1800 });
  }

  function requestDeviceCode() {
    deviceCode = makeDeviceCode();
    userCode = makeUserCode();
    deviceApproved = false;
    deviceToken = '';
    activeStep = 1;
    toast({ title: `Issued user_code ${userCode}`, duration: 1800 });
  }

  function approveDevice() {
    if (!deviceCode) requestDeviceCode();
    deviceApproved = true;
    activeStep = 2;
    toast({ title: 'User approved device in browser', tone: 'success', duration: 1800 });
  }

  function pollDeviceToken() {
    if (!deviceCode) {
      requestDeviceCode();
      return;
    }
    if (!deviceApproved) {
      toast({ title: '400 authorization_pending — approve code first', tone: 'warning', duration: 2200 });
      return;
    }
    deviceToken = `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
      JSON.stringify({ sub: 'usr_tv_01', grant: 'device_code', user_code: userCode })
    ).replace(/=+$/g, '')}.dev_sig`;
    activeStep = 3;
    toast({ title: 'Device token issued!', tone: 'success', duration: 2000 });
  }

  function runRefreshRotation() {
    refreshTokenV2 = makeRefreshToken('rt_v2_');
    refreshAccessV2 = `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
      JSON.stringify({ sub: 'usr_9481a', grant: 'refresh_token', gen: 2 })
    ).replace(/=+$/g, '')}.rot_sig`;
    refreshApiResponse = '';
    refreshReuseRevoked = false;
    activeStep = 2;
    toast({ title: 'Rotated: v1 burned, v2 pair issued', tone: 'success', duration: 1800 });
  }

  function callRefreshApi() {
    if (!refreshAccessV2) {
      runRefreshRotation();
      return;
    }
    if (refreshReuseRevoked) {
      toast({ title: 'Session revoked after reuse detection — press [r] to reset', tone: 'danger', duration: 2200 });
      return;
    }
    refreshApiResponse = JSON.stringify(
      { ok: true, data: { user: 'dev@example.com', token_generation: 2 }, timestamp: new Date().toISOString() },
      null,
      2
    );
    activeStep = 3;
    toast({ title: '200 OK with access_token_v2', tone: 'success', duration: 1800 });
  }

  function simulateRefreshReplay() {
    if (!refreshTokenV2) runRefreshRotation();
    refreshReuseRevoked = true;
    refreshApiResponse = '';
    activeStep = 3;
    toast({ title: '400 invalid_grant — reuse detected, session revoked!', tone: 'danger', duration: 2400 });
  }

  function bffStartCallback() {
    bffCode = generateAuthCode();
    bffCookie = '';
    bffApiResponse = '';
    activeStep = 1;
    toast({ title: 'Redirected to /bff/callback with code', duration: 1800 });
  }

  function bffExchangeAndSetCookie() {
    if (!bffCode) bffCode = generateAuthCode();
    bffCookie = `bff_sid=${makeRefreshToken('sid_')}; HttpOnly; Secure; SameSite=Lax`;
    bffApiResponse = '';
    activeStep = 2;
    toast({ title: 'BFF stored tokens & set HttpOnly cookie', tone: 'success', duration: 1800 });
  }

  function bffCallApi() {
    if (!bffCookie) bffExchangeAndSetCookie();
    bffApiResponse = JSON.stringify(
      { ok: true, via: 'bff-proxy', cookie_auth: true, user: 'dev@example.com' },
      null,
      2
    );
    activeStep = 3;
    toast({ title: '200 OK via BFF proxy', tone: 'success', duration: 1800 });
  }

  function runRfc8693Exchange() {
    exchangeOutToken = `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
      JSON.stringify({
        sub: 'usr_9481a',
        aud: 'billing-api',
        scope: 'billing:read',
        act: { sub: 'service-a-orders' }
      })
    ).replace(/=+$/g, '')}.sts_sig`;
    exchangeApiResponse = '';
    activeStep = 2;
    toast({ title: 'STS issued downscoped token for billing-api', tone: 'success', duration: 1800 });
  }

  function callServiceB() {
    if (!exchangeOutToken) runRfc8693Exchange();
    exchangeApiResponse = JSON.stringify(
      { ok: true, service: 'billing-api', sub: 'usr_9481a', actor: 'service-a-orders', balance: '$142.00' },
      null,
      2
    );
    activeStep = 3;
    toast({ title: '200 OK from Service B (billing-api)', tone: 'success', duration: 1800 });
  }

  function toggleMode() {
    mode = mode === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-mode', mode);
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }

  $: authorizeScope =
    protocolId === 'oidc' && !cfg.scope.includes('openid')
      ? `openid ${cfg.scope}`.trim()
      : cfg.scope;
  $: authorizeUrl =
    protocolId === 'oidc'
      ? `${buildAuthorizeUrl({ ...cfg, scope: authorizeScope }, challenge, method, state)}&nonce=${encodeURIComponent(nonce)}`
      : buildAuthorizeUrl(cfg, challenge, method, state);
  $: callbackUrl = authCode ? buildCallbackUrl(cfg.redirectUri, authCode, callbackState) : '';
  $: tokenCurl = buildTokenCurl(cfg, authCode || '<auth_code>', submittedVerifier || verifier);
  $: m2mCurl = [
    `curl -sS -X POST "${cfg.tokenEndpoint}" \\`,
    `  -u "${cfg.clientId}:${clientSecret}" \\`,
    `  -d "grant_type=client_credentials" \\`,
    `  -d "scope=${cfg.scope}"`
  ].join('\n');
  $: deviceCurl = [
    `curl -sS -X POST "${cfg.tokenEndpoint}" \\`,
    `  -d "grant_type=urn:ietf:params:oauth:grant-type:device_code" \\`,
    `  -d "client_id=${cfg.clientId}" \\`,
    `  -d "device_code=${deviceCode || '<device_code>'}"`
  ].join('\n');
  $: refreshCurl = [
    `curl -sS -X POST "${cfg.tokenEndpoint}" \\`,
    `  -d "grant_type=refresh_token" \\`,
    `  -d "client_id=${cfg.clientId}" \\`,
    `  -d "refresh_token=${refreshTokenV1}"`
  ].join('\n');

  function getActiveCopyPayload() {
    if (protocolId === 'refresh') {
      if (activeStep <= 1) return { label: 'Refresh Token cURL', text: refreshCurl };
      return { label: 'refresh_token_v2', text: refreshTokenV2 || refreshTokenV1 };
    }
    if (protocolId === 'client_creds') {
      if (activeStep <= 1) return { label: 'M2M Token cURL', text: m2mCurl };
      return { label: 'M2M access_token', text: m2mToken || '<pending_token>' };
    }
    if (protocolId === 'device') {
      if (activeStep <= 1) return { label: 'user_code', text: userCode || '<pending>' };
      return { label: 'Device Poll cURL', text: deviceCurl };
    }
    if (protocolId === 'bff') {
      return { label: 'BFF Session Cookie', text: bffCookie || 'GET https://app.example.com/bff/login' };
    }
    if (protocolId === 'exchange') {
      return { label: 'Exchanged Token', text: exchangeOutToken || exchangeSubjectToken };
    }
    if (activeStep === 0) {
      return {
        label: 'code_verifier & code_challenge',
        text: `code_verifier=${verifier}\ncode_challenge=${challenge}\ncode_challenge_method=${method}`
      };
    }
    if (activeStep === 1) return { label: 'Authorization URL', text: authorizeUrl };
    if (activeStep === 2) return { label: 'Callback URL', text: callbackUrl || buildCallbackUrl(cfg.redirectUri, '<pending_code>', state) };
    return { label: 'Token cURL', text: tokenCurl };
  }

  async function copyValue(text, key, label = 'Copied') {
    try {
      await navigator.clipboard.writeText(text);
      copiedKey = key;
      if (copiedTimer) clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => {
        copiedKey = '';
      }, 1600);
      toast({ title: `${label} copied`, duration: 1800 });
    } catch {
      toast({ title: 'Clipboard blocked', tone: 'danger', duration: 2200 });
    }
  }

  function executeCurrentStep() {
    if (protocolId === 'pkce' || protocolId === 'oidc') {
      if (activeStep === 0) activeStep = 1;
      else if (activeStep === 1) issueAuthCode();
      else if (activeStep === 2) {
        if (!authCode) issueAuthCode();
        else activeStep = 3;
      } else {
        void runTokenExchange();
      }
      return;
    }
    if (protocolId === 'client_creds') {
      if (activeStep === 0) activeStep = 1;
      else if (activeStep === 1) runM2mToken();
      else if (activeStep === 2) callM2mApi();
      else callM2mApi();
      return;
    }
    if (protocolId === 'device') {
      if (activeStep === 0) requestDeviceCode();
      else if (activeStep === 1) approveDevice();
      else if (activeStep === 2) pollDeviceToken();
      else pollDeviceToken();
      return;
    }
    if (protocolId === 'refresh') {
      if (activeStep === 0) activeStep = 1;
      else if (activeStep === 1) runRefreshRotation();
      else callRefreshApi();
      return;
    }
    if (protocolId === 'bff') {
      if (activeStep === 0) bffStartCallback();
      else if (activeStep === 1) bffExchangeAndSetCookie();
      else bffCallApi();
      return;
    }
    if (protocolId === 'exchange') {
      if (activeStep === 0) activeStep = 1;
      else if (activeStep === 1) runRfc8693Exchange();
      else callServiceB();
    }
  }

  onMount(() => {
    const handleKeydown = (e) => {
      const tag = document.activeElement?.tagName;
      if (e.key === 'Escape' && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) {
        /** @type {HTMLElement} */ (document.activeElement).blur();
        return;
      }
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        activeStep = Math.min(3, activeStep + 1);
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        activeStep = Math.max(0, activeStep - 1);
      } else if (e.key === 'l' || e.key === 'ArrowRight') {
        e.preventDefault();
        const idx = PROTOCOLS.findIndex((p) => p.id === protocolId);
        switchProtocol(PROTOCOLS[(idx + 1) % PROTOCOLS.length].id);
      } else if (e.key === 'h' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const idx = PROTOCOLS.findIndex((p) => p.id === protocolId);
        switchProtocol(PROTOCOLS[(idx - 1 + PROTOCOLS.length) % PROTOCOLS.length].id);
      } else if (e.key >= '1' && e.key <= '4') {
        e.preventDefault();
        activeStep = Number(e.key) - 1;
      } else if (e.key === 'r') {
        e.preventDefault();
        regenerateAll();
      } else if (e.key === 'c') {
        e.preventDefault();
        const payload = getActiveCopyPayload();
        void copyValue(payload.text, `step-${activeStep}`, payload.label);
      } else if (e.key === 't') {
        e.preventDefault();
        toggleMode();
      } else if (e.key === 'g') {
        e.preventDefault();
        showGuide = !showGuide;
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (tag === 'BUTTON') return;
        e.preventDefault();
        executeCurrentStep();
      }
    };

    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  });
</script>

<div class="flex min-h-screen flex-col bg-canvas font-mono text-ink">
  <header class="border-b border-line bg-canvas px-3 py-2.5 sm:px-5">
    <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-2.5">
        <span class="text-sm font-semibold text-ink sm:text-base">auth-flow</span>
        <span class="hidden text-xs text-ink-faint md:inline">│ {currentProtocol.name} ({currentProtocol.rfc})</span>
      </div>

      <div class="flex flex-wrap items-center gap-1" role="tablist" aria-label="Auth protocols (h/l)">
        {#each PROTOCOLS as p}
          <button
            type="button"
            role="tab"
            aria-selected={protocolId === p.id}
            on:click={() => switchProtocol(p.id)}
            class="rounded-ui border px-2 py-1 text-[11px] font-semibold transition-colors duration-fast {protocolId === p.id
              ? 'border-ink-soft bg-surface text-ink'
              : 'border-line bg-transparent text-ink-faint hover:text-ink'}"
          >
            {p.short}
          </button>
        {/each}
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <Button
          variant={showGuide ? 'secondary' : 'ghost'}
          size="sm"
          on:click={() => (showGuide = !showGuide)}
          title="Toggle interactive textbook guide (g)"
        >
          <BookOpen class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">Guide</span>
        </Button>
        <Button variant="ghost" size="sm" on:click={regenerateAll} title="Regenerate state (r)">
          <RefreshCw class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">Regen</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          on:click={() => {
            const p = getActiveCopyPayload();
            void copyValue(p.text, `step-${activeStep}`, p.label);
          }}
          title="Copy active artifact (c)"
        >
          <Copy class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">Copy</span>
        </Button>
        <Button variant="secondary" size="sm" on:click={toggleMode} aria-label="Toggle color mode (t)">
          {#if mode === 'light'}
            <Moon class="h-3.5 w-3.5" />
          {:else}
            <Sun class="h-3.5 w-3.5" />
          {/if}
        </Button>
      </div>
    </div>
  </header>

  <main class="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-4 px-3 py-3 sm:px-5 sm:py-4 lg:grid-cols-[330px_minmax(0,1fr)] lg:items-start">
    <aside class="order-last space-y-4 lg:order-first">
      <TuiBox title="EXCHANGE STEPS" rightLabel="j/k" active>
        <nav aria-label="Protocol steps" class="space-y-1">
          {#each steps as step}
            <button
              type="button"
              on:click={() => (activeStep = step.id)}
              class="flex w-full items-center justify-between gap-2 rounded-ui px-2 py-2 text-left text-xs transition-colors duration-fast {activeStep === step.id
                ? 'bg-canvas text-ink font-semibold'
                : 'text-ink-soft hover:bg-canvas/60 hover:text-ink'}"
            >
              <span class="flex min-w-0 items-center gap-2">
                <span class="w-3 shrink-0 text-ink">{activeStep === step.id ? '▶' : ' '}</span>
                <span class="shrink-0 text-ink-faint">{step.num}</span>
                <span class="truncate">{step.title}</span>
              </span>
              <span class="shrink-0 text-[11px] {step.done ? 'text-success-text' : 'text-ink-faint'}">
                {step.done ? '[✓]' : '[ ]'}
              </span>
            </button>
          {/each}
        </nav>
      </TuiBox>

      {#if showGuide && currentGuide}
        <div class="hidden lg:block">
          <TextbookCard {activeStep} guide={currentGuide} onHide={() => (showGuide = false)} />
        </div>
      {/if}

      <TuiBox title="PARAMETERS" rightLabel="client">
        <div class="space-y-3">
          <SelectField
            label="Provider preset"
            variant="boxed"
            size="sm"
            options={presetOptions}
            value={preset}
            on:change={(e) => applyPreset(e.detail?.value ?? e.target?.value)}
          />

          {#if protocolId === 'pkce' || protocolId === 'oidc'}
            <div>
              <span class="mb-1 block text-[11px] uppercase tracking-wider text-ink-soft">
                Verifier length
              </span>
              <SegmentedControl
                options={lengthOptions}
                bind:value={verifierLength}
                label="Verifier length"
                size="sm"
                full
                on:change={() => {
                  verifier = generateVerifier(Number(verifierLength));
                  verifyResult = null;
                }}
              />
            </div>

            <div>
              <span class="mb-1 block text-[11px] uppercase tracking-wider text-ink-soft">
                Challenge method
              </span>
              <SegmentedControl
                options={methodOptions}
                bind:value={method}
                label="Challenge method"
                size="sm"
                full
              />
            </div>
          {/if}

          <TextField label="client_id" variant="boxed" size="sm" bind:value={cfg.clientId} />
          {#if protocolId === 'pkce' || protocolId === 'oidc'}
            <TextField label="redirect_uri" variant="boxed" size="sm" bind:value={cfg.redirectUri} />
          {/if}
        </div>
      </TuiBox>
    </aside>

    <section aria-label="Active step inspector" class="min-w-0 space-y-3 sm:space-y-4">
      <div class="grid grid-cols-4 gap-1.5 lg:hidden" role="tablist" aria-label="Quick step switcher">
        {#each steps as step}
          <button
            type="button"
            role="tab"
            aria-selected={activeStep === step.id}
            on:click={() => (activeStep = step.id)}
            class="flex items-center justify-center gap-1 rounded-ui border px-1.5 py-1.5 text-[11px] font-semibold transition-colors duration-fast {activeStep === step.id
              ? 'border-ink-soft bg-surface text-ink'
              : 'border-line bg-canvas text-ink-faint'}"
          >
            <span>{step.num}</span>
            {#if step.done}
              <span class="text-success-text">✓</span>
            {/if}
          </button>
        {/each}
      </div>

      <TuiBox title="FLOW DIAGRAM / {currentProtocol.short}" rightLabel={currentProtocol.rfc}>
        <p class="mb-2 text-[11px] text-ink-soft">{currentProtocol.summary}</p>
        <FlowDiagram
          {protocolId}
          {activeStep}
          {steps}
          verified={Boolean(verifyResult?.ok || m2mApiResponse || deviceToken || refreshApiResponse || bffApiResponse || exchangeApiResponse)}
        />
      </TuiBox>

      {#if showGuide && currentGuide}
        <div class="lg:hidden">
          <TextbookCard {activeStep} guide={currentGuide} onHide={() => (showGuide = false)} />
        </div>
      {/if}

      {#if protocolId === 'pkce' || protocolId === 'oidc'}
        {#if activeStep === 0}
          <TuiBox title="STEP 01 / VERIFIER & CHALLENGE" rightLabel="CRYPTO.SUBTLE" active>
            <div class="space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-xs text-ink-soft">
                  Client generates <code class="text-ink">code_verifier</code> and derives <code class="text-ink">code_challenge</code>{protocolId === 'oidc' ? ' + nonce' : ''}.
                </p>
                <Badge tone={method === 'S256' ? 'success' : 'warning'}>
                  {method === 'S256' ? 'RFC 7636 Recommended' : 'Insecure plain'}
                </Badge>
              </div>

              <div class="space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] uppercase tracking-wider text-ink-soft">
                    1. code_verifier ({verifier.length} chars / kept secret on client)
                  </span>
                  <Button variant="ghost" size="sm" on:click={() => copyValue(verifier, 'verifier', 'code_verifier')}>
                    {#if copiedKey === 'verifier'}<Check class="h-3.5 w-3.5" />{:else}<Copy class="h-3.5 w-3.5" />{/if}
                    <span>Copy</span>
                  </Button>
                </div>
                <TextField variant="boxed" size="sm" bind:value={verifier} />
              </div>

              {#if protocolId === 'oidc'}
                <TextField label="OIDC nonce (binds ID Token to this session)" variant="boxed" size="sm" bind:value={nonce} />
              {/if}

              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">2. SHA-256 Digest (hex)</div>
                <div class="break-all text-ink-soft">{sha256Hex || '—'}</div>
              </div>

              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 flex items-center justify-between">
                  <span class="text-[11px] uppercase tracking-wider text-ink-soft">3. code_challenge ({method})</span>
                  <Button variant="ghost" size="sm" on:click={() => copyValue(challenge, 'challenge', 'code_challenge')}>
                    {#if copiedKey === 'challenge'}<Check class="h-3.5 w-3.5" />{:else}<Copy class="h-3.5 w-3.5" />{/if}
                    <span>Copy</span>
                  </Button>
                </div>
                <div class="break-all font-semibold text-ink">{challenge || '—'}</div>
              </div>

              <div class="flex flex-wrap justify-between gap-2 pt-1">
                <Button variant="secondary" size="sm" on:click={regenerateAll}>
                  <RefreshCw class="h-3.5 w-3.5" />
                  <span>Regenerate</span>
                </Button>
                <Button variant="primary" size="sm" on:click={() => (activeStep = 1)}>
                  <span>Next: Build Auth Request →</span>
                </Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 1}
          <TuiBox title="STEP 02 / AUTHORIZATION REQUEST" rightLabel="CLIENT -> AUTH" active>
            <div class="space-y-4">
              <p class="text-xs text-ink-soft">
                Browser redirects user to the authorization endpoint. <code class="text-ink">code_verifier</code> never leaves the client.
              </p>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField label="auth_endpoint" variant="boxed" size="sm" bind:value={cfg.authEndpoint} />
                <TextField label="scope" variant="boxed" size="sm" bind:value={cfg.scope} />
              </div>

              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-2 flex items-center justify-between">
                  <span class="text-[11px] uppercase tracking-wider text-ink-soft">GET Authorize URL</span>
                  <Button variant="ghost" size="sm" on:click={() => copyValue(authorizeUrl, 'authurl', 'Authorize URL')}>
                    {#if copiedKey === 'authurl'}<Check class="h-3.5 w-3.5" />{:else}<Copy class="h-3.5 w-3.5" />{/if}
                    <span>Copy</span>
                  </Button>
                </div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{authorizeUrl}</pre>
              </div>

              <div class="flex flex-wrap justify-between gap-2 pt-1">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 0)}>← Prev</Button>
                <Button variant="primary" size="sm" on:click={issueAuthCode}>
                  <span>Simulate Consent &amp; Redirect →</span>
                </Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 2}
          <TuiBox title="STEP 03 / AUTHORIZATION CALLBACK" rightLabel="AUTH -> CLIENT" active>
            <div class="space-y-4">
              {#if !authCode}
                <p class="text-xs text-ink-soft">Auth server has not issued a one-time authorization code yet.</p>
                <Button variant="primary" size="sm" on:click={issueAuthCode}>Issue Authorization Code</Button>
              {:else}
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <p class="text-xs text-ink-soft">Auth server binds <code class="text-ink">code_challenge</code> to <code class="text-ink">code</code> and redirects back.</p>
                  <Badge tone={callbackState === state ? 'success' : 'danger'}>
                    {callbackState === state ? 'STATE MATCH ✓' : 'CSRF STATE MISMATCH ✗'}
                  </Badge>
                </div>

                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-soft">Redirect Callback URL</div>
                  <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{callbackUrl}</pre>
                </div>

                <div class="flex flex-wrap justify-between gap-2 pt-1">
                  <div class="flex gap-2">
                    <Button variant="ghost" size="sm" on:click={() => (activeStep = 1)}>← Prev</Button>
                    {#if callbackState === state}
                      <Button variant="secondary" size="sm" on:click={tamperCallbackState}>Simulate CSRF Tamper</Button>
                    {:else}
                      <Button variant="secondary" size="sm" on:click={restoreCallbackState}>Restore Valid State</Button>
                    {/if}
                  </div>
                  <Button variant="primary" size="sm" on:click={() => (activeStep = 3)}>
                    <span>Next: Token Exchange →</span>
                  </Button>
                </div>
              {/if}
            </div>
          </TuiBox>
        {:else}
          <TuiBox title="STEP 04 / TOKEN EXCHANGE & VERIFY" rightLabel="CLIENT -> TOKEN" active>
            <div class="space-y-4">
              <TextField label="token_endpoint" variant="boxed" size="sm" bind:value={cfg.tokenEndpoint} />
              <TextField label="Submitted code_verifier (edit to test rejection)" variant="boxed" size="sm" bind:value={submittedVerifier} placeholder={verifier} />

              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-2 flex items-center justify-between">
                  <span class="text-[11px] uppercase tracking-wider text-ink-soft">Token Request (cURL)</span>
                  <Button variant="ghost" size="sm" on:click={() => copyValue(tokenCurl, 'curl', 'Token cURL')}>
                    {#if copiedKey === 'curl'}<Check class="h-3.5 w-3.5" />{:else}<Copy class="h-3.5 w-3.5" />{/if}
                    <span>Copy</span>
                  </Button>
                </div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{tokenCurl}</pre>
              </div>

              {#if verifyResult}
                <div class="rounded-ui border p-3 text-xs {verifyResult.ok ? 'border-line bg-canvas' : 'border-danger bg-canvas'}">
                  <div class="mb-2 flex items-center justify-between">
                    <span class="font-semibold {verifyResult.ok ? 'text-success-text' : 'text-danger-text'}">
                      {verifyResult.ok ? '200 OK / PKCE VERIFIED' : '400 INVALID_GRANT'}
                    </span>
                    <Badge tone={verifyResult.ok ? 'success' : 'danger'}>
                      {verifyResult.ok ? 'MATCH ✓' : 'REJECTED ✗'}
                    </Badge>
                  </div>
                  {#if verifyResult.ok}
                    <div class="space-y-1.5 text-ink-soft">
                      <div class="break-all"><span class="text-ink-faint">Derived challenge:</span> {verifyResult.computed}</div>
                      <div class="break-all"><span class="text-ink-faint">Stored challenge: </span> {challenge}</div>
                      <div class="break-all pt-1 text-ink"><span class="text-ink-faint">access_token: </span> {verifyResult.token}</div>
                      {#if protocolId === 'oidc' && oidcResult?.ok}
                        <div class="mt-2 border-t border-line pt-2">
                          <div class="mb-1 font-semibold text-ink">Decoded id_token (JWT) Claims:</div>
                          <pre class="whitespace-pre-wrap break-all text-[11px] text-ink-soft">{JSON.stringify(oidcResult.payload, null, 2)}</pre>
                        </div>
                      {/if}
                    </div>
                  {:else}
                    <p class="text-danger-text">{verifyResult.reason}</p>
                  {/if}
                </div>
              {/if}

              <div class="flex flex-wrap justify-between gap-2 pt-1">
                <div class="flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" on:click={() => (activeStep = 2)}>← Prev</Button>
                  <Button variant="secondary" size="sm" on:click={tamperVerifier}>Simulate Wrong Verifier</Button>
                </div>
                <Button variant="primary" size="sm" on:click={runTokenExchange}>Exchange &amp; Verify</Button>
              </div>
            </div>
          </TuiBox>
        {/if}
      {:else if protocolId === 'client_creds'}
        {#if activeStep === 0}
          <TuiBox title="STEP 01 / CLIENT CREDENTIALS" rightLabel="BACKEND ONLY" active>
            <div class="space-y-4">
              <p class="text-xs text-ink-soft">Machine-to-machine services authenticate directly with <code class="text-ink">client_id</code> and <code class="text-ink">client_secret</code>.</p>
              <TextField label="client_secret (kept on backend)" variant="boxed" size="sm" bind:value={clientSecret} />
              <TextField label="scope" variant="boxed" size="sm" bind:value={cfg.scope} />
              <div class="flex justify-end">
                <Button variant="primary" size="sm" on:click={() => (activeStep = 1)}>Next: Token Request →</Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 1}
          <TuiBox title="STEP 02 / POST /TOKEN (M2M)" rightLabel="SERVICE -> AUTH" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{m2mCurl}</pre>
              </div>
              <div class="flex justify-between">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 0)}>← Prev</Button>
                <Button variant="primary" size="sm" on:click={runM2mToken}>Execute Token Request →</Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 2}
          <TuiBox title="STEP 03 / M2M ACCESS TOKEN" rightLabel="AUTH -> SERVICE" active>
            <div class="space-y-4">
              {#if !m2mToken}
                <Button variant="primary" size="sm" on:click={runM2mToken}>Issue M2M Token</Button>
              {:else}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 text-success-text font-semibold">200 OK / Bearer Token Issued</div>
                  <div class="break-all text-ink">{m2mToken}</div>
                </div>
                <div class="flex justify-between">
                  <Button variant="ghost" size="sm" on:click={() => (activeStep = 1)}>← Prev</Button>
                  <Button variant="primary" size="sm" on:click={callM2mApi}>Call Protected API →</Button>
                </div>
              {/if}
            </div>
          </TuiBox>
        {:else}
          <TuiBox title="STEP 04 / PROTECTED RESOURCE CALL" rightLabel="SERVICE -> API" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Request (cURL)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">curl -sS -H "Authorization: Bearer {m2mToken || '<access_token>'}" https://api.example.com/v1/data</pre>
              </div>
              {#if !m2mApiResponse}
                <Button variant="primary" size="sm" on:click={callM2mApi}>Call API with Bearer Token</Button>
              {:else}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 text-success-text font-semibold">Response / 200 OK</div>
                  <pre class="whitespace-pre-wrap text-ink-soft">{m2mApiResponse}</pre>
                </div>
              {/if}
              <div class="flex justify-between">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 2)}>← Prev</Button>
                <Button variant="secondary" size="sm" on:click={regenerateAll}>Reset</Button>
              </div>
            </div>
          </TuiBox>
        {/if}
      {:else if protocolId === 'device'}
        {#if activeStep === 0}
          <TuiBox title="STEP 01 / REQUEST DEVICE CODE" rightLabel="CLI / TV -> AUTH" active>
            <div class="space-y-4">
              <p class="text-xs text-ink-soft">Device has no browser; it asks the auth server for a <code class="text-ink">device_code</code> and short <code class="text-ink">user_code</code>.</p>
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Request (cURL)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">curl -sS -X POST "https://auth.example.com/oauth/device/code" -d "client_id={cfg.clientId}&amp;scope={cfg.scope}"</pre>
              </div>
              {#if deviceCode}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 text-success-text font-semibold">Response / 200 OK</div>
                  <pre class="whitespace-pre-wrap break-all text-ink-soft">{JSON.stringify({ device_code: deviceCode, user_code: userCode, verification_uri: 'https://auth.example.com/device', interval: 5 }, null, 2)}</pre>
                </div>
              {/if}
              <Button variant="primary" size="sm" on:click={requestDeviceCode}>POST /device/code →</Button>
            </div>
          </TuiBox>
        {:else if activeStep === 1}
          <TuiBox title="STEP 02 / USER ENTERS CODE" rightLabel="SECONDARY BROWSER" active>
            <div class="space-y-4">
              {#if !userCode}
                <Button variant="primary" size="sm" on:click={requestDeviceCode}>Request Device Code First</Button>
              {:else}
                <div class="rounded-ui border border-line bg-canvas p-4 text-center">
                  <div class="text-[11px] uppercase tracking-wider text-ink-faint">Visit auth.example.com/device and enter:</div>
                  <div class="mt-2 text-2xl font-bold tracking-widest text-ink">{userCode}</div>
                </div>
                <div class="flex justify-between">
                  <Button variant="ghost" size="sm" on:click={() => (activeStep = 0)}>← Prev</Button>
                  <Button variant="primary" size="sm" on:click={approveDevice}>Simulate User Approval →</Button>
                </div>
              {/if}
            </div>
          </TuiBox>
        {:else if activeStep === 2}
          <TuiBox title="STEP 03 / POLL TOKEN ENDPOINT" rightLabel="CLI / TV -> AUTH" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{deviceCurl}</pre>
              </div>
              <div class="flex justify-between">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 1)}>← Prev</Button>
                <Button variant="primary" size="sm" on:click={pollDeviceToken}>Poll /oauth/token →</Button>
              </div>
            </div>
          </TuiBox>
        {:else}
          <TuiBox title="STEP 04 / DEVICE TOKEN ISSUED" rightLabel="AUTH -> CLI / TV" active>
            <div class="space-y-4">
              {#if !deviceToken}
                <Button variant="primary" size="sm" on:click={pollDeviceToken}>Poll Token</Button>
              {:else}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 text-success-text font-semibold">200 OK / Device Authorized</div>
                  <div class="break-all text-ink">{deviceToken}</div>
                </div>
              {/if}
              <div class="flex justify-between">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 2)}>← Prev</Button>
                <Button variant="secondary" size="sm" on:click={regenerateAll}>Reset</Button>
              </div>
            </div>
          </TuiBox>
        {/if}
      {:else if protocolId === 'refresh'}
        {#if activeStep === 0}
          <TuiBox title="STEP 01 / EXPIRED ACCESS TOKEN (401)" rightLabel="CLIENT -> API" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Request (expired access_token_v1)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">GET https://api.example.com/v1/data
Authorization: Bearer eyJhbGciOi...expired</pre>
              </div>
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 font-semibold text-warning-text">Response / 401 Unauthorized</div>
                <pre class="whitespace-pre-wrap break-all text-ink-soft">{JSON.stringify({ error: 'invalid_token', error_description: 'access_token expired; use refresh_token_v1' }, null, 2)}</pre>
              </div>
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Stored refresh_token_v1 (single-use)</div>
                <div class="break-all text-ink">{refreshTokenV1}</div>
              </div>
              <div class="flex justify-end">
                <Button variant="primary" size="sm" on:click={() => (activeStep = 1)}>Next: Refresh Request →</Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 1}
          <TuiBox title="STEP 02 / POST /TOKEN (REFRESH)" rightLabel="CLIENT -> AUTH" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Request (cURL)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{refreshCurl}</pre>
              </div>
              <div class="flex justify-between">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 0)}>← Prev</Button>
                <Button variant="primary" size="sm" on:click={runRefreshRotation}>Rotate &amp; Issue v2 →</Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 2}
          <TuiBox title="STEP 03 / ROTATED PAIR ISSUED" rightLabel="AUTH -> CLIENT" active>
            <div class="space-y-4">
              {#if !refreshTokenV2}
                <Button variant="primary" size="sm" on:click={runRefreshRotation}>Rotate Refresh Token</Button>
              {:else}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Request (cURL)</div>
                  <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{refreshCurl}</pre>
                </div>
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 font-semibold text-success-text">Response / 200 OK (v1 invalidated)</div>
                  <pre class="whitespace-pre-wrap break-all text-ink-soft">{JSON.stringify({ token_type: 'Bearer', access_token: refreshAccessV2, refresh_token: refreshTokenV2, rotated_from: refreshTokenV1 + ' (burned)' }, null, 2)}</pre>
                </div>
                <div class="flex justify-between">
                  <Button variant="ghost" size="sm" on:click={() => (activeStep = 1)}>← Prev</Button>
                  <Button variant="primary" size="sm" on:click={callRefreshApi}>Call API with v2 →</Button>
                </div>
              {/if}
            </div>
          </TuiBox>
        {:else}
          <TuiBox title="STEP 04 / CALL API & REUSE DETECTION" rightLabel="OAUTH 2.1 ROTATION" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">
                  {refreshReuseRevoked ? 'Attacker Replay Request (burned v1)' : 'Request (cURL with access_token_v2)'}
                </div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{refreshReuseRevoked
                  ? refreshCurl
                  : `curl -sS "https://api.example.com/v1/data" \\\n  -H "Authorization: Bearer ${refreshAccessV2 || '<access_token_v2>'}"`}</pre>
              </div>
              {#if refreshReuseRevoked}
                <div class="rounded-ui border border-danger bg-canvas p-3 text-xs">
                  <div class="mb-1 font-semibold text-danger-text">Response / 400 invalid_grant — Token Reuse Detected!</div>
                  <pre class="whitespace-pre-wrap break-all text-ink-soft">{JSON.stringify({ error: 'invalid_grant', reason: 'refresh_token_v1 already used; entire token family (v1 & v2) revoked' }, null, 2)}</pre>
                </div>
              {:else if refreshApiResponse}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 font-semibold text-success-text">Response / 200 OK</div>
                  <pre class="whitespace-pre-wrap break-all text-ink-soft">{refreshApiResponse}</pre>
                </div>
              {:else}
                <Button variant="primary" size="sm" on:click={callRefreshApi}>Call API with access_token_v2</Button>
              {/if}
              <div class="flex flex-wrap justify-between gap-2">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 2)}>← Prev</Button>
                <div class="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" on:click={simulateRefreshReplay}>Simulate Replay of v1 (Theft)</Button>
                  <Button variant="ghost" size="sm" on:click={regenerateAll}>Reset</Button>
                </div>
              </div>
            </div>
          </TuiBox>
        {/if}
      {:else if protocolId === 'bff'}
        {#if activeStep === 0}
          <TuiBox title="STEP 01 / GET /BFF/LOGIN (PKCE)" rightLabel="SPA -> BFF" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Request (Browser to BFF)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">GET https://app.example.com/bff/login</pre>
              </div>
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">BFF Redirect (PKCE + state stored on server)</div>
                <pre class="whitespace-pre-wrap break-all text-ink-soft">302 Found -> {cfg.authEndpoint}?response_type=code&amp;client_id={cfg.clientId}&amp;redirect_uri=https://app.example.com/bff/callback&amp;code_challenge=...</pre>
              </div>
              <div class="flex justify-end">
                <Button variant="primary" size="sm" on:click={bffStartCallback}>Simulate Login Redirect →</Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 1}
          <TuiBox title="STEP 02 / SERVER CALLBACK (CODE)" rightLabel="AUTH -> BFF" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Callback Request (via Browser to BFF)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">GET https://app.example.com/bff/callback?code={bffCode || '<auth_code>'}&amp;state={state}</pre>
              </div>
              <div class="flex justify-between">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 0)}>← Prev</Button>
                <Button variant="primary" size="sm" on:click={bffExchangeAndSetCookie}>Exchange on BFF &amp; Set Cookie →</Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 2}
          <TuiBox title="STEP 03 / BFF TOKEN EXCHANGE + HTTPONLY COOKIE" rightLabel="BFF -> BROWSER" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Server-side Token Request (BFF + client_secret + code_verifier)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{`curl -sS -X POST "${cfg.tokenEndpoint}" \\\n  -u "${cfg.clientId}:${clientSecret}" \\\n  -d "grant_type=authorization_code" \\\n  -d "code=${bffCode || '<auth_code>'}" \\\n  -d "code_verifier=<bff_session_verifier>"`}</pre>
              </div>
              {#if bffCookie}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 font-semibold text-success-text">Response to Browser / 302 + Set-Cookie</div>
                  <pre class="whitespace-pre-wrap break-all text-ink-soft">Set-Cookie: {bffCookie}</pre>
                </div>
                <div class="flex justify-between">
                  <Button variant="ghost" size="sm" on:click={() => (activeStep = 1)}>← Prev</Button>
                  <Button variant="primary" size="sm" on:click={bffCallApi}>Call /bff/api with Cookie →</Button>
                </div>
              {:else}
                <Button variant="primary" size="sm" on:click={bffExchangeAndSetCookie}>Exchange on BFF &amp; Set Cookie</Button>
              {/if}
            </div>
          </TuiBox>
        {:else}
          <TuiBox title="STEP 04 / SPA -> BFF -> RESOURCE API" rightLabel="COOKIE -> BEARER" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">SPA Request (HttpOnly Cookie only — zero tokens in JS)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{`curl -sS "https://app.example.com/bff/api/orders" \\\n  -H "Cookie: ${bffCookie ? bffCookie.split(';')[0] : 'bff_sid=<session>'}"`}</pre>
              </div>
              {#if bffApiResponse}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 font-semibold text-success-text">Response / 200 OK (BFF attached Bearer token)</div>
                  <pre class="whitespace-pre-wrap break-all text-ink-soft">{bffApiResponse}</pre>
                </div>
              {:else}
                <Button variant="primary" size="sm" on:click={bffCallApi}>Call /bff/api</Button>
              {/if}
              <div class="flex justify-between">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 2)}>← Prev</Button>
                <Button variant="secondary" size="sm" on:click={regenerateAll}>Reset</Button>
              </div>
            </div>
          </TuiBox>
        {/if}
      {:else}
        {#if activeStep === 0}
          <TuiBox title="STEP 01 / INCOMING SUBJECT TOKEN" rightLabel="USER -> SERVICE A" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Incoming Request to Service A (orders-api)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">GET https://orders.internal/v1/checkout
Authorization: Bearer {exchangeSubjectToken}</pre>
              </div>
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Decoded subject_token claims</div>
                <pre class="whitespace-pre-wrap break-all text-ink-soft">{JSON.stringify({ sub: 'usr_9481a', aud: 'orders-api', scope: 'orders:read billing:read' }, null, 2)}</pre>
              </div>
              <div class="flex justify-end">
                <Button variant="primary" size="sm" on:click={() => (activeStep = 1)}>Next: Token Exchange →</Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 1}
          <TuiBox title="STEP 02 / POST /TOKEN (RFC 8693 EXCHANGE)" rightLabel="SERVICE A -> STS" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Request (cURL)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{`curl -sS -X POST "${cfg.tokenEndpoint}" \\\n  -u "service-a-orders:${clientSecret}" \\\n  -d "grant_type=urn:ietf:params:oauth:grant-type:token-exchange" \\\n  -d "subject_token=${exchangeSubjectToken}" \\\n  -d "subject_token_type=urn:ietf:params:oauth:token-type:access_token" \\\n  -d "audience=billing-api" \\\n  -d "scope=billing:read"`}</pre>
              </div>
              <div class="flex justify-between">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 0)}>← Prev</Button>
                <Button variant="primary" size="sm" on:click={runRfc8693Exchange}>Exchange at STS →</Button>
              </div>
            </div>
          </TuiBox>
        {:else if activeStep === 2}
          <TuiBox title="STEP 03 / DOWNSCOPED TOKEN + ACT CLAIM" rightLabel="STS -> SERVICE A" active>
            <div class="space-y-4">
              {#if !exchangeOutToken}
                <Button variant="primary" size="sm" on:click={runRfc8693Exchange}>Exchange at STS</Button>
              {:else}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 font-semibold text-success-text">Response / 200 OK (Downscoped JWT)</div>
                  <pre class="whitespace-pre-wrap break-all text-ink-soft">{JSON.stringify({ issued_token_type: 'urn:ietf:params:oauth:token-type:access_token', token_type: 'Bearer', access_token: exchangeOutToken, decoded_claims: { sub: 'usr_9481a', aud: 'billing-api', scope: 'billing:read', act: { sub: 'service-a-orders' } } }, null, 2)}</pre>
                </div>
                <div class="flex justify-between">
                  <Button variant="ghost" size="sm" on:click={() => (activeStep = 1)}>← Prev</Button>
                  <Button variant="primary" size="sm" on:click={callServiceB}>Call Service B →</Button>
                </div>
              {/if}
            </div>
          </TuiBox>
        {:else}
          <TuiBox title="STEP 04 / CALL SERVICE B (ON-BEHALF-OF)" rightLabel="SERVICE A -> SERVICE B" active>
            <div class="space-y-4">
              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">Request (cURL to billing-api)</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{`curl -sS "https://billing.internal/v1/balance" \\\n  -H "Authorization: Bearer ${exchangeOutToken || '<exchanged_token>'}"`}</pre>
              </div>
              {#if exchangeApiResponse}
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="mb-1 font-semibold text-success-text">Response / 200 OK (aud=billing-api verified)</div>
                  <pre class="whitespace-pre-wrap break-all text-ink-soft">{exchangeApiResponse}</pre>
                </div>
              {:else}
                <Button variant="primary" size="sm" on:click={callServiceB}>Call Service B</Button>
              {/if}
              <div class="flex justify-between">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 2)}>← Prev</Button>
                <Button variant="secondary" size="sm" on:click={regenerateAll}>Reset</Button>
              </div>
            </div>
          </TuiBox>
        {/if}
      {/if}
    </section>
  </main>

  <footer class="border-t border-line bg-surface px-3 py-2 font-mono text-[11px] text-ink-soft sm:px-5">
    <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-3">
        <span class="font-semibold text-ink">{currentProtocol.short} / STEP 0{activeStep + 1}/04</span>
        <span>{verifyResult?.ok || m2mApiResponse || deviceToken || refreshApiResponse || bffApiResponse || exchangeApiResponse ? 'VERIFIED ✓' : refreshReuseRevoked ? 'REVOKED ✕' : 'INTERACTIVE'}</span>
      </div>
      <div class="flex flex-wrap gap-3 text-ink-faint">
        <span>j/k step</span> / <span>h/l protocol</span> / <span>1-4 jump</span> / <span>Enter run</span> / <span>g guide</span> / <span>r regen</span> / <span>c copy</span> / <span>t theme</span>
      </div>
    </div>
  </footer>

  <Toaster />
</div>
