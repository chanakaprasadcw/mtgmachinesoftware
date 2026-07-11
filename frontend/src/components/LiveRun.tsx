import {
  CheckCircle2,
  CircleAlert,
  CirclePause,
  CirclePlay,
  Gauge,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  Square,
} from 'lucide-react'
import type { JobCommand, JobSnapshot } from '../types'

interface LiveRunProps {
  job: JobSnapshot
  commandPending: boolean
  onCommand: (command: JobCommand) => void
}

const statusLabels: Record<string, string> = {
  ready: 'Ready',
  running: 'Running',
  paused: 'Paused',
  completed: 'Completed',
  stopped: 'Stopped',
  emergency_stopped: 'Emergency stopped',
  error: 'Error',
}

export function LiveRun({ job, commandPending, onCommand }: LiveRunProps) {
  const isTerminal = ['completed', 'stopped', 'error'].includes(job.status)
  const canResume = job.status === 'paused' && !job.active_incident

  return (
    <section className="live-run" aria-labelledby="live-run-title">
      {job.active_incident && (
        <div className={`incident-banner ${job.status === 'emergency_stopped' ? 'critical' : ''}`}>
          <ShieldAlert size={21} />
          <div>
            <strong>{job.active_incident}</strong>
            <span>Clear the incident before motion can resume.</span>
          </div>
          <button type="button" onClick={() => onCommand('clear_incident')} disabled={commandPending}>
            <RotateCcw size={15} /> Clear incident
          </button>
        </div>
      )}

      <div className="run-hero panel">
        <div className="run-title-block">
          <span className="section-index">LIVE JOB</span>
          <h2 id="live-run-title">{job.profile_name}</h2>
          <div className={`job-status status-${job.status}`}>
            <span /> {statusLabels[job.status]}
          </div>
        </div>

        <div className="progress-module">
          <div className="progress-copy">
            <span>Processing until every active loading cell reports empty</span>
            <strong>{job.processed_cards} scanned</strong>
          </div>
          <div className={`progress-track ${job.status === 'running' ? 'indeterminate' : ''}`}>
            <span style={{ width: job.status === 'completed' ? '100%' : undefined }} />
          </div>
        </div>

        <div className="run-actions">
          {job.status === 'running' && (
            <button className="button secondary" type="button" onClick={() => onCommand('pause')} disabled={commandPending}>
              <CirclePause size={17} /> Pause
            </button>
          )}
          {canResume && (
            <button className="button primary" type="button" onClick={() => onCommand('resume')} disabled={commandPending}>
              <CirclePlay size={17} /> Resume
            </button>
          )}
          {!isTerminal && (
            <button className="button ghost" type="button" onClick={() => onCommand('stop')} disabled={commandPending}>
              <Square size={15} /> Stop
            </button>
          )}
        </div>
      </div>

      <div className="metrics-grid">
        <article className="metric-card">
          <div className="metric-icon cyan"><ScanLine size={18} /></div>
          <span>Processed</span>
          <strong>{job.processed_cards}</strong>
          <small>since the job started</small>
        </article>
        <article className="metric-card">
          <div className="metric-icon green"><CheckCircle2 size={18} /></div>
          <span>Sorted</span>
          <strong>{job.sorted_cards}</strong>
          <small>sensor-confirmed placement</small>
        </article>
        <article className="metric-card">
          <div className="metric-icon amber"><CircleAlert size={18} /></div>
          <span>Review</span>
          <strong>{job.review_cards}</strong>
          <small>low confidence / unknown</small>
        </article>
        <article className="metric-card">
          <div className="metric-icon violet"><Gauge size={18} /></div>
          <span>Throughput</span>
          <strong>{Math.round(job.cards_per_minute)}</strong>
          <small>cards per minute</small>
        </article>
      </div>

      <div className="live-details-grid">
        <section className="panel movement-panel">
          <div className="panel-heading compact">
            <h3>Recent card movements</h3>
            <span className="section-count">LATEST 12</span>
          </div>
          {job.recent_movements.length === 0 ? (
            <div className="empty-state"><ScanLine size={24} /><span>Waiting for the first scan…</span></div>
          ) : (
            <div className="movement-list">
              {job.recent_movements.map((movement) => (
                <article key={movement.sequence}>
                  <div className="card-sequence">#{String(movement.sequence).padStart(3, '0')}</div>
                  <div className="movement-main">
                    <strong>{movement.card.name}</strong>
                    <span>{movement.card.set_code} · {movement.card.rarity} · ${movement.card.price.toFixed(2)}</span>
                  </div>
                  <div className="movement-route">
                    <span>IN {String(movement.input_cell).padStart(2, '0')}</span>
                    <i>→</i>
                    <strong>{movement.output_bin ? `OUT ${String(movement.output_bin).padStart(2, '0')}` : 'HOLD'}</strong>
                  </div>
                  <span className={`movement-status status-${movement.status}`}>{movement.status.replace('_', ' ')}</span>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel event-panel">
          <div className="panel-heading compact">
            <h3>Machine events</h3>
            <span className="section-count">AUDIT LOG</span>
          </div>
          <div className="event-list">
            {job.events.map((event) => (
              <article key={event.id} className={`event-${event.level}`}>
                <span className="event-marker" />
                <div>
                  <strong>{event.message}</strong>
                  <span>{new Date(event.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · {event.code}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </section>
  )
}
