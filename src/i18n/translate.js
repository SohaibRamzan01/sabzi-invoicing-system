import en from './en'
import ur from './ur'

const dictionaries = { en, ur }

/** Works outside React too (receipts, WhatsApp text). Falls back to English, then to the key. */
export function translate(lang, key, params) {
  const text = dictionaries[lang]?.[key] ?? en[key] ?? key
  return params ? text.replace(/\{(\w+)\}/g, (match, name) => params[name] ?? match) : text
}

/** Pick the right language from a row with name_en / name_ur. */
export function nameOf(row, lang) {
  if (!row) return ''
  return (lang === 'ur' ? row.name_ur || row.name_en : row.name_en || row.name_ur) || ''
}
