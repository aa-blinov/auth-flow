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
  import { Check, Copy, Moon, RefreshCw, Sun } from 'lucide-svelte';
  import TuiBox from './lib/TuiBox.svelte';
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

  const MODE_KEY = 'oauth-pkce-tui:mode';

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

  let activeStep = 0; // 0..3
  let preset = 'generic';
  let cfg = {
    authEndpoint: PROVIDER_PRESETS[0].authEndpoint,
    tokenEndpoint: PROVIDER_PRESETS[0].tokenEndpoint,
    clientId: PROVIDER_PRESETS[0].clientId,
    redirectUri: PROVIDER_PRESETS[0].redirectUri,
    scope: PROVIDER_PRESETS[0].scope
  };

  let verifierLength = '64';
  let method = 'S256';
  let verifier = generateVerifier(64);
  let state = generateState();

  let sha256Hex = '';
  let s256Challenge = '';
  let challenge = '';

  // Step 3 & 4 exchange state
  let authCode = '';
  let callbackState = '';
  let submittedVerifier = '';
  let verifyResult = null; // null | { ok: boolean, computed: string, token?: string, reason?: string }
  let copiedKey = '';
  let copiedTimer = null;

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

  $: steps = [
    {
      id: 0,
      num: '01',
      title: 'Generate Verifier & S256',
      tag: 'CLIENT',
      done: verifier.length >= 43 && challenge.length > 0
    },
    {
      id: 1,
      num: '02',
      title: 'Authorization Request',
      tag: 'CLIENT -> AUTH',
      done: Boolean(authCode)
    },
    {
      id: 2,
      num: '03',
      title: 'Callback & State Check',
      tag: 'AUTH -> CLIENT',
      done: Boolean(authCode) && callbackState === state
    },
    {
      id: 3,
      num: '04',
      title: 'Token Exchange & Verify',
      tag: 'CLIENT -> TOKEN',
      done: Boolean(verifyResult?.ok)
    }
  ];

  $: recomputePkce(verifier, method);

  async function recomputePkce(v, m) {
    if (!v) {
      sha256Hex = '';
      s256Challenge = '';
      challenge = '';
      return;
    }
    const res = await derivePkce(v, m);
    sha256Hex = res.sha256Hex;
    s256Challenge = res.s256Challenge;
    challenge = res.challenge;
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
    authCode = '';
    callbackState = '';
    submittedVerifier = '';
    verifyResult = null;
    toast({ title: 'Generated fresh code_verifier & state', duration: 1800 });
  }

  function issueAuthCode() {
    authCode = generateAuthCode();
    callbackState = state;
    submittedVerifier = verifier;
    verifyResult = null;
    activeStep = 2;
  }

  function tamperCallbackState() {
    if (!authCode) authCode = generateAuthCode();
    callbackState = `${state.slice(0, -4)}evil`;
    verifyResult = null;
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
    if (!submittedVerifier) {
      submittedVerifier = verifier;
    }
    if (callbackState !== state) {
      verifyResult = {
        ok: false,
        computed: '',
        reason: 'CSRF check failed: callback state does not match client state.'
      };
      toast({ title: 'Exchange blocked: state mismatch', tone: 'danger', duration: 2400 });
      return;
    }

    const check = await derivePkce(submittedVerifier, method);
    const matches = check.challenge === challenge;
    if (matches) {
      verifyResult = {
        ok: true,
        computed: check.challenge,
        token: `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
          JSON.stringify({ sub: 'usr_demo', scope: cfg.scope, pkce: method })
        ).replace(/=+$/g, '')}.sig`
      };
      toast({ title: 'PKCE verified — access_token issued', tone: 'success', duration: 2200 });
    } else {
      verifyResult = {
        ok: false,
        computed: check.challenge,
        reason: '400 invalid_grant: SHA256(code_verifier) !== stored code_challenge.'
      };
      toast({ title: '400 invalid_grant — verifier mismatch', tone: 'danger', duration: 2400 });
    }
  }

  function tamperVerifier() {
    const base = submittedVerifier || verifier;
    const flipped = base[0] === 'A' ? 'B' : 'A';
    submittedVerifier = flipped + base.slice(1);
    void runTokenExchange();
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

  $: authorizeUrl = buildAuthorizeUrl(cfg, challenge, method, state);
  $: callbackUrl = authCode ? buildCallbackUrl(cfg.redirectUri, authCode, callbackState) : '';
  $: tokenCurl = buildTokenCurl(cfg, authCode || '<auth_code>', submittedVerifier || verifier);

  function getActiveCopyPayload() {
    if (activeStep === 0) return { label: 'code_verifier & code_challenge', text: `code_verifier=${verifier}\ncode_challenge=${challenge}\ncode_challenge_method=${method}` };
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
    if (activeStep === 0) {
      activeStep = 1;
    } else if (activeStep === 1) {
      issueAuthCode();
    } else if (activeStep === 2) {
      if (!authCode) issueAuthCode();
      else activeStep = 3;
    } else if (activeStep === 3) {
      void runTokenExchange();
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
    <div class="mx-auto flex max-w-6xl items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-2.5">
        <span class="text-sm font-semibold text-ink sm:text-base">oauth-pkce-tui</span>
        <span class="hidden text-xs text-ink-faint sm:inline">│ RFC 7636 · {method}</span>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <Button variant="ghost" size="sm" on:click={regenerateAll} title="Regenerate verifier (r)">
          <RefreshCw class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">Regen [r]</span>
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
          <span class="hidden sm:inline">Copy [c]</span>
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

  <main class="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-4 px-3 py-4 sm:px-5 lg:grid-cols-[310px_minmax(0,1fr)] lg:items-start">
    <aside class="space-y-4">
      <TuiBox title="EXCHANGE STEPS" rightLabel="j/k" active>
        <nav aria-label="PKCE steps" class="space-y-1">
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
              <span class="shrink-0 text-[11px] {step.done ? 'text-good-text' : 'text-ink-faint'}">
                {step.done ? '[✓]' : '[ ]'}
              </span>
            </button>
          {/each}
        </nav>
      </TuiBox>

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

          <TextField
            label="client_id"
            variant="boxed"
            size="sm"
            bind:value={cfg.clientId}
          />

          <TextField
            label="redirect_uri"
            variant="boxed"
            size="sm"
            bind:value={cfg.redirectUri}
          />
        </div>
      </TuiBox>
    </aside>

    <section aria-label="Active step inspector" class="min-w-0 space-y-4">
      {#if activeStep === 0}
        <TuiBox title="STEP 01 · VERIFIER & CHALLENGE" rightLabel="CRYPTO.SUBTLE" active>
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs text-ink-soft">
                Client generates a high-entropy secret <code class="text-ink">code_verifier</code> and derives <code class="text-ink">code_challenge</code>.
              </p>
              <Badge tone={method === 'S256' ? 'success' : 'warning'}>
                {method === 'S256' ? 'RFC 7636 Recommended' : 'Insecure plain'}
              </Badge>
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="text-[11px] uppercase tracking-wider text-ink-soft">
                  1. code_verifier ({verifier.length} chars · kept secret on client)
                </span>
                <Button variant="ghost" size="sm" on:click={() => copyValue(verifier, 'verifier', 'code_verifier')}>
                  {#if copiedKey === 'verifier'}
                    <Check class="h-3.5 w-3.5" />
                  {:else}
                    <Copy class="h-3.5 w-3.5" />
                  {/if}
                  <span>Copy</span>
                </Button>
              </div>
              <TextField
                variant="boxed"
                size="sm"
                bind:value={verifier}
              />
            </div>

            <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
              <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-faint">
                2. SHA-256 Digest (hex)
              </div>
              <div class="break-all text-ink-soft">{sha256Hex || '—'}</div>
            </div>

            <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
              <div class="mb-1 flex items-center justify-between">
                <span class="text-[11px] uppercase tracking-wider text-ink-soft">
                  3. code_challenge ({method})
                </span>
                <Button variant="ghost" size="sm" on:click={() => copyValue(challenge, 'challenge', 'code_challenge')}>
                  {#if copiedKey === 'challenge'}
                    <Check class="h-3.5 w-3.5" />
                  {:else}
                    <Copy class="h-3.5 w-3.5" />
                  {/if}
                  <span>Copy</span>
                </Button>
              </div>
              <div class="break-all font-semibold text-ink">{challenge || '—'}</div>
              <div class="mt-2 text-[11px] text-ink-faint">
                {method === 'S256'
                  ? 'Formula: BASE64URL(SHA256(ASCII(code_verifier))) — one-way hash sent in Step 02.'
                  : 'Warning: plain sends raw verifier over the browser redirect.'}
              </div>
            </div>

            <div class="flex flex-wrap justify-between gap-2 pt-1">
              <Button variant="secondary" size="sm" on:click={regenerateAll}>
                <RefreshCw class="h-3.5 w-3.5" />
                <span>Regenerate [r]</span>
              </Button>
              <Button variant="primary" size="sm" on:click={() => (activeStep = 1)}>
                <span>Next: Build Auth Request [j] →</span>
              </Button>
            </div>
          </div>
        </TuiBox>
      {:else if activeStep === 1}
        <TuiBox title="STEP 02 · AUTHORIZATION REQUEST" rightLabel="CLIENT -> AUTH" active>
          <div class="space-y-4">
            <p class="text-xs text-ink-soft">
              Browser redirects user to the authorization endpoint. Notice <code class="text-ink">code_verifier</code> is <strong>not</strong> in this URL.
            </p>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label="auth_endpoint" variant="boxed" size="sm" bind:value={cfg.authEndpoint} />
              <TextField label="scope" variant="boxed" size="sm" bind:value={cfg.scope} />
            </div>

            <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
              <div class="mb-2 flex items-center justify-between">
                <span class="text-[11px] uppercase tracking-wider text-ink-soft">GET Authorize URL</span>
                <Button variant="ghost" size="sm" on:click={() => copyValue(authorizeUrl, 'authurl', 'Authorize URL')}>
                  {#if copiedKey === 'authurl'}
                    <Check class="h-3.5 w-3.5" />
                  {:else}
                    <Copy class="h-3.5 w-3.5" />
                  {/if}
                  <span>Copy</span>
                </Button>
              </div>
              <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{authorizeUrl}</pre>
            </div>

            <div class="rounded-ui border border-line bg-canvas p-3 text-xs space-y-1">
              <div><span class="text-ink-faint">response_type:</span> <span class="text-ink">code</span></div>
              <div><span class="text-ink-faint">state:</span> <span class="text-ink">{state}</span></div>
              <div><span class="text-ink-faint">code_challenge_method:</span> <span class="text-ink">{method}</span></div>
              <div class="break-all"><span class="text-ink-faint">code_challenge:</span> <span class="text-ink">{challenge}</span></div>
            </div>

            <div class="flex flex-wrap justify-between gap-2 pt-1">
              <Button variant="ghost" size="sm" on:click={() => (activeStep = 0)}>
                ← Prev [k]
              </Button>
              <Button variant="primary" size="sm" on:click={issueAuthCode}>
                <span>Simulate User Consent & Redirect [Enter] →</span>
              </Button>
            </div>
          </div>
        </TuiBox>
      {:else if activeStep === 2}
        <TuiBox title="STEP 03 · AUTHORIZATION CALLBACK" rightLabel="AUTH -> CLIENT" active>
          <div class="space-y-4">
            {#if !authCode}
              <p class="text-xs text-ink-soft">
                Auth server has not issued a one-time authorization code yet.
              </p>
              <Button variant="primary" size="sm" on:click={issueAuthCode}>
                Issue Authorization Code [Enter]
              </Button>
            {:else}
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-xs text-ink-soft">
                  Auth server stores <code class="text-ink">code_challenge</code> bound to <code class="text-ink">code</code> and redirects back.
                </p>
                <Badge tone={callbackState === state ? 'success' : 'danger'}>
                  {callbackState === state ? 'STATE MATCH ✓' : 'CSRF STATE MISMATCH ✗'}
                </Badge>
              </div>

              <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                <div class="mb-1 text-[11px] uppercase tracking-wider text-ink-soft">Redirect Callback URL</div>
                <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{callbackUrl}</pre>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="text-[11px] uppercase tracking-wider text-ink-faint">Expected state</div>
                  <div class="mt-1 break-all text-ink">{state}</div>
                </div>
                <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
                  <div class="text-[11px] uppercase tracking-wider text-ink-faint">Returned state</div>
                  <div class="mt-1 break-all {callbackState === state ? 'text-good-text' : 'text-danger-text'}">{callbackState}</div>
                </div>
              </div>

              <div class="flex flex-wrap justify-between gap-2 pt-1">
                <div class="flex gap-2">
                  <Button variant="ghost" size="sm" on:click={() => (activeStep = 1)}>← Prev [k]</Button>
                  {#if callbackState === state}
                    <Button variant="secondary" size="sm" on:click={tamperCallbackState}>
                      Simulate CSRF Tamper
                    </Button>
                  {:else}
                    <Button variant="secondary" size="sm" on:click={restoreCallbackState}>
                      Restore Valid State
                    </Button>
                  {/if}
                </div>
                <Button variant="primary" size="sm" on:click={() => (activeStep = 3)}>
                  <span>Next: Token Exchange [j] →</span>
                </Button>
              </div>
            {/if}
          </div>
        </TuiBox>
      {:else}
        <TuiBox title="STEP 04 · TOKEN EXCHANGE & S256 VERIFY" rightLabel="CLIENT -> TOKEN" active>
          <div class="space-y-4">
            <p class="text-xs text-ink-soft">
              Client sends <code class="text-ink">code</code> + original <code class="text-ink">code_verifier</code>. Server hashes it and checks against stored <code class="text-ink">code_challenge</code>.
            </p>

            <TextField
              label="token_endpoint"
              variant="boxed"
              size="sm"
              bind:value={cfg.tokenEndpoint}
            />

            <TextField
              label="Submitted code_verifier (try editing to test rejection)"
              variant="boxed"
              size="sm"
              bind:value={submittedVerifier}
              placeholder={verifier}
            />

            <div class="rounded-ui border border-line bg-canvas p-3 text-xs">
              <div class="mb-2 flex items-center justify-between">
                <span class="text-[11px] uppercase tracking-wider text-ink-soft">Token Request (cURL)</span>
                <Button variant="ghost" size="sm" on:click={() => copyValue(tokenCurl, 'curl', 'Token cURL')}>
                  {#if copiedKey === 'curl'}
                    <Check class="h-3.5 w-3.5" />
                  {:else}
                    <Copy class="h-3.5 w-3.5" />
                  {/if}
                  <span>Copy</span>
                </Button>
              </div>
              <pre class="whitespace-pre-wrap break-all leading-relaxed text-ink">{tokenCurl}</pre>
            </div>

            {#if verifyResult}
              <div class="rounded-ui border p-3 text-xs {verifyResult.ok ? 'border-line bg-canvas' : 'border-danger bg-canvas'}">
                <div class="mb-2 flex items-center justify-between">
                  <span class="font-semibold {verifyResult.ok ? 'text-good-text' : 'text-danger-text'}">
                    {verifyResult.ok ? '200 OK · PKCE VERIFIED' : '400 INVALID_GRANT'}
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
                  </div>
                {:else}
                  <p class="text-danger-text">{verifyResult.reason}</p>
                  {#if verifyResult.computed}
                    <div class="mt-2 space-y-1 text-ink-faint">
                      <div class="break-all">Derived: {verifyResult.computed}</div>
                      <div class="break-all">Stored:  {challenge}</div>
                    </div>
                  {/if}
                {/if}
              </div>
            {/if}

            <div class="flex flex-wrap justify-between gap-2 pt-1">
              <div class="flex flex-wrap gap-2">
                <Button variant="ghost" size="sm" on:click={() => (activeStep = 2)}>← Prev [k]</Button>
                <Button variant="secondary" size="sm" on:click={tamperVerifier}>
                  Simulate Wrong Verifier
                </Button>
              </div>
              <Button variant="primary" size="sm" on:click={runTokenExchange}>
                Exchange &amp; Verify [Enter]
              </Button>
            </div>
          </div>
        </TuiBox>
      {/if}
    </section>
  </main>

  <footer class="border-t border-line bg-surface px-3 py-2 font-mono text-[11px] text-ink-soft sm:px-5">
    <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-3">
        <span class="font-semibold text-ink">STEP 0{activeStep + 1}/04</span>
        <span>METHOD {method}</span>
        <span>{verifyResult?.ok ? 'TOKEN: ISSUED' : authCode ? 'CODE: READY' : 'IDLE'}</span>
      </div>
      <div class="text-ink-faint">
        <span>j/k step</span> · <span>1-4 jump</span> · <span>Enter run</span> · <span>r regen</span> · <span>c copy</span> · <span>t theme</span>
      </div>
    </div>
  </footer>

  <Toaster />
</div>
