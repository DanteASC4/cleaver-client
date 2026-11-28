<script
  lang="ts"
  generics="Item extends { label: string; value: string | number }"
>
  import { Listbox, type ListCollection } from '@ark-ui/svelte/listbox';
  import { Check } from '@lucide/svelte';

  type SelectListProps = {
    opts: ListCollection<Item>;
    label: string;
    v: Item['value'];
  };

  let { opts, label, v = $bindable() }: SelectListProps = $props();
</script>

<Listbox.Root
  class="flex flex-col gap-2 w-md"
  collection={opts}
  value={[v as string]}
  onValueChange={(e) => (v = e.value[0] as Item['value'])}
>
  <Listbox.Label class="m6x11 underline underline-offset-2 decoration-primary">
    {label}
  </Listbox.Label>
  <Listbox.Content
    class="flex flex-col p-2 bg-neutral border border-neutral-fg outline-none overflow-y-auto"
  >
    {#each opts.items as item (item.value)}
      <Listbox.Item
        class="flex items-center justify-between gap-1 min-h-8 select-none leading-4 group"
        {item}
      >
        <Listbox.ItemText
          class="flex-1 text-ellipsis  group-data-[state=checked]:text-primary"
        >
          {item.label}
        </Listbox.ItemText>
        <Listbox.ItemIndicator
          class="flex items-center justify-center shrink-0 size-8 text-primary"
        >
          <Check class="stroke-primary" />
        </Listbox.ItemIndicator>
      </Listbox.Item>
    {/each}
  </Listbox.Content>
</Listbox.Root>
