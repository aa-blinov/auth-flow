<script>
  export let title = '';
  export let rightLabel = '';
  export let active = false;
</script>

<div class="tui-box font-mono text-xs">
  <div class="flex items-center select-none leading-none {active ? 'text-ink' : 'text-ink-soft'}">
    <span class="shrink-0">┌─</span>
    {#if title}
      <span class="mx-1.5 shrink-0 font-semibold uppercase tracking-wider {active ? 'text-ink' : 'text-ink-soft'}">
        [ {title} ]
      </span>
    {/if}
    <span class="h-[1px] flex-1 border-t border-dashed {active ? 'border-ink-soft' : 'border-line'}"></span>
    {#if rightLabel}
      <span class="mx-1.5 shrink-0 text-[11px] text-ink-faint">{rightLabel}</span>
    {/if}
    <span class="shrink-0">─┐</span>
  </div>

  <div class="border-x px-3.5 py-3 bg-surface {active ? 'border-ink-soft' : 'border-line'}">
    <slot />
  </div>

  <div class="flex items-center select-none leading-none {active ? 'text-ink' : 'text-ink-soft'}">
    <span class="shrink-0">└─</span>
    <span class="h-[1px] flex-1 border-t border-dashed {active ? 'border-ink-soft' : 'border-line'}"></span>
    <span class="shrink-0">─┘</span>
  </div>
</div>
