import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Cable, CirclePlus, Cpu, LoaderCircle, RotateCcw, WandSparkles } from 'lucide-react'
import { api, subscribeToJob } from './api'
import { BinEditor } from './components/BinEditor'
import { Header } from './components/Header'
import { InputCells } from './components/InputCells'
import { LiveRun } from './components/LiveRun'
import { OutputGrid } from './components/OutputGrid'
import { SetupPanel } from './components/SetupPanel'
import type {
  GameProfile,
  InputCellConfig,
  JobCommand,
  JobSnapshot,
  MachineStatus,
  OutputBinConfig,
  SortProfile,
} from './types'

const DEFAULT_INPUTS: InputCellConfig[] = Array.from({ length: 5 }, (_, index) => ({
  id: index + 1,
  enabled: index < 3,
}))

function App() {
  const [games, setGames] = useState<GameProfile[]>([])
  const [selectedGameId, setSelectedGameId] = useState('mtg')
  const [profiles, setProfiles] = useState<SortProfile[]>([])
  const [selectedProfileId, setSelectedProfileId] = useState('')
  const [activeProfile, setActiveProfile] = useState<SortProfile | null>(null)
  const [inputs, setInputs] = useState<InputCellConfig[]>(DEFAULT_INPUTS)
  const [selectedBinId, setSelectedBinId] = useState(1)
  const [machine, setMachine] = useState<MachineStatus | null>(null)
  const [job, setJob] = useState<JobSnapshot | null>(null)
  const [view, setView] = useState<'configure' | 'run'>('configure')
  const [streamConnected, setStreamConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [commandPending, setCommandPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const game = games.find((item) => item.id === selectedGameId)
  const selectedBin = activeProfile?.bins.find((item) => item.id === selectedBinId)
  const isJobTerminal = job && ['completed', 'stopped', 'error'].includes(job.status)
  const configurationLocked = Boolean(job && !isJobTerminal)

  useEffect(() => {
    api.games()
      .then((result) => setGames(result))
      .catch((reason: Error) => setError(reason.message))
  }, [])

  useEffect(() => {
    let active = true
    const refresh = () => {
      api.machineStatus()
        .then((status) => active && setMachine(status))
        .catch((reason: Error) => active && setError(reason.message))
    }
    refresh()
    const interval = window.setInterval(refresh, 3000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    setError(null)
    api.sortProfiles(selectedGameId)
      .then((result) => {
        setProfiles(result)
        const first = result[0]
        setSelectedProfileId(first?.id ?? '')
        setActiveProfile(first ? structuredClone(first) : null)
        setSelectedBinId(1)
      })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false))
  }, [selectedGameId])

  useEffect(() => {
    if (!job?.id) return
    return subscribeToJob(job.id, setJob, setStreamConnected)
  }, [job?.id])

  useEffect(() => {
    if (game) document.documentElement.style.setProperty('--game-accent', game.accent)
  }, [game])

  const activeInputs = useMemo(
    () => inputs.filter((item) => item.enabled),
    [inputs],
  )
  const activeOutputs = activeProfile?.bins.filter((item) => item.enabled).length ?? 0

  function changeProfile(id: string) {
    setSelectedProfileId(id)
    const profile = profiles.find((item) => item.id === id)
    if (profile) {
      setActiveProfile(structuredClone(profile))
      const firstEnabled = profile.bins.find((item) => item.enabled)
      setSelectedBinId(firstEnabled?.id ?? 1)
    }
  }

  function updateBin(updated: OutputBinConfig) {
    if (!activeProfile) return
    setActiveProfile({
      ...activeProfile,
      id: `${activeProfile.id}-custom`,
      name: activeProfile.name.endsWith(' · Custom') ? activeProfile.name : `${activeProfile.name} · Custom`,
      bins: activeProfile.bins.map((item) => (item.id === updated.id ? updated : item)),
    })
  }

  async function startJob() {
    if (!activeProfile || activeInputs.length === 0) return
    if (!machine?.connected) {
      setError('Connect and configure the physical machine controller before starting a sorting job.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const snapshot = await api.createJob({
        game_id: selectedGameId,
        profile: activeProfile,
        inputs,
      })
      setJob(snapshot)
      setView('run')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to start the machine')
    } finally {
      setLoading(false)
    }
  }

  async function sendCommand(command: JobCommand) {
    if (!job) return
    setCommandPending(true)
    setError(null)
    try {
      setJob(await api.command(job.id, command))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Machine command failed')
    } finally {
      setCommandPending(false)
    }
  }

  function resetForNextJob() {
    setJob(null)
    setStreamConnected(false)
    setView('configure')
    setInputs(DEFAULT_INPUTS)
    changeProfile(selectedProfileId)
  }

  return (
    <div className="app-shell">
      <Header game={game} job={job} machine={machine} streamConnected={streamConnected} />

      <main className="page-shell">
        <div className="page-title-row">
          <div>
            <div className="breadcrumb"><span>Machine floor</span><i>/</i><strong>Sorting studio</strong></div>
            <h1>
              {view === 'configure' ? <>Build your <em>sort.</em></> : <>Watch the <em>run.</em></>}
            </h1>
            <p>
              {view === 'configure'
                ? 'Pick a game, map every card rule, and prepare the physical machine for the next stack.'
                : 'Every scan, decision, destination, and safety event—live from the machine.'}
            </p>
          </div>
          <div className="mode-badge">
            <Cable size={16} />
            <div>
              <strong>MACHINE LINK</strong>
              <span>{machine?.connected ? machine.controller_name ?? 'Controller connected' : 'Controller setup required'}</span>
            </div>
          </div>
        </div>

        <nav className="view-tabs" aria-label="Workflow step">
          <button className={view === 'configure' ? 'active' : ''} onClick={() => setView('configure')} disabled={configurationLocked}>
            <span>1</span> Configure
          </button>
          <i><ArrowRight size={14} /></i>
          <button className={view === 'run' ? 'active' : ''} onClick={() => job && setView('run')} disabled={!job}>
            <span>2</span> Run & monitor
          </button>
        </nav>

        {error && (
          <div className="app-error" role="alert">
            <span>{error}</span>
            <button onClick={() => setError(null)} aria-label="Dismiss error">×</button>
          </div>
        )}

        {view === 'configure' && (
          <>
            {loading && !activeProfile ? (
              <div className="page-loader"><LoaderCircle className="spin" /><span>Loading machine profiles…</span></div>
            ) : (
              <div className="configuration-layout">
                <div className="configuration-sidebar">
                  <SetupPanel
                    games={games}
                    selectedGameId={selectedGameId}
                    onGameChange={setSelectedGameId}
                    profiles={profiles}
                    selectedProfileId={selectedProfileId}
                    onProfileChange={changeProfile}
                    disabled={configurationLocked}
                  />
                  <InputCells inputs={inputs} onChange={setInputs} disabled={configurationLocked} />
                </div>

                {activeProfile && (
                  <OutputGrid
                    bins={activeProfile.bins}
                    selectedBinId={selectedBinId}
                    onSelect={setSelectedBinId}
                  />
                )}

                {selectedBin && (
                  <BinEditor bin={selectedBin} game={game} onChange={updateBin} disabled={configurationLocked} />
                )}
              </div>
            )}

            <div className="launch-bar panel">
              <div className="launch-summary">
                <div className="launch-icon"><Cpu size={20} /></div>
                <div>
                  <strong>{machine?.connected ? 'Ready for machine sort' : 'Machine connection required'}</strong>
                  <span>{activeInputs.length} loading cells active · {activeOutputs} output cells programmed</span>
                </div>
              </div>
              <button
                type="button"
                className="button primary launch-button"
                onClick={startJob}
                disabled={loading || !machine?.connected || !activeProfile || activeInputs.length === 0 || activeOutputs === 0 || configurationLocked}
              >
                {loading ? <LoaderCircle className="spin" size={17} /> : <WandSparkles size={17} />}
                {machine?.connected ? 'Start sorting' : 'Controller required'}
              </button>
            </div>
          </>
        )}

        {view === 'run' && job && activeProfile && (
          <>
            <LiveRun job={job} commandPending={commandPending} onCommand={sendCommand} />

            <div className="monitor-layout">
              <InputCells inputs={inputs} liveInputs={job.inputs} onChange={setInputs} disabled />
              <OutputGrid bins={activeProfile.bins} liveBins={job.outputs} selectedBinId={selectedBinId} onSelect={setSelectedBinId} />
            </div>

            {isJobTerminal && (
              <div className="next-job-bar panel">
                <div>
                  <CirclePlus size={21} />
                  <span><strong>Run finished</strong> Configure a fresh batch or adjust the slot rules.</span>
                </div>
                <button type="button" className="button primary" onClick={resetForNextJob}>
                  <RotateCcw size={16} /> Configure next job
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default App
