import { Check, CircleHelp, LockKeyhole, SlidersHorizontal } from 'lucide-react'
import type { GameProfile, OutputBinConfig, RuleOperator, SortField } from '../types'

interface BinEditorProps {
  bin: OutputBinConfig
  game?: GameProfile
  onChange: (bin: OutputBinConfig) => void
  disabled: boolean
}

function operatorFor(field?: SortField): RuleOperator {
  if (!field) return 'fallback'
  if (field.data_type === 'enum') return 'in'
  return 'range'
}

export function BinEditor({ bin, game, onChange, disabled }: BinEditorProps) {
  const selectedField = game?.sort_fields.find((field) => field.key === bin.rule.field)

  function setField(fieldKey: string) {
    if (fieldKey === 'manual_review') {
      onChange({
        ...bin,
        enabled: true,
        label: bin.label || 'Manual review',
        rule: { field: 'confidence', operator: 'manual_review', min_value: null, max_value: null, values: [] },
      })
      return
    }
    if (fieldKey === 'fallback') {
      onChange({
        ...bin,
        enabled: true,
        rule: { field: 'fallback', operator: 'fallback', min_value: null, max_value: null, values: [] },
      })
      return
    }
    const field = game?.sort_fields.find((item) => item.key === fieldKey)
    onChange({
      ...bin,
      enabled: true,
      rule: {
        field: fieldKey,
        operator: operatorFor(field),
        min_value: null,
        max_value: null,
        values: field?.data_type === 'enum' && field.values[0] ? [field.values[0]] : [],
      },
    })
  }

  function updateRule(patch: Partial<OutputBinConfig['rule']>) {
    onChange({ ...bin, rule: { ...bin.rule, ...patch } })
  }

  return (
    <aside className="panel bin-editor" aria-labelledby="bin-editor-title">
      <div className="panel-heading compact">
        <div>
          <span className="section-index">CONFIGURE</span>
          <h2 id="bin-editor-title">Output {String(bin.id).padStart(2, '0')}</h2>
        </div>
        <SlidersHorizontal size={18} />
      </div>

      <div className="editor-status-row">
        <button
          type="button"
          role="switch"
          aria-checked={bin.enabled}
          className={`switch ${bin.enabled ? 'on' : ''}`}
          onClick={() => onChange({ ...bin, enabled: !bin.enabled })}
          disabled={disabled}
        >
          <span />
        </button>
        <div>
          <strong>{bin.enabled ? 'Cell enabled' : 'Cell disabled'}</strong>
          <span>{bin.enabled ? 'Available to the routing engine' : 'Ignored during sorting'}</span>
        </div>
      </div>

      <div className="field-group">
        <label htmlFor="bin-label">Cell label</label>
        <input
          id="bin-label"
          value={bin.label}
          onChange={(event) => onChange({ ...bin, label: event.target.value })}
          disabled={disabled}
          maxLength={80}
        />
      </div>

      <div className="editor-grid">
        <div className="field-group">
          <label htmlFor="bin-capacity">Capacity</label>
          <input
            id="bin-capacity"
            type="number"
            min={1}
            max={5000}
            value={bin.capacity}
            onChange={(event) => onChange({ ...bin, capacity: Number(event.target.value) })}
            disabled={disabled}
          />
        </div>
        <div className="field-group">
          <label htmlFor="bin-priority">Priority</label>
          <input
            id="bin-priority"
            type="number"
            min={1}
            max={1000}
            value={bin.priority}
            onChange={(event) => onChange({ ...bin, priority: Number(event.target.value) })}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="editor-divider" />

      <div className="field-group">
        <label htmlFor="rule-field">Sort criterion</label>
        <select
          id="rule-field"
          value={
            bin.rule.operator === 'manual_review'
              ? 'manual_review'
              : bin.rule.operator === 'fallback'
                ? 'fallback'
                : bin.rule.field
          }
          onChange={(event) => setField(event.target.value)}
          disabled={disabled}
        >
          {game?.sort_fields.map((field) => (
            <option key={field.key} value={field.key}>
              {field.label}
            </option>
          ))}
          <option value="manual_review">Manual review / low confidence</option>
          <option value="fallback">Fallback / unmatched</option>
        </select>
      </div>

      {bin.rule.operator === 'range' && (
        <div className="editor-grid">
          <div className="field-group">
            <label htmlFor="rule-min">From (inclusive)</label>
            <input
              id="rule-min"
              type={selectedField?.data_type === 'number' ? 'number' : 'text'}
              value={bin.rule.min_value ?? ''}
              onChange={(event) =>
                updateRule({
                  min_value:
                    selectedField?.data_type === 'number'
                      ? event.target.value === ''
                        ? null
                        : Number(event.target.value)
                      : event.target.value || null,
                })
              }
              disabled={disabled}
            />
          </div>
          <div className="field-group">
            <label htmlFor="rule-max">To (exclusive)</label>
            <input
              id="rule-max"
              type={selectedField?.data_type === 'number' ? 'number' : 'text'}
              value={bin.rule.max_value ?? ''}
              placeholder="No maximum"
              onChange={(event) =>
                updateRule({
                  max_value:
                    selectedField?.data_type === 'number'
                      ? event.target.value === ''
                        ? null
                        : Number(event.target.value)
                      : event.target.value || null,
                })
              }
              disabled={disabled}
            />
          </div>
        </div>
      )}

      {bin.rule.operator === 'in' && selectedField && (
        <div className="field-group">
          <span className="field-label">Accepted values</span>
          <div className="option-chip-grid">
            {selectedField.values.map((value) => {
              const active = bin.rule.values.includes(value)
              return (
                <button
                  type="button"
                  className={active ? 'active' : ''}
                  key={value}
                  disabled={disabled}
                  onClick={() =>
                    updateRule({
                      values: active
                        ? bin.rule.values.filter((item) => item !== value)
                        : [...bin.rule.values, value],
                    })
                  }
                >
                  {active && <Check size={12} />}
                  {value}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {['manual_review', 'fallback'].includes(bin.rule.operator) && (
        <div className="editor-explainer">
          {bin.rule.operator === 'manual_review' ? <CircleHelp size={17} /> : <LockKeyhole size={17} />}
          <p>
            {bin.rule.operator === 'manual_review'
              ? 'Receives unknown cards and recognition results below the 85% confidence threshold.'
              : 'Receives cards that match no higher-priority rule. Keep at least one review or fallback cell active.'}
          </p>
        </div>
      )}
    </aside>
  )
}

