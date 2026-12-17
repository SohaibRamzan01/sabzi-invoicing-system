import { describe, expect, it } from 'vitest'
import en from './en'
import ur from './ur'

const params = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join()

describe('translations', () => {
  it('has the same keys in both languages', () => {
    expect(Object.keys(ur).sort()).toEqual(Object.keys(en).sort())
  })
  it('uses the same parameters and is never empty', () => {
    for (const key of Object.keys(en)) {
      expect(ur[key].trim(), key).not.toBe('')
      expect(params(ur[key]), key).toBe(params(en[key]))
    }
  })
})
