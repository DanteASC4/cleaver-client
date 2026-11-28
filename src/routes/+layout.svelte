<script>
  import Themer from '#lib/components/features/Themer.svelte';
  import Toast from '#lib/components/features/Toast.svelte';
  let { children } = $props();
  import '../app.css';
</script>

<Toast />
<Themer />

{@render children()}
