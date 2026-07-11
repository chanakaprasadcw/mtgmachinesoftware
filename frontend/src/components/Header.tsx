import { Boxes, Radio, ShieldCheck, Wifi, WifiOff } from 'lucide-react'
import type { GameProfile, JobSnapshot, MachineStatus } from '../types'

interface HeaderProps {
  game?: GameProfile
  job: JobSnapshot | null
  machine: MachineStatus | null
  streamConnected: boolean
}

export function Header({ game, job, machine, streamConnected }: HeaderProps) {
  const running = job && !['completed', 'stopped', 'error'].includes(job.status)

  return (
    <>
      <div className="festival-stripe" aria-hidden="true" />
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <Boxes size={21} strokeWidth={2.2} />
          </div>
          <div>
            <div className="brand-name">CARDFLOW</div>
            <div className="brand-subtitle">Sort · Scan · Store</div>
          </div>
        </div>

        <div className="topbar-context">
          <span className="eyebrow">NOW SORTING</span>
          <strong>{game?.short_name ?? 'Loading…'}</strong>
        </div>

        <div className="topbar-status">
          <div className={`status-pill ${machine?.safety_state === 'safe' ? 'safety' : 'stream-off'}`}>
            <ShieldCheck size={15} />
            <span>{machine?.safety_state === 'safe' ? 'Safety ready' : 'Safety unknown'}</span>
          </div>
          <div className={`status-pill ${machine?.connected ? 'stream-on' : 'stream-off'}`}>
            <Radio size={14} />
            <span>{machine?.connected ? 'Machine connected' : 'Controller disconnected'}</span>
          </div>
          {running && (
            <div className={`status-pill ${streamConnected ? 'stream-on' : 'stream-off'}`}>
              {streamConnected ? <Wifi size={14} /> : <WifiOff size={14} />}
              <span>{streamConnected ? 'Live stream' : 'Reconnecting'}</span>
            </div>
          )}
        </div>
      </header>
      <div className="pennant-rail" aria-hidden="true">
        {Array.from({ length: 24 }, (_, index) => <span key={index} />)}
      </div>
    </>
  )
}
