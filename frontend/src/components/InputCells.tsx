import { Box, Power } from 'lucide-react'
import type { InputCellConfig, InputCellSnapshot } from '../types'

interface InputCellsProps {
  inputs: InputCellConfig[]
  liveInputs?: InputCellSnapshot[]
  onChange: (inputs: InputCellConfig[]) => void
  disabled: boolean
}

export function InputCells({ inputs, liveInputs, onChange, disabled }: InputCellsProps) {
  function update(id: number, patch: Partial<InputCellConfig>) {
    onChange(inputs.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  return (
    <section className="panel inputs-panel" aria-labelledby="loading-cells-title">
      <div className="panel-heading compact">
        <div>
          <span className="section-index">02</span>
          <h2 id="loading-cells-title">Loading cells</h2>
        </div>
        <span className="section-count">5 INPUTS</span>
      </div>

      <div className="input-cell-list">
        {inputs.map((input) => {
          const live = liveInputs?.find((item) => item.id === input.id)
          const state = live?.state ?? (input.enabled ? 'ready' : 'disabled')
          return (
            <article
              className={`input-cell ${input.enabled ? 'enabled' : 'disabled'} state-${state}`}
              key={input.id}
            >
              <div className="input-identity">
                <Box size={17} />
                <div>
                  <strong>IN {String(input.id).padStart(2, '0')}</strong>
                  <span>{state.replace('_', ' ')}</span>
                </div>
              </div>

              <button
                type="button"
                className={`power-toggle ${input.enabled ? 'on' : ''}`}
                onClick={() => update(input.id, { enabled: !input.enabled })}
                disabled={disabled}
                aria-label={`${input.enabled ? 'Disable' : 'Enable'} input ${input.id}`}
                aria-pressed={input.enabled}
              >
                <Power size={14} />
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}
