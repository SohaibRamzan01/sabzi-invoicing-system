import { useState } from 'react'
import { useAuth } from '@/auth/AuthProvider'
import { useI18n } from '@/i18n'
import { Button, Field, Panel, Switch } from '@/components/ui'
import { ErrorText, FormField, useAction } from './shared'

const FIELDS = { wrong_password: 'currentPassword', current_required: 'currentPassword', username_taken: 'ownerUsername', invalid_username: 'ownerUsername', invalid_password: 'newPassword', same_password: 'newPassword', weak_password: 'newPassword', password_mismatch: 'repeatPassword' }
const fail = code => { throw Object.assign(new Error(code), { code, field: FIELDS[code] }) }

export default function MyLogin() {
  const { t } = useI18n()
  const { user, updateLogin } = useAuth()
  const action = useAction()
  const [username, setUsername] = useState(user.username)
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [visible, setVisible] = useState(false)
  const type = visible ? 'text' : 'password'
  const submit = async event => {
    event.preventDefault()
    const wanted = username.trim().toLowerCase()
    const saved = await action.run(async () => {
      if (wanted === user.username && !password) fail('nothing_changed')
      if (!/^[a-z0-9._-]{3,30}$/.test(wanted)) fail('invalid_username')
      if (password && password.length < 8) fail('invalid_password')
      if (password !== repeat) fail('password_mismatch')
      if (!current) fail('current_required')
      const result = await updateLogin({ currentPassword: current, username: wanted, password })
      if (!result.ok) fail(result.code)
    }, 'loginUpdated')
    if (!saved) return
    setUsername(wanted)
    setCurrent('')
    setPassword('')
    setRepeat('')
    setVisible(false)
  }
  return <Panel title={t('admin.myLogin')} padded>
    <form className="grid max-w-lg gap-4" noValidate onSubmit={submit}>
      <p className="text-sm text-muted">{t('admin.myLoginHelp')}</p>
      <FormField field="ownerUsername" value={username} onChange={setUsername} error={action.error} hint={t('admin.usernameHint')} autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr" />
      <FormField field="newPassword" type={type} value={password} onChange={setPassword} error={action.error} hint={t('admin.newPasswordHint')} autoComplete="new-password" dir="ltr" />
      {password ? <FormField field="repeatPassword" type={type} value={repeat} onChange={setRepeat} error={action.error} autoComplete="new-password" dir="ltr" /> : null}
      <FormField field="currentPassword" type={type} value={current} onChange={setCurrent} error={action.error} autoComplete="current-password" dir="ltr" />
      <Field label={t('admin.showPasswords')}><Switch checked={visible} onCheckedChange={setVisible} /></Field>
      {action.error && !action.error.field ? <ErrorText error={action.error} /> : null}
      <Button className="justify-self-start" variant="brand" type="submit" loading={action.busy}>{t('admin.saveLogin')}</Button>
    </form>
  </Panel>
}
