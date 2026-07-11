import type {
  GameProfile,
  InputCellConfig,
  JobCommand,
  JobSnapshot,
  MachineStatus,
  SortProfile,
} from './types'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new Error(payload.detail ?? `Request failed (${response.status})`)
  }
  return response.json() as Promise<T>
}

export const api = {
  games: () => request<GameProfile[]>('/api/game-profiles'),
  machineStatus: () => request<MachineStatus>('/api/machine/status'),
  sortProfiles: (gameId: string) =>
    request<SortProfile[]>(`/api/game-profiles/${gameId}/sort-profiles`),
  createJob: (payload: {
    game_id: string
    profile: SortProfile
    inputs: InputCellConfig[]
  }) =>
    request<JobSnapshot>('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  command: (jobId: string, action: JobCommand) =>
    request<JobSnapshot>(`/api/jobs/${jobId}/commands`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
}

export function subscribeToJob(
  jobId: string,
  onSnapshot: (snapshot: JobSnapshot) => void,
  onConnection: (connected: boolean) => void,
): () => void {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const socket = new WebSocket(`${protocol}//${window.location.host}/ws/jobs/${jobId}`)
  socket.onopen = () => onConnection(true)
  socket.onclose = () => onConnection(false)
  socket.onerror = () => onConnection(false)
  socket.onmessage = (event) => onSnapshot(JSON.parse(event.data) as JobSnapshot)
  return () => socket.close()
}
