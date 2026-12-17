import { nameOf, translate } from '@/i18n'
import { formatDate, formatRate } from '@/lib/format'
import { unitLabel } from '@/lib/units'

const GREEN = '#1b4326'

/** One A4 page for the shop wall (718 px = A4 minus 10 mm margins). Takes public rows only. */
export function RateSheet({ id = 'rate-sheet', rows, business, date, lang }) {
  const t = (key, params) => translate(lang, key, params)
  const urdu = lang === 'ur'
  const columns = rows.length > 40 ? 3 : rows.length > 14 ? 2 : 1
  const perColumn = Math.ceil(rows.length / columns)
  // 850 px is what is left on the page for rows after the header and note.
  const rowHeight = Math.min(58, Math.floor(850 / Math.max(perColumn, 1)))
  const font = Math.max(12, Math.min(columns === 1 ? 26 : 21, Math.floor(rowHeight * (urdu ? 0.44 : 0.5))))
  // Long names shrink instead of running into the price.
  const nameWidth = (718 - 26 * (columns - 1)) / columns - (font + 2) * 2.4 - 48
  const nameSize = (row) => Math.max(11, Math.min(font, Math.floor((nameWidth - (row.isStale ? 56 : 0)) / (nameOf(row, lang).length * (urdu ? 0.5 : 0.6)))))
  const hasStale = rows.some((row) => row.isStale)
  return (
    <div id={id} lang={lang} dir={urdu ? 'rtl' : 'ltr'} className={urdu ? 'font-urdu' : 'num-font'} style={{ width: 718, boxSizing: 'border-box', background: '#ffffff', color: '#000000', letterSpacing: 0 }}>
      <div style={{ background: GREEN, color: '#ffffff', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24, padding: '14px 22px', lineHeight: urdu ? 2 : 1.35 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 30, fontWeight: 700 }}>{nameOf(business, lang) || t('app.name')}</div>
          {business?.phone ? <div dir="ltr" className="num-font" style={{ fontSize: 15, textAlign: urdu ? 'right' : 'left' }}>{business.phone}</div> : null}
        </div>
        <div style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#f0b232' }}>{t('rates.title')}</div>
          <div style={{ fontSize: 18 }}>{formatDate(date, lang)}</div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap: 26, marginTop: 12 }}>
        {Array.from({ length: columns }, (_, c) => (
          <div key={c}>
            {rows.slice(c * perColumn, (c + 1) * perColumn).map((row) => (
              <div key={row.vegetableId} style={{ height: rowHeight, boxSizing: 'border-box', borderBottom: `1px solid ${GREEN}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: urdu ? '0 10px 0 4px' : '0 4px', lineHeight: urdu ? 1.8 : 1.15, whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: nameSize(row), fontWeight: 700 }}>
                  {nameOf(row, lang)}
                  {row.isStale ? <span style={{ fontSize: 12, fontWeight: 400, color: '#3d463f' }}> ({formatDate(row.sourceDate, lang, { year: false })})</span> : null}
                </span>
                <span>
                  <span className="num-font" style={{ fontSize: font + 2, fontWeight: 800 }}>{formatRate(row.rate)}</span>
                  <span style={{ fontSize: Math.max(12, font * 0.62) }}> /{unitLabel(row.baseUnit, lang)}</span>
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div style={{ textAlign: 'center', fontSize: 13, color: '#3d463f', paddingTop: 10, lineHeight: urdu ? 2 : 1.4 }}>{t('rates.note')}{hasStale ? ` ${t('rates.old')}` : ''}</div>
    </div>
  )
}
