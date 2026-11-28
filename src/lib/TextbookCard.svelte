<script>
  import TuiBox from './TuiBox.svelte';

  export let activeStep = 0;
  export let guide = null;
  export let onHide = () => {};
</script>

{#if guide}
  <TuiBox title="TEXTBOOK / STEP 0{activeStep + 1}" rightLabel="WHY & TERMS">
    <div class="space-y-2 text-xs">
      <div class="rounded-ui border border-line bg-canvas p-2">
        <div class="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">What happens</div>
        <p class="leading-snug text-ink">{guide.what}</p>
      </div>

      <div class="rounded-ui border border-line bg-canvas p-2">
        <div class="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">Why it matters</div>
        <p class="leading-snug text-ink-soft">{guide.why}</p>
      </div>

      <div class="space-y-1">
        {#each guide.terms as item}
          <div class="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 rounded-ui border border-line bg-canvas px-2 py-1 text-[11px]">
            <code class="shrink-0 font-semibold text-ink">{item.term}</code>
            <span class="text-ink-faint">→</span>
            <span class="text-ink-soft">{item.hint}</span>
          </div>
        {/each}
      </div>

      <div class="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-ink-faint">
        <span>Try: <span class="text-ink-soft">{guide.tryIt}</span></span>
        <button
          type="button"
          on:click={onHide}
          class="shrink-0 underline-offset-2 hover:text-ink hover:underline"
        >
          hide [g]
        </button>
      </div>
    </div>
  </TuiBox>
{/if}
