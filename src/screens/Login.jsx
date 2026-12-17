import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { Button, Field, Input, Segmented } from '@/components/ui'
import { useI18n } from '@/i18n'

const errorKeys = { wrong: 'login.errorWrong', blocked: 'login.errorBlocked', offline: 'login.errorOffline' }

export default function Login() {
  const { t, lang, setLang } = useI18n()
  const { status, signIn } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    if (!username.trim() || !password) return setError(t('login.errorRequired'))
    setBusy(true)
    setError('')
    const result = await signIn(username.trim(), password)
    if (!result.ok) {
      setError(t(errorKeys[result.code] ?? 'login.errorOther'))
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-dvh bg-brand lg:grid-cols-2">
      <div className="flex items-end justify-between gap-4 p-6 text-on-brand lg:items-center lg:justify-center">
        <div className="flex items-center gap-4 lg:flex-col lg:text-center">
          <img src="./icon-192.png" alt="" className="size-16 rounded-lg lg:size-28" />
          <p className="text-2xl font-bold lg:text-4xl">{t('app.name')}</p>
        </div>
      </div>
      <div className="flex flex-col justify-center rounded-t-lg bg-ground p-6 pb-[max(2rem,env(safe-area-inset-bottom))] lg:rounded-none">
        <div className="mx-auto grid w-full max-w-sm gap-6">
          <Segmented label={t('common.language')} value={lang} onChange={setLang} options={[{ value: 'ur', label: 'اردو', lang: 'ur' }, { value: 'en', label: 'English', lang: 'en' }]} />
          <h1 className="text-2xl font-bold">{t('login.title')}</h1>
          {status === 'unconfigured' ? (
            <p role="alert" className="rounded-md bg-warn-soft p-4 text-warn">{t('login.unconfigured')}</p>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-4">
              <Field label={t('login.username')}>
                <Input dir="ltr" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
              </Field>
              <div className="relative">
                <Field label={t('login.password')}>
                  <Input dir="ltr" className="pr-12" type={visible ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </Field>
                <button type="button" aria-label={t(visible ? 'login.hide' : 'login.show')} onClick={() => setVisible(!visible)} className="absolute right-0.5 bottom-0.5 flex size-11 items-center justify-center rounded-md text-muted hover:text-ink">
                  {visible ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
                </button>
              </div>
              {error ? <p role="alert" className="text-sm font-semibold text-danger">{error}</p> : null}
              <Button type="submit" variant="accent" size="lg" loading={busy}>{t('login.submit')}</Button>
              <p className="text-sm text-muted">{t('login.help')}</p>
            </form>
          )}
        </div>
      </div>
    </main>
  )
}
