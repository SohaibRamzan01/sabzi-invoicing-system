import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { nameOf, translate } from './translate'

export { nameOf, translate }

const STORAGE_KEY = 'sabzi_lang'
const I18nContext = createContext(null)

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => (localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ur'))

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr'
  }, [lang])

  const setLang = useCallback((next) => {
    localStorage.setItem(STORAGE_KEY, next)
    setLangState(next)
  }, [])

  const value = useMemo(
    () => ({
      lang,
      setLang,
      isUrdu: lang === 'ur',
      dir: lang === 'ur' ? 'rtl' : 'ltr',
      t: (key, params) => translate(lang, key, params),
      name: (row) => nameOf(row, lang),
    }),
    [lang, setLang],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n needs I18nProvider')
  return value
}
