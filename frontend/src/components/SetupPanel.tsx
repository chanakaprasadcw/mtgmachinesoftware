import { ChevronDown, Database, Gamepad2, SlidersHorizontal } from 'lucide-react'
import type { GameProfile, SortProfile } from '../types'

interface SetupPanelProps {
  games: GameProfile[]
  selectedGameId: string
  onGameChange: (id: string) => void
  profiles: SortProfile[]
  selectedProfileId: string
  onProfileChange: (id: string) => void
  disabled: boolean
}

function recognitionLabel(game: GameProfile) {
  if (game.recognition_status === 'integration_ready') return 'MTG integration ready'
  if (game.recognition_status === 'catalog_ready') return 'Catalog profile ready'
  return 'Planned profile'
}

export function SetupPanel({
  games,
  selectedGameId,
  onGameChange,
  profiles,
  selectedProfileId,
  onProfileChange,
  disabled,
}: SetupPanelProps) {
  const game = games.find((item) => item.id === selectedGameId)
  const profile = profiles.find((item) => item.id === selectedProfileId)

  return (
    <section className="panel setup-panel" aria-labelledby="job-setup-title">
      <div className="panel-heading">
        <div>
          <span className="section-index">01</span>
          <h2 id="job-setup-title">Job setup</h2>
        </div>
        <SlidersHorizontal size={18} />
      </div>

      <div className="field-group">
        <label htmlFor="game-select">
          <Gamepad2 size={15} /> Card game
        </label>
        <div className="select-shell">
          <select
            id="game-select"
            value={selectedGameId}
            onChange={(event) => onGameChange(event.target.value)}
            disabled={disabled}
          >
            {games.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
        {game && (
          <div className="field-meta">
            <span className="status-dot" style={{ background: game.accent }} />
            <span>{recognitionLabel(game)}</span>
            <span className="meta-separator">·</span>
            <span>{game.catalog_source}</span>
          </div>
        )}
      </div>

      <div className="field-group">
        <label htmlFor="profile-select">
          <Database size={15} /> Sorting profile
        </label>
        <div className="select-shell">
          <select
            id="profile-select"
            value={selectedProfileId}
            onChange={(event) => onProfileChange(event.target.value)}
            disabled={disabled}
          >
            {profiles.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
        <p className="field-description">{profile?.description}</p>
      </div>

      {game && (
        <div className="capability-strip">
          <span>Available criteria</span>
          <div className="capability-list">
            {game.sort_fields.slice(0, 6).map((field) => (
              <span key={field.key}>{field.label}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
