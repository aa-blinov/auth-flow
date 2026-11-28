<script>
  import TuiBox from './TuiBox.svelte';

  export let activeStep = 0;
  export let guide = null;
  export let onHide = () => {};
</script>

{#if guide}
  <TuiBox title="TEXTBOOK / STEP 0{activeStep + 1}" rightLabel="g to hide">
    <div class="space-y-3 text-xs">
      <div class="space-y-1.5 border-l-2 border-ink-soft pl-2.5">
        <div class="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">What happens</div>
        <p class="leading-snug text-ink">{guide.what}</p>
      </div>

      <div class="space-y-1.5 border-l-2 border-line pl-2.5">
        <div class="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">Why it matters</div>
        <p class="leading-snug text-ink-soft">{guide.why}</p>
      </div>

      <div class="space-y-1 border-t border-line pt-2">
        {#each guide.terms as item}
          <div class="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[11px]">
            <code class="shrink-0 font-semibold text-ink">{item.term}</code>
            <span class="text-ink-faint">→</span>
            <span class="text-ink-soft">{item.hint}</span>
          </div>
        {/each}
      </div>

      <div class="flex items-center justify-between gap-2 border-t border-line pt-2 text-[11px] text-ink-faint">
        <span>Try: <span class="text-ink-soft">{guide.tryIt}</span></span>
        <button
          type="button"
          on:click={onHide}
          class="shrink-0 underline-offset-2 hover:text-ink hover:underline"
        >
          hide
        </button>
      </div>
    </div>
  </TuiBox>
{/if}
