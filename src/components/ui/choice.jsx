import { Switch as RadixSwitch, ToggleGroup } from 'radix-ui'
import { cn } from '@/lib/cn'
import { useI18n } from '@/i18n'

export function Switch({ className, ...props }) {
  return (
    <RadixSwitch.Root dir="ltr" className={cn('relative h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors before:absolute before:-inset-2 data-[state=checked]:bg-brand', className)} {...props}>
      <RadixSwitch.Thumb className="block size-5 translate-x-1 rounded-full bg-white transition-transform duration-150 data-[state=checked]:translate-x-6" />
    </RadixSwitch.Root>
  )
}

/** Small set of exclusive choices: filters, language, unit of view. */
export function Segmented({ value, onChange, options, label, className }) {
  const { isUrdu } = useI18n()
  return (
    <ToggleGroup.Root type="single" dir={isUrdu ? 'rtl' : 'ltr'} value={value} onValueChange={(v) => v && onChange(v)} aria-label={label} className={cn('flex gap-1 overflow-x-auto rounded-md bg-sunken p-1', className)}>
      {options.map((o) => (
        <ToggleGroup.Item key={o.value} value={o.value} lang={o.lang} className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-sm px-3 text-sm font-semibold whitespace-nowrap text-muted transition-colors hover:text-ink data-[state=on]:bg-panel data-[state=on]:text-brand">
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
