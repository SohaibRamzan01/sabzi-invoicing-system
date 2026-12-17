import { useEffect, useState } from 'react'
import { useManageSalesman } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { openWhatsApp } from '@/lib/share'
import { Button, ConfirmDialog, Panel, Row } from '@/components/ui'
import { ErrorText, FormField, useAction, useUnsaved } from './shared'

function suggestPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => alphabet[byte % alphabet.length]).join('')
}

export default function SalesmanLogin({ salesman, onDirtyChange }) {
  const { t } = useI18n()
  const manage = useManageSalesman()
  const action = useAction()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [credentials, setCredentials] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [resetting, setResetting] = useState(false)
  const dirty = Boolean(username || password)
  const guard = useUnsaved(dirty)
  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false) }, [dirty, onDirtyChange])
  const hasLogin = Boolean(salesman.login_username)
  const perform = async kind => {
    const result = await action.run(async () => {
      const result = await manage({ action: kind, salesmanId: salesman.id, username: username.trim().toLowerCase(), password })
      if (!result.ok) throw Object.assign(new Error(result.code), { code: result.code, field: ['username_taken', 'invalid_username'].includes(result.code) ? 'username' : result.code === 'invalid_password' ? 'password' : null })
      return true
    }, 'loginUpdated')
    if (result) {
      if (['create', 'reset'].includes(kind)) setCredentials({ username: kind === 'create' ? username.trim().toLowerCase() : salesman.login_username, password })
      setPassword('')
      setUsername('')
      setResetting(false)
      setConfirm(null)
    }
  }
  const message = credentials ? t('admin.loginMessage', credentials) : ''
  return <div className="grid gap-4">
    <Panel title={t('admin.login')}>
      {hasLogin ? <Row title={salesman.login_username} subtitle={t(salesman.login_active ? 'admin.loginActive' : 'admin.loginBlocked')} /> : <p className="p-4 text-muted">{t('admin.noLogin')}</p>}
    </Panel>
    {!hasLogin || resetting ? <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void perform(hasLogin ? 'reset' : 'create') }}>
      {!hasLogin ? <FormField field="username" value={username} onChange={setUsername} error={action.error} autoComplete="off" autoCapitalize="none" dir="ltr" hint={t('admin.usernameHint')} /> : null}
      <FormField field="password" type="text" value={password} onChange={setPassword} error={action.error} autoComplete="new-password" dir="ltr" hint={t('admin.passwordHint')} />
      <div className="flex flex-wrap gap-2"><Button onClick={() => setPassword(suggestPassword())}>{t('admin.suggestPassword')}</Button><Button variant="brand" type="submit" loading={action.busy}>{t(hasLogin ? 'admin.resetPassword' : 'admin.createLogin')}</Button></div>
    </form> : <div className="flex flex-wrap gap-2"><Button onClick={() => setResetting(true)} disabled={action.busy}>{t('admin.resetPassword')}</Button><Button onClick={() => setConfirm(salesman.login_active ? 'block' : 'unblock')} disabled={action.busy}>{t(salesman.login_active ? 'admin.block' : 'admin.unblock')}</Button><Button variant="dangerGhost" onClick={() => setConfirm('delete')} disabled={action.busy}>{t('admin.deleteLogin')}</Button></div>}
    {credentials ? <Panel title={t('admin.keepLogin')} padded><div className="grid gap-3"><p>{t('admin.passwordOnce')}</p><dl className="grid gap-1"><dt>{t('admin.username')}</dt><dd dir="ltr" className="break-all font-semibold">{credentials.username}</dd><dt>{t('admin.password')}</dt><dd dir="ltr" className="break-all font-semibold">{credentials.password}</dd></dl><div className="flex flex-wrap gap-2"><Button loading={action.busy} onClick={() => action.run(() => navigator.clipboard.writeText(message), 'copied')}>{t('admin.copy')}</Button>{salesman.phone ? <Button onClick={() => openWhatsApp(salesman.phone, message)}>{t('admin.sendWhatsApp')}</Button> : null}<Button onClick={() => setCredentials(null)}>{t('admin.done')}</Button></div></div></Panel> : null}
    <ErrorText error={action.error} />
    <ConfirmDialog open={Boolean(confirm)} onOpenChange={open => { if (!open) setConfirm(null) }} title={t(`admin.${confirm === 'delete' ? 'deleteLogin' : confirm === 'unblock' ? 'unblock' : 'block'}`)} description={t(confirm === 'delete' ? 'admin.deleteLoginText' : confirm === 'unblock' ? 'admin.unblockText' : 'admin.blockText')} confirmLabel={t(confirm === 'delete' ? 'admin.deleteLogin' : confirm === 'unblock' ? 'admin.unblock' : 'admin.block')} danger={confirm !== 'unblock'} loading={action.busy} onConfirm={() => perform(confirm)} />
    {guard.dialog}
  </div>
}
