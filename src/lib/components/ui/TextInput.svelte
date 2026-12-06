<script lang="ts">
  import type {
    HTMLInputTypeAttribute,
    HTMLInputAttributes,
  } from 'svelte/elements';
  import {
    cn,
    tv,
    type ClassValue,
    type VariantProps,
  } from 'tailwind-variants';

  const tInput = tv({
    base: 'py-2 h-fit cursor-pointer w-full outline outline-neutral-fg',
    variants: {
      color: {
        primary: 'active:outline-primary focus:outline-primary',
        secondary: 'active:outline-secondary focus:outline-secondary',
        accent: 'active:outline-accent focus:outline-accent',
        error: 'active:outline-error focus:outline-error',
        success: 'active:outline-success focus:outline-success',
        warn: 'active:outline-warn focus:outline-warn',
        info: 'active:outline-info focus:outline-info',
      },
      isize: {
        sm: 'bt px-4',
        md: 'bt-md leading-8 px-6',
        lg: 'bt-lg leading-10 px-8',
      },
    },
    defaultVariants: {
      color: 'primary',
      isize: 'sm',
    },
  });

  type TextInputVariants = VariantProps<typeof tInput>;

  type TextInputProps = {
    type?: HTMLInputTypeAttribute;
    value?: string;
    placeholder?: string;
    class?: ClassValue;
    color?: TextInputVariants['color'];
    isize?: TextInputVariants['isize'];
  } & HTMLInputAttributes;

  let {
    type = 'text',
    value = $bindable(''),
    placeholder = '',
    class: className,
    color,
    isize,
    ...props
  }: TextInputProps = $props();

  const tInputStyles = $derived(tInput({ color, isize }));
</script>

<input
  bind:value
  {type}
  {placeholder}
  class={cn(tInputStyles, className)}
  {...props}
/>
