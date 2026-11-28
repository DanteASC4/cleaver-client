<script lang="ts">
  import { Appstate } from '#lib/appstate.svelte.ts';
</script>

{#if Appstate.isLive}
  <div
    class="rec inline-flex justify-center items-center flex-row text-red-600 absolute top-0 -right-4"
  >
    <span class="text-[18px]">REC</span>
    <span class="text-lg ml-1 -mb-px"> ⏺ </span>
  </div>
{/if}

<style>
  @keyframes blinkslow {
    from {
      opacity: 0%;
    }
    to {
      opacity: 100%;
    }
  }

  .rec {
    animation: blinkslow 1s linear infinite alternate;
  }
</style>
