import { tv, type VariantProps } from 'tailwind-variants';

export const dialogStyles = tv({
  slots: {
    base: 'px-4 flex flex-col items-start relative transition-transform duration-200 ease-in-out outline-0 max-w-[95vw] max-h-[95vh] z-15 relative',
    title: 'm6x11-md text-center underline',
    desc: 'py-2',
    closeTrigger:
      'absoltue outline-none inline-flex items-center absolute justify-center px-1 top-2 right-2 bg-transparent hover:scale-110 transition-transform transition-colors duration-200 ease',
    backdrop: 'fixed inset-0 z-15',
    pos: 'flex items-center justify-center fixed inset-0 z-16',
  },
  variants: {
    color: {
      default: {
        base: 'bg-neutral border-2 border-neutral-fg',
        title: 'text-txt-main',
        closeTrigger: 'hover:bg-primary/50',
        backdrop: 'bg-stone-900/50',
      },
      primary: {
        base: 'bg-neutral border-2 border-primary',
        title: 'text-primary',
        closeTrigger: 'hover:bg-primary/50',
        backdrop: 'bg-primary-darker/60',
      },
      secondary: {
        base: 'bg-neutral border-2 border-secondary',
        title: 'text-secondary',
        closeTrigger: 'hover:bg-secondary/50',
        backdrop: 'bg-secondary-darker/60',
      },
      accent: {
        base: 'bg-neutral border-2 border-accent',
        title: 'text-accent',
        closeTrigger: 'hover:bg-accent/50',
        backdrop: 'bg-accent-darker/60',
      },
      error: {
        base: 'bg-neutral border-2 border-error',
        title: 'text-error',
        closeTrigger: 'hover:bg-error/50',
        backdrop: 'bg-error-darker/60',
      },
      success: {
        base: 'bg-neutral border-2 border-success',
        title: 'text-success',
        closeTrigger: 'hover:bg-success/50',
        backdrop: 'bg-success-darker/60',
      },
      warn: {
        base: 'bg-neutral border-2 border-warn',
        title: 'text-warn',
        closeTrigger: 'hover:bg-warn/50',
        backdrop: 'bg-warn-darker/60',
      },
      info: {
        base: 'bg-neutral border-2 border-info-dark',
        title: 'text-info',
        closeTrigger: 'hover:bg-info/50',
        backdrop: 'bg-info-darker/60',
      },
    },
  },
  defaultVariants: {
    color: 'primary',
  },
});

export type DialogVariants = VariantProps<typeof dialogStyles>;
