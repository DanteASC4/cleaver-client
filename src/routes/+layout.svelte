<script>
  import Themer from '#lib/components/features/Themer.svelte';
  import Toast from '#lib/components/features/Toast.svelte';
  import PixelateFilter from '#lib/components/ui/PixelateFilter.svelte';
  let { children } = $props();

  import '../app.css';
</script>

<PixelateFilter id="ico-pxl" size={2} crossLayers={true} />
<Toast />
<Themer />

{@render children()}
