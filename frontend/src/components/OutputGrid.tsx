import { Archive, CircleAlert, SlidersHorizontal } from 'lucide-react'
import type { OutputBinConfig, OutputBinSnapshot } from '../types'

interface OutputGridProps {
  bins: OutputBinConfig[]
  liveBins?: OutputBinSnapshot[]
  selectedBinId: number
  onSelect: (id: number) => void
}

function operatorLabel(operator: string) {
  if (operator === 'manual_review') return 'Review'
  if (operator === 'fallback') return 'Fallback'
  return 'Rule'
}

export function OutputGrid({ bins, liveBins, selectedBinId, onSelect }: OutputGridProps) {
  const activeCount = bins.filter((item) => item.enabled).length

  return (
    <section className="panel output-panel" aria-labelledby="output-cells-title">
      <div className="panel-heading output-heading">
        <div>
          <span className="section-index">03</span>
          <h2 id="output-cells-title">Output matrix</h2>
        </div>
        <div className="output-heading-meta">
          <span>{activeCount} active</span>
          <span>20 total</span>
        </div>
      </div>

      <div className="output-grid">
        {bins.map((bin) => {
          const live = liveBins?.find((item) => item.id === bin.id)
          const count = live?.count ?? 0
          const state = live?.state ?? (bin.enabled ? 'ready' : 'disabled')
          const percentage = Math.min(100, Math.round((count / bin.capacity) * 100))
          const exceptional = ['full', 'error'].includes(state)
          return (
            <button
              type="button"
              key={bin.id}
              className={`output-cell ${bin.enabled ? 'enabled' : 'disabled'} ${
                selectedBinId === bin.id ? 'selected' : ''
              } state-${state}`}
              onClick={() => onSelect(bin.id)}
              aria-label={`Configure output ${bin.id}: ${bin.label}`}
            >
              <div className="output-cell-topline">
                <span className="output-number">OUT {String(bin.id).padStart(2, '0')}</span>
                {exceptional ? <CircleAlert size={14} /> : bin.enabled ? <Archive size={14} /> : <SlidersHorizontal size={13} />}
              </div>
              <strong>{bin.label}</strong>
              <span className="rule-kind">
                {bin.enabled ? `${operatorLabel(bin.rule.operator)} · ${bin.rule.field}` : 'Not assigned'}
              </span>
              <div className="capacity-line">
                <div className="capacity-track">
                  <span style={{ width: `${percentage}%` }} />
                </div>
                <span>{count}/{bin.capacity}</span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}

