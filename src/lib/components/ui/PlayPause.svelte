<script lang="ts">
  type PlayPauseProps = {
    click: () => boolean | Promise<boolean>;
    playing?: boolean;
  };

  let { click, playing }: PlayPauseProps = $props();

  let which = $state<'play' | 'pause'>('play');
  let displayed = $derived(
    playing === undefined ? which : playing ? 'pause' : 'play',
  );

  const onclick = async () => {
    const succeeded = await click();
    if (succeeded && playing === undefined) {
      which = which === 'play' ? 'pause' : 'play';
    }
  };
</script>

<button
  {onclick}
  class="relative size-8 *:size-8 cursor-pointer **:fill-primary"
>
  <!-- <Play class="{which === 'play' ? 'goo-showing' : 'goo-hiding'} goo-icon" /> -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    shape-rendering="crispEdges"
    viewBox="0 0 64 64"
    class="{displayed === 'play' ? 'goo-showing' : 'goo-hiding'} goo-icon"
    ><path
      fill="#ac6ef3"
      d="M4 0h4v64H4zM0 4h4v56H0zM8 4h8v56H8zM16 8h8v48h-8zM24 12h8v40h-8zM32 16h12v32H32zM44 20h8v24h-8zM52 24h8v16h-8zM60 28h4v8h-4z"
    /><path
      fill="#ac6ef3"
      d="M60 36h4v4h-4zM52 40h8v4h-8zM44 44h8v4h-8zM32 48h12v4H32zM24 52h8v4h-8zM16 56h8v4h-8zM0 60h4v4H0zM8 60h8v4H8z"
      opacity=".537"
    /></svg
  >
  <svg
    xmlns="http://www.w3.org/2000/svg"
    shape-rendering="crispEdges"
    viewBox="0 0 64 64"
    class="{displayed === 'play' ? 'goo-hiding' : 'goo-showing'} goo-icon"
    ><path
      fill="#ac6ef3"
      d="M4 4h12v56H4zM36 4h12v56H36zM0 8h4v48H0zM16 8h4v48h-4zM32 8h4v48h-4zM48 8h4v48h-4z"
    /><path
      fill="#ac6ef3"
      d="M0 56h4v4H0zM16 56h4v4h-4zM32 56h4v4h-4zM48 56h4v4h-4zM4 60h12v4H4zM36 60h12v4H36z"
      opacity=".537"
    /></svg
  >
  <!-- <Pause class="{which === 'play' ? 'goo-hiding' : 'goo-showing'} goo-icon" /> -->
</button>

<style>
  :global(.goo-icon) {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  }
</style>
