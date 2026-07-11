from __future__ import annotations

from datetime import datetime, timezone
from enum import StrEnum
from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator


class JobStatus(StrEnum):
    READY = "ready"
    RUNNING = "running"
    PAUSED = "paused"
    COMPLETED = "completed"
    STOPPED = "stopped"
    EMERGENCY_STOPPED = "emergency_stopped"
    ERROR = "error"


class CellState(StrEnum):
    READY = "ready"
    FEEDING = "feeding"
    PAUSED = "paused"
    JAMMED = "jammed"
    EMPTY = "empty"
    FULL = "full"
    DISABLED = "disabled"
    ERROR = "error"


class CardStatus(StrEnum):
    SORTED = "sorted"
    MANUAL_REVIEW = "manual_review"
    UNMATCHED = "unmatched"
    OUTPUT_FULL = "output_full"


class SortField(BaseModel):
    key: str
    label: str
    data_type: Literal["text", "number", "enum"]
    values: list[str] = Field(default_factory=list)


class GameProfile(BaseModel):
    id: str
    name: str
    short_name: str
    accent: str
    catalog_source: str
    recognition_status: Literal["planned", "catalog_ready", "integration_ready"]
    sort_fields: list[SortField]


class Card(BaseModel):
    id: str
    game_id: str
    name: str
    set_code: str
    collector_number: str
    rarity: str
    price: float = Field(ge=0)
    confidence: float = Field(default=1.0, ge=0, le=1)
    attributes: dict[str, str | int | float] = Field(default_factory=dict)


class SortRule(BaseModel):
    field: str
    operator: Literal["range", "in", "equals", "fallback", "manual_review"]
    min_value: str | float | None = None
    max_value: str | float | None = None
    values: list[str] = Field(default_factory=list)


class OutputBinConfig(BaseModel):
    id: int = Field(ge=1, le=20)
    label: str = Field(min_length=1, max_length=80)
    enabled: bool = True
    capacity: int = Field(default=250, ge=1, le=5000)
    priority: int = Field(default=100, ge=1, le=1000)
    rule: SortRule


class SortProfile(BaseModel):
    id: str
    game_id: str
    name: str
    description: str
    bins: list[OutputBinConfig]

    @model_validator(mode="after")
    def validate_bins(self) -> "SortProfile":
        ids = [bin_config.id for bin_config in self.bins]
        if len(ids) != 20 or set(ids) != set(range(1, 21)):
            raise ValueError("A sorting profile must define output bins 1 through 20")
        has_exception_bin = any(
            item.enabled and item.rule.operator in {"fallback", "manual_review"}
            for item in self.bins
        )
        if not has_exception_bin and not all(item.enabled for item in self.bins):
            raise ValueError("At least one enabled fallback or manual-review bin is required")
        return self


class InputCellConfig(BaseModel):
    id: int = Field(ge=1, le=5)
    enabled: bool = True


class CreateJobRequest(BaseModel):
    game_id: str
    profile: SortProfile
    inputs: list[InputCellConfig]

    @model_validator(mode="after")
    def validate_job(self) -> "CreateJobRequest":
        input_ids = [cell.id for cell in self.inputs]
        if len(input_ids) != 5 or set(input_ids) != set(range(1, 6)):
            raise ValueError("A job must define loading cells 1 through 5")
        if not any(cell.enabled for cell in self.inputs):
            raise ValueError("At least one loading cell must be enabled")
        if self.profile.game_id != self.game_id:
            raise ValueError("The sorting profile does not belong to the selected game")
        return self


class InputCellSnapshot(BaseModel):
    id: int
    enabled: bool
    state: CellState


class OutputBinSnapshot(BaseModel):
    id: int
    label: str
    enabled: bool
    capacity: int
    count: int
    state: CellState
    rule: SortRule


class CardMovement(BaseModel):
    sequence: int
    card: Card
    input_cell: int
    output_bin: int | None
    status: CardStatus
    reason: str
    processed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class MachineEvent(BaseModel):
    id: str
    level: Literal["info", "warning", "critical"]
    code: str
    message: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    metadata: dict[str, Any] = Field(default_factory=dict)


class JobSnapshot(BaseModel):
    id: str
    game_id: str
    profile_name: str
    status: JobStatus
    processed_cards: int
    sorted_cards: int
    review_cards: int
    unmatched_cards: int
    cards_per_minute: float
    created_at: datetime
    started_at: datetime | None = None
    completed_at: datetime | None = None
    active_incident: str | None = None
    inputs: list[InputCellSnapshot]
    outputs: list[OutputBinSnapshot]
    recent_movements: list[CardMovement]
    events: list[MachineEvent]


class JobCommand(BaseModel):
    action: Literal[
        "pause",
        "resume",
        "stop",
        "clear_incident",
    ]
