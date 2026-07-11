export type RecognitionStatus = 'planned' | 'catalog_ready' | 'integration_ready'
export type JobStatus =
  | 'ready'
  | 'running'
  | 'paused'
  | 'completed'
  | 'stopped'
  | 'emergency_stopped'
  | 'error'

export type CellState =
  | 'ready'
  | 'feeding'
  | 'paused'
  | 'jammed'
  | 'empty'
  | 'full'
  | 'disabled'
  | 'error'

export type CardStatus = 'sorted' | 'manual_review' | 'unmatched' | 'output_full'
export type RuleOperator = 'range' | 'in' | 'equals' | 'fallback' | 'manual_review'

export interface SortField {
  key: string
  label: string
  data_type: 'text' | 'number' | 'enum'
  values: string[]
}

export interface GameProfile {
  id: string
  name: string
  short_name: string
  accent: string
  catalog_source: string
  recognition_status: RecognitionStatus
  sort_fields: SortField[]
}

export interface SortRule {
  field: string
  operator: RuleOperator
  min_value: string | number | null
  max_value: string | number | null
  values: string[]
}

export interface OutputBinConfig {
  id: number
  label: string
  enabled: boolean
  capacity: number
  priority: number
  rule: SortRule
}

export interface SortProfile {
  id: string
  game_id: string
  name: string
  description: string
  bins: OutputBinConfig[]
}

export interface InputCellConfig {
  id: number
  enabled: boolean
}

export interface MachineStatus {
  mode: 'hardware'
  connected: boolean
  controller_name: string | null
  connection: string | null
  safety_state: 'safe' | 'unsafe' | 'unknown'
  message: string
}

export interface Card {
  id: string
  game_id: string
  name: string
  set_code: string
  collector_number: string
  rarity: string
  price: number
  confidence: number
  attributes: Record<string, string | number>
}

export interface InputCellSnapshot {
  id: number
  enabled: boolean
  state: CellState
}

export interface OutputBinSnapshot {
  id: number
  label: string
  enabled: boolean
  capacity: number
  count: number
  state: CellState
  rule: SortRule
}

export interface CardMovement {
  sequence: number
  card: Card
  input_cell: number
  output_bin: number | null
  status: CardStatus
  reason: string
  processed_at: string
}

export interface MachineEvent {
  id: string
  level: 'info' | 'warning' | 'critical'
  code: string
  message: string
  created_at: string
  metadata: Record<string, unknown>
}

export interface JobSnapshot {
  id: string
  game_id: string
  profile_name: string
  status: JobStatus
  processed_cards: number
  sorted_cards: number
  review_cards: number
  unmatched_cards: number
  cards_per_minute: number
  created_at: string
  started_at: string | null
  completed_at: string | null
  active_incident: string | null
  inputs: InputCellSnapshot[]
  outputs: OutputBinSnapshot[]
  recent_movements: CardMovement[]
  events: MachineEvent[]
}

export type JobCommand =
  | 'pause'
  | 'resume'
  | 'stop'
  | 'clear_incident'
