import { cloneElement, useId } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

const control =
  'block w-full min-w-0 min-h-12 rounded-md border border-line-strong bg-panel px-3 text-base text-ink transition-colors focus:border-brand focus:outline-2 focus:outline-brand focus:outline-offset-0 disabled:bg-sunken disabled:text-muted aria-invalid:border-danger'

/** Label + one control + help or error. The child receives id and aria props. */
export function Field({ label, hint, error, optional, className, children }) {
  const id = useId()
  const messageId = `${id}-message`
  return (
    <div className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
        {optional ? <span className="ms-1.5 font-normal text-muted">({optional})</span> : null}
      </label>
      {cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? messageId : undefined,
      })}
      {error || hint ? (
        <p id={messageId} role={error ? 'alert' : undefined} className={cn('text-sm', error ? 'text-danger' : 'text-muted')}>
          {error || hint}
        </p>
      ) : null}
    </div>
  )
}

export function Input({ className, ...props }) {
  return <input className={cn(control, className)} {...props} />
}

export function Textarea({ className, ...props }) {
  return <textarea rows={3} className={cn(control, 'py-2.5', className)} {...props} />
}

/** Numeric text input: keeps what is typed, opens the number pad, never scroll-changes. */
export function NumberInput({ prefix, suffix, className, value, onChange, allowNegative = false, ...props }) {
  const handle = (event) => {
    const next = event.target.value.replace(/[٠-٩۰-۹]/g, (d) => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d) >= 0 ? '٠١٢٣٤٥٦٧٨٩'.indexOf(d) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)])
    if ((allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/).test(next)) onChange(next)
  }
  return (
    <div dir="ltr" className="relative">
      {prefix ? <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted">{prefix}</span> : null}
      <input
        onFocus={(event) => event.target.select()}
        inputMode={allowNegative ? 'text' : 'decimal'}
        autoComplete="off"
        value={value ?? ''}
        onChange={handle}
        className={cn(control, 'text-lg font-semibold tabular-nums', prefix && 'pl-11', suffix && 'pr-14', className)}
        {...props}
      />
      {suffix ? <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">{suffix}</span> : null}
    </div>
  )
}

export function Select({ className, children, ...props }) {
  return (
    <div className="relative">
      <select className={cn(control, 'appearance-none pe-10', className)} {...props}>{children}</select>
      <ChevronDown aria-hidden className="pointer-events-none absolute inset-y-0 end-3 my-auto size-5 text-muted" />
    </div>
  )
}
