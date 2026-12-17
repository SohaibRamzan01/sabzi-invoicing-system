import { describe, expect, it } from 'vitest'
import { addDays, diffDays, dueDate, dueStatus, isValidDate, todayString } from './dates.js'

describe('calendar dates', () => {
  it('uses local parts for today', () => {
    expect(todayString(new Date(2026, 11, 20, 23, 59))).toBe('2026-12-20')
  })

  it.each([
    ['2026-12-20', 5, '2026-12-25'],
    ['2026-01-31', 1, '2026-02-01'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2024-02-28', 1, '2024-02-29'],
    ['2024-02-29', 1, '2024-03-01'],
    ['2025-03-01', -1, '2025-02-28'],
    ['2026-03-08', 1, '2026-03-09']
  ])('adds days across boundaries: %s', (from, days, to) => {
    expect(addDays(from, String(days))).toBe(to)
    expect(dueDate(from, days)).toBe(to)
    expect(diffDays(from, to)).toBe(days)
  })

  it('validates real calendar dates', () => {
    for (const date of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-00-01', '2026-1-01', '', null]) expect(isValidDate(date)).toBe(false)
    expect(isValidDate('2024-02-29')).toBe(true)
    expect(isValidDate('0099-01-01')).toBe(true)
    expect(addDays('bad', 1)).toBeNull()
    expect(diffDays('bad', '2026-12-20')).toBeNull()
  })

  it('classifies due dates and gives absolute day distances', () => {
    const status = (date, outstanding = 100) => dueStatus({ dueDate: date, today: '2026-12-20', outstanding })
    expect(status('2026-12-19')).toEqual({ state: 'overdue', days: 1 })
    expect(status('2026-12-25')).toEqual({ state: 'upcoming', days: 5 })
    expect(status('2026-12-20')).toEqual({ state: 'today', days: 0 })
    expect(status(null)).toEqual({ state: 'none', days: 0 })
    expect(status('2026-12-19', '-10')).toEqual({ state: 'paid', days: 0 })
  })
})
