import { AlertDialog, Dialog } from 'radix-ui'
import { X } from 'lucide-react'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { Button, IconButton } from './button'

const overlay = 'fixed inset-0 z-50 bg-ink/45 animate-fade'
const panel =
  'fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-lg bg-panel shadow-overlay animate-sheet sm:inset-y-0 sm:my-auto sm:h-fit sm:rounded-lg'

/** Bottom sheet on phones, centred dialog from 640 px. */
export function Sheet({ open, onOpenChange, title, description, footer, children, className }) {
  const { t } = useI18n()
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content className={cn(panel, className)} {...(description ? {} : { 'aria-describedby': undefined })}>
          <header className="flex items-start justify-between gap-3 border-b border-line py-2 ps-4 pe-2">
            <div className="py-1.5">
              <Dialog.Title className="text-lg font-bold">{title}</Dialog.Title>
              {description ? <Dialog.Description className="text-sm text-muted">{description}</Dialog.Description> : null}
            </div>
            <Dialog.Close asChild>
              <IconButton label={t('common.close')}><X aria-hidden /></IconButton>
            </Dialog.Close>
          </header>
          <div className="grid gap-4 overflow-y-auto overscroll-contain p-4">{children}</div>
          {footer ? <footer className="flex gap-3 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))] *:flex-1">{footer}</footer> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Only for actions that cannot be undone. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, onConfirm, loading, danger = true }) {
  const { t } = useI18n()
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content className={cn(panel, 'sm:max-w-md')}>
          <div className="grid gap-2 p-5">
            <AlertDialog.Title className="text-lg font-bold">{title}</AlertDialog.Title>
            <AlertDialog.Description className="text-muted">{description}</AlertDialog.Description>
          </div>
          <div className="flex gap-3 p-4 pt-0 pb-[max(1rem,env(safe-area-inset-bottom))] *:flex-1">
            <AlertDialog.Cancel asChild><Button>{t('common.cancel')}</Button></AlertDialog.Cancel>
            <Button variant={danger ? 'danger' : 'accent'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
