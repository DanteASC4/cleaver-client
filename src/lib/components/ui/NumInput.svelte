<script lang="ts">
  import { NumberInput } from '@ark-ui/svelte/number-input';
  import { ArrowLeftRight, ChevronDown, ChevronUp } from '@lucide/svelte';
  import { debounce, isNumber } from 'radashi';

  type NumInputProps = {
    label: string;
    v: number;
    quickChoices?: { label: string; value: number }[];
    step?: number;
    min?: number;
    max?: number;
    defaultV?: string | number;
    customUpdateV?: (n: number) => number;
  };

  let {
    step,
    min,
    max,
    defaultV,
    label,
    quickChoices,
    customUpdateV,
    v = $bindable(),
  }: NumInputProps = $props();

  const defaultUpdateV = (n: number) => (v = n);

  // const defaultUpdateV = (ns: string) => {
  //   const n = parseFloat(ns);
  //   if (isNumber(n)) v = n * 60;
  // };

  const updateValFn = $derived(customUpdateV ? customUpdateV : defaultUpdateV);

  const updateV = (ns: string) => {
    console.log('ns', ns);
    const n = parseFloat(ns);
    console.log('n', n);
    console.log('fn', updateValFn);
    if (isNumber(n)) v = updateValFn(n);
  };

  const debUpdateV = debounce({ delay: 300 }, updateV);
</script>

<!-- defaultValue={v ? `${v / 60}` : defaultV ? `${defaultV}` : undefined} -->
<NumberInput.Root
  {min}
  {max}
  {step}
  defaultValue={defaultV ? `${defaultV}` : undefined}
  value={defaultV ? `${defaultV}` : undefined}
  onValueChange={(e) => debUpdateV(e.value)}
  class="flex flex-col max-w-72 w-full"
>
  <NumberInput.Label
    class="m6x11 underline underline-offset-2 decoration-primary"
  >
    {label}
  </NumberInput.Label>
  <NumberInput.Control class="relative isolate">
    <NumberInput.Scrubber
      class="absolute top-px w-10 bottom-px left-px inline-flex justify-center items-center"
    >
      <ArrowLeftRight class="stroke-primary" />
    </NumberInput.Scrubber>
    <NumberInput.Input
      data-has-scrubber
      class="w-full bg-neutral ps-10 px-6 h-12 border border-primary data-invalid:border-red-400"
    />
    <div
      class="absolute top-px bottom-px right-px flex flex-col overflow-hidden border-l border-l-primary z-1 *:flex-1 *:first:border-b *:first:border-b-primary *:inline-flex *:items-center *:justify-center *:select-none *:cursor-pointer placeholder:text-txt-main/50"
    >
      <NumberInput.IncrementTrigger>
        <ChevronUp class="size-4" />
      </NumberInput.IncrementTrigger>
      <NumberInput.DecrementTrigger>
        <ChevronDown class="size-4" />
      </NumberInput.DecrementTrigger>
    </div>
  </NumberInput.Control>
  {#if quickChoices}
    <div
      class="flex flex-row items-center justify-between mt-1 flex-wrap w-full z-10"
    >
      {#each quickChoices as choice, i (i)}
        <button
          class="border text-xs cursor-pointer mx-px border-primary p-1"
          onclick={() => {
            v = choice.value;
          }}
        >
          {choice.label}
        </button>
      {/each}
    </div>
  {/if}
</NumberInput.Root>
