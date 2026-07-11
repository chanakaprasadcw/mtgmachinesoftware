import { describe, expect, it } from 'vitest'
import { enabledInputCount, isTerminalStatus, progressPercentage } from './utils'

describe('operator-console calculations', () => {
  it('counts enabled loading cells without requiring card quantities', () => {
    expect(enabledInputCount([
      { id: 1, enabled: true },
      { id: 2, enabled: false },
      { id: 3, enabled: true },
    ])).toBe(2)
  })

  it('returns a bounded rounded progress percentage', () => {
    expect(progressPercentage(1, 3)).toBe(33)
    expect(progressPercentage(4, 3)).toBe(100)
    expect(progressPercentage(0, 0)).toBe(0)
  })

  it('keeps emergency stop recoverable and errors terminal', () => {
    expect(isTerminalStatus('emergency_stopped')).toBe(false)
    expect(isTerminalStatus('error')).toBe(true)
    expect(isTerminalStatus('completed')).toBe(true)
  })
})
