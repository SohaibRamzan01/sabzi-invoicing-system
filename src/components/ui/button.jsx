import { cva } from 'class-variance-authority'
import { LoaderCircle } from 'lucide-react'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/cn'

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap select-none transition-colors duration-150 active:opacity-85 disabled:opacity-50 disabled:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        accent: 'bg-accent text-on-accent hover:bg-accent-hover',
        brand: 'bg-brand text-on-brand hover:bg-brand-hover',
        outline: 'border border-line-strong bg-panel text-ink hover:bg-sunken',
        ghost: 'text-brand hover:bg-brand-soft',
        danger: 'bg-danger text-white hover:bg-danger-hover',
        dangerGhost: 'text-danger hover:bg-danger-soft',
      },
      size: {
        md: 'min-h-11 px-4 text-[0.9375rem]',
        lg: 'min-h-13 px-5 text-base',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'outline', size: 'md' },
  },
)

export function Button({ variant, size, asChild, loading, disabled, className, children, type, ...props }) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      type={asChild ? undefined : (type ?? 'button')}
      {...props}
    >
      {/* Slot accepts exactly one child, so nothing may be rendered beside it. */}
      {asChild ? children : <>{loading ? <LoaderCircle className="animate-spin" aria-hidden /> : null}{children}</>}
    </Comp>
  )
}

/** Icon-only button. `label` is required: it is the accessible name and tooltip. */
export function IconButton({ label, children, variant = 'ghost', ...props }) {
  return (
    <Button variant={variant} size="icon" aria-label={label} title={label} {...props}>
      {children}
    </Button>
  )
}
