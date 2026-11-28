<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';

  type AnimIconProps = HTMLAttributes<HTMLDivElement> & {
    icon: string;
  };

  let { icon, ...props }: AnimIconProps = $props();

  const makePaths = (n: string) => [
    `/icons/${n}_icon/${n}_static.png`,
    `/icons/${n}_icon/${n}.apng`,
  ];

  const [unmoving, animated] = $derived(makePaths(icon));

  let over = $state(false);
  let source = $derived(over ? animated : unmoving);

  const onmouseenter = () => (over = true);
  const onmouseleave = () => (over = false);
</script>

<div {onmouseenter} {onmouseleave} class="size-10" role="img" {...props}>
  <img src={source} alt="{icon} icon" class="size-full scale-150" />
</div>
