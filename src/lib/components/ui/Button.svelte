<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { tv, type ClassValue, type VariantProps } from 'tailwind-variants';

  const button = tv({
    base: 'py-2 h-fit inline-flex cursor-pointer items-center justify-center active:scale-0.95 transition-transform hover:scale-110 disabled:grayscale disabled:cursor-not-allowed',
    variants: {
      color: {
        primary: 'pix-border pix-border-primary',
        secondary: 'pix-border pix-border-secondary',
        accent: 'pix-border pix-border-accent',
        error: 'pix-border pix-border-error',
        success: 'pix-border pix-border-success',
        warn: 'pix-border pix-border-warn',
        info: 'pix-border pix-border-info',
      },
      size: {
        sm: 'bt px-4',
        md: 'bt-md leading-8 px-6',
        lg: 'bt-lg leading-10 px-8',
      },
    },
    defaultVariants: {
      color: 'primary',
      size: 'sm',
    },
  });

  type ButtonVariants = VariantProps<typeof button>;

  type ButtonProps = {
    class?: ClassValue;
    children?: Snippet;
    color?: ButtonVariants['color'];
    size?: ButtonVariants['size'];
  } & HTMLButtonAttributes;

  let {
    class: className,
    color,
    size,
    children,
    ...props
  }: ButtonProps = $props();

  const buttonClasses = $derived(button({ color, size, class: className }));
</script>

<button class={buttonClasses} {...props}>
  {@render children?.()}
</button>

<!-- <style>
  .btn {
    position: relative;
    &::after {
      content: '';
      position: absolute;
      display: block;
      width: 0;
      z-index: 1;
      border-style: solid;
      border-color: transparent #fff;
      border-width: 6px 0px 6px 18px;
      top: 50%;
      right: -18px;
      margin-top: -6px;
    }
    &::before {
      content: '';
      position: absolute;
      display: block;
      width: 0;
      z-index: 1;
      border-style: solid;
      border-color: transparent #fff;
      border-width: 6px 18px 6px 0px;
      top: 50%;
      left: -18px;
      margin-top: -6px;
    }
  }
</style> -->
