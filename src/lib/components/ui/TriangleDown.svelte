<script lang="ts">
  import type { SVGAttributes } from 'svelte/elements';
  import { tv, type ClassValue, type VariantProps } from 'tailwind-variants';

  const triangleDown = tv({
    base: '',
    variants: {
      color: {
        primary: '*:fill-primary',
        secondary: '*:fill-secondary',
        accent: '*:fill-accent',
      },
    },
    defaultVariants: {
      color: 'primary',
    },
  });

  type TriangleDownVariants = VariantProps<typeof triangleDown>;
  type TriangleDownProps = {
    class?: ClassValue;
    color?: TriangleDownVariants['color'];
  } & SVGAttributes<SVGSVGElement>;

  let { class: ClassName, color, ...props }: TriangleDownProps = $props();

  const triangleDownClasses = $derived(
    triangleDown({ class: ClassName, color }),
  );
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  shape-rendering="crispEdges"
  viewBox="0 0 64 64"
  class={triangleDownClasses}
  {...props}
>
  <path d="M4 0h56v16H4zM0 4h4v4H0zM60 4h4v4h-4z" />
  <path d="M0 8h4v8H0zM60 8h4v8h-4zM4 16h4v8H4z" opacity=".53" />
  <path d="M8 16h48v8H8z" />
  <path d="M56 16h4v8h-4zM8 24h4v8H8z" opacity=".537" />
  <path d="M12 24h40v8H12z" />
  <path d="M52 24h4v8h-4zM12 32h4v12h-4z" opacity=".537" />
  <path d="M16 32h32v12H16z" />
  <path d="M48 32h4v12h-4zM16 44h4v8h-4z" opacity=".537" />
  <path d="M20 44h24v8H20z" />
  <path d="M44 44h4v8h-4zM20 52h4v8h-4z" opacity=".537" />
  <path d="M24 52h16v8H24z" />
  <path d="M40 52h4v8h-4zM24 60h4v4h-4z" opacity=".537" />
  <path d="M28 60h8v4h-8z" />
  <path d="M36 60h4v4h-4z" opacity=".537" />
</svg>
