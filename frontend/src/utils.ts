import type { InputCellConfig, JobStatus } from './types'

export function enabledInputCount(inputs: InputCellConfig[]): number {
  return inputs.filter((input) => input.enabled).length
}

export function progressPercentage(processed: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((processed / total) * 100)))
}

export function isTerminalStatus(status: JobStatus): boolean {
  return ['completed', 'stopped', 'error'].includes(status)
}
