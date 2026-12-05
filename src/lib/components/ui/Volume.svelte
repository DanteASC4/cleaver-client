<script lang="ts">
  import { Slider, type SliderValueChangeDetails } from '@ark-ui/svelte/slider';
  import { useDebounce } from 'runed';

  type VolumeProps = {
    vol: number;
    vname?: string;
  };

  let { vol = $bindable(0), vname = 'volume' }: VolumeProps = $props();
  let lastUnmutedVolume = vol > 0 ? vol : 1;

  let which = $derived.by(() => {
    if (vol === 0) return 'none';
    else if (vol <= 0.4) return 'quiet';
    else return 'normal';
  });

  function toggleMute() {
    if (vol === 0) {
      vol = lastUnmutedVolume;
      return;
    }

    lastUnmutedVolume = vol;
    vol = 0;
  }

  const handleValueChange = useDebounce((details: SliderValueChangeDetails) => {
    const vals = details.value;

    if (!Array.isArray(vals)) {
      console.error('Unknown details from slider change!');
      console.warn(details);
      return;
    }

    if (vals.length === 1) {
      const nextVolume = vals[0];
      if (nextVolume > 0) {
        lastUnmutedVolume = nextVolume;
        if (window) window.localStorage.setItem(vname, `${nextVolume}`);
      } else if (vol > 0) {
        lastUnmutedVolume = vol;
      }
      vol = nextVolume;
      return;
    }

    console.error('Incorrect volume slider values on change!');
    console.warn(details);
  }, 100);
</script>

<div class="inline-flex flex-row items-center justify-start">
  <button
    type="button"
    aria-label="Mute volume"
    aria-pressed={vol === 0}
    onclick={toggleMute}
    class="relative *:size-8 size-8 *:fill-primary *:cursor-pointer mr-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      shape-rendering="crispEdges"
      viewBox="0 0 64 64"
      class="{which === 'none' ? 'goo-showing' : 'goo-hiding'} goo-icon"
      ><path
        fill="#ac6ef3"
        d="M28 4h8v56h-8zm-8 4h8v48h-8zm-4 4h4v40h-4zm-4 4h4v32h-4zM0 20h12v24H0zm44 4h4v4h-4zm12 0h4v4h-4z"
      /><path fill="#ac6ef3" d="M44 28h4v4h-4z" opacity=".537" /><path
        fill="#ac6ef3"
        d="M48 28h8v8h-8z"
      /><path fill="#ac6ef3" d="M56 28h4v4h-4z" opacity=".537" /><path
        fill="#ac6ef3"
        d="M44 36h4v4h-4z"
      /><path fill="#ac6ef3" d="M48 36h8v4h-8z" opacity=".537" /><path
        fill="#ac6ef3"
        d="M56 36h4v4h-4z"
      /><path
        fill="#ac6ef3"
        d="M44 40h4v4h-4zm12 0h4v4h-4zM0 44h12v4H0zm12 4h4v4h-4zm4 4h4v4h-4zm4 4h8v4h-8zm8 4h8v4h-8z"
        opacity=".537"
      /></svg
    >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      shape-rendering="crispEdges"
      viewBox="0 0 64 64"
      class="{which === 'quiet' ? 'goo-showing' : 'goo-hiding'} goo-icon"
      ><path
        fill="#ac6ef3"
        d="M28 4h8v56h-8zm-8 4h8v48h-8zm-4 4h4v40h-4zm-4 4h4v32h-4zm32 0h4v4h-4zM0 20h12v24H0zm48 0h4v24h-4z"
      /><path fill="#ac6ef3" d="M0 44h12v4H0z" opacity=".537" /><path
        fill="#ac6ef3"
        d="M44 44h4v4h-4z"
      /><path
        fill="#ac6ef3"
        d="M48 44h4v4h-4zm-36 4h4v4h-4zm32 0h4v4h-4zm-28 4h4v4h-4zm4 4h8v4h-8zm8 4h8v4h-8z"
        opacity=".537"
      /></svg
    >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      shape-rendering="crispEdges"
      viewBox="0 0 64 64"
      class="{which === 'normal' ? 'goo-showing' : 'goo-hiding'} goo-icon"
      ><path
        fill="#ac6ef3"
        d="M28 4h8v56h-8zm16 0h8v4h-8zM20 8h8v48h-8zm32 0h4v4h-4zm-36 4h4v40h-4zm40 0h4v40h-4zm-44 4h4v32h-4zm32 0h4v4h-4zM0 20h12v24H0zm48 0h4v24h-4z"
      /><path fill="#ac6ef3" d="M0 44h12v4H0z" opacity=".537" /><path
        fill="#ac6ef3"
        d="M44 44h4v4h-4z"
      /><path
        fill="#ac6ef3"
        d="M48 44h4v4h-4zm-36 4h4v4h-4zm32 0h4v4h-4zm-28 4h4v4h-4z"
        opacity=".537"
      /><path fill="#ac6ef3" d="M52 52h4v4h-4z" /><path
        fill="#ac6ef3"
        d="M56 52h4v4h-4zm-36 4h8v4h-8z"
        opacity=".537"
      /><path fill="#ac6ef3" d="M44 56h8v4h-8z" /><path
        fill="#ac6ef3"
        d="M52 56h4v4h-4zm-24 4h8v4h-8zm16 0h8v4h-8z"
        opacity=".537"
      /></svg
    >
  </button>
  <Slider.Root
    onValueChange={handleValueChange}
    min={0}
    max={1}
    step={0.01}
    value={[vol]}
    class="w-full flex flex-col"
    thumbAlignment="center"
  >
    <Slider.Control class="relative flex items-center h-5 w-28">
      <Slider.Track
        class="flex-1 bg-primary-dark rounded-full h-2.5 overflow-hidden"
      >
        <Slider.Range class="h-full bg-primary rounded-full" />
      </Slider.Track>
      <Slider.Thumb
        index={0}
        class="flex items-center justify-center w-1 h-6 bg-black border-4 border-primary outline-none active:scale-125 transition-transform duration-250 ease-in-out"
      >
        <Slider.HiddenInput value={vol} />
      </Slider.Thumb>
    </Slider.Control>
  </Slider.Root>
</div>

<style>
  :global(.goo-icon) {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  }
  svg {
    image-rendering: pixelated;
  }
</style>
