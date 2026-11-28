<script>
  export let protocolId = 'pkce';
  export let activeStep = 0;
  export let steps = [];
  export let verified = false;

  $: actors =
    protocolId === 'pkce'
      ? ['CLIENT', 'BROWSER', 'AUTH / TOKEN']
      : protocolId === 'oidc'
        ? ['RP / APP', 'BROWSER', 'OIDC PROVIDER']
        : protocolId === 'client_creds'
          ? ['BACKEND', 'AUTH SERVER', 'RESOURCE API']
          : ['CLI / TV', 'AUTH SERVER', 'USER BROWSER'];

  $: edges =
    protocolId === 'pkce'
      ? [
          { from: 0, to: 0, label: 'gen verifier + S256(challenge)', note: 'secret stays local' },
          { from: 0, to: 2, label: 'GET /authorize (challenge, state)', note: 'via browser' },
          { from: 2, to: 0, label: '302 callback (code, state)', note: 'CSRF check' },
          { from: 0, to: 2, label: 'POST /token (code + verifier)', note: verified ? '200 OK' : 'verify S256' }
        ]
      : protocolId === 'oidc'
        ? [
            { from: 0, to: 0, label: 'gen verifier, state, nonce', note: 'session bound' },
            { from: 0, to: 2, label: 'GET /authorize (openid, nonce)', note: 'via browser' },
            { from: 2, to: 0, label: '302 callback (code, state)', note: 'CSRF check' },
            { from: 0, to: 2, label: 'POST /token -> access + id_token', note: verified ? 'JWT OK' : 'check nonce' }
          ]
        : protocolId === 'client_creds'
          ? [
              { from: 0, to: 0, label: 'load client_id + client_secret', note: 'server only' },
              { from: 0, to: 1, label: 'POST /token (client_credentials)', note: 'Basic Auth' },
              { from: 1, to: 0, label: '200 OK { access_token }', note: 'Bearer JWT' },
              { from: 0, to: 2, label: 'GET /v1/data (Bearer token)', note: verified ? '200 OK' : 'protected' }
            ]
          : [
              { from: 0, to: 1, label: 'POST /device/code', note: 'no browser' },
              { from: 2, to: 1, label: 'user enters user_code & approves', note: '2nd device' },
              { from: 0, to: 1, label: 'POST /token (poll device_code)', note: 'pending -> ok' },
              { from: 1, to: 0, label: '200 OK { access + refresh }', note: verified ? 'authorized' : 'issued' }
            ];
  $: activeEdge = edges[activeStep] || edges[0];
</script>

<div class="overflow-x-auto rounded-ui border border-line bg-canvas px-3 py-3 font-mono text-[11px]">
  <div class="min-w-[480px]">
    <!-- Actor boxes -->
    <div class="grid grid-cols-3 gap-3">
      {#each actors as actor, aIdx}
        {@const actorActive = activeEdge && (activeEdge.from === aIdx || activeEdge.to === aIdx)}
        <div class="flex flex-col items-center">
          <div
            class="w-full max-w-[146px] rounded-ui border px-2 py-1.5 text-center font-semibold tracking-wider transition-colors duration-fast {actorActive
              ? 'border-ink-soft bg-surface text-ink'
              : 'border-line bg-canvas text-ink-faint'}"
          >
            {actor}
          </div>
          <div class="h-3 w-px {actorActive ? 'bg-ink-soft' : 'bg-line'}"></div>
        </div>
      {/each}
    </div>

    <!-- Sequence rows -->
    <div class="relative space-y-2.5">
      <!-- Vertical lifelines -->
      <div class="pointer-events-none absolute inset-0 grid grid-cols-3 gap-3" aria-hidden="true">
        <div class="flex justify-center"><div class="h-full w-px border-l border-dashed border-line"></div></div>
        <div class="flex justify-center"><div class="h-full w-px border-l border-dashed border-line"></div></div>
        <div class="flex justify-center"><div class="h-full w-px border-l border-dashed border-line"></div></div>
      </div>

      {#each edges as edge, idx}
        {@const isActive = idx === activeStep}
        {@const isDone = steps[idx]?.done}
        {@const isSelf = edge.from === edge.to}
        {@const leftCol = Math.min(edge.from, edge.to)}
        {@const rightCol = Math.max(edge.from, edge.to)}
        {@const goRight = edge.to > edge.from}

        <div class="relative grid grid-cols-3 items-center gap-3 py-1">
          {#if isSelf}
            <!-- Self action on actor 0 -->
            <div class="col-span-2 flex items-center pl-[16.666%]">
              <div
                class="flex w-full items-center gap-2 rounded-ui border px-2.5 py-1 transition-colors duration-fast {isActive
                  ? 'border-ink-soft bg-surface text-ink font-semibold'
                  : 'border-line bg-canvas text-ink-faint'}"
              >
                <span class="shrink-0 text-[10px] {isActive ? 'animate-pulse text-ink' : isDone ? 'text-good-text' : 'text-ink-faint'}">
                  {isActive ? '▶' : isDone ? '✓' : '○'} 0{idx + 1}
                </span>
                <span class="truncate">{edge.label}</span>
              </div>
            </div>
            <div class="text-right text-[10px] {isActive ? 'text-ink-soft' : 'text-ink-faint'}">
              {edge.note}
            </div>
          {:else}
            <!-- Arrow spanning between actor columns (16.67% to 50% or 83.33%) -->
            <div
              class="relative col-span-3 flex items-center"
              style="padding-left: calc({leftCol * 33.333}% + 16.666% - 4px); padding-right: calc({(2 - rightCol) * 33.333}% + 16.666% - 4px);"
            >
              <span
                aria-hidden="true"
                class="shrink-0 leading-none transition-opacity duration-fast {isActive && !goRight ? 'text-ink opacity-100' : 'opacity-0'}"
              >◀</span>

              <div class="relative flex flex-1 items-center">
                <div class="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 transition-colors duration-fast {isActive ? 'bg-ink' : isDone ? 'bg-ink-soft opacity-50' : 'bg-line'}"></div>
                {#if isActive}
                  <span
                    aria-hidden="true"
                    class="pointer-events-none absolute top-1/2 z-[5] h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-ink {goRight ? 'flow-packet-right' : 'flow-packet-left'}"
                  ></span>
                {/if}
                <div
                  class="relative z-10 mx-auto whitespace-nowrap rounded-ui border px-2 py-0.5 text-[10px] font-medium transition-colors duration-fast {isActive
                    ? 'border-ink-soft bg-surface text-ink'
                    : 'border-line bg-canvas text-ink-faint'}"
                >
                  <span class="{isActive ? 'text-ink' : isDone ? 'text-good-text' : 'text-ink-faint'}">
                    {isActive ? '▶' : isDone ? '✓' : '○'} 0{idx + 1}
                  </span>
                  <span class="ml-1">{edge.label}</span>
                </div>
              </div>

              <span
                aria-hidden="true"
                class="shrink-0 leading-none transition-opacity duration-fast {isActive && goRight ? 'text-ink opacity-100' : 'opacity-0'}"
              >▶</span>
            </div>
          {/if}
        </div>
      {/each}
    </div>
  </div>
</div>
