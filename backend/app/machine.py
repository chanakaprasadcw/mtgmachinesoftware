from __future__ import annotations

from typing import Literal, Protocol

from pydantic import BaseModel

from .domain import CreateJobRequest, JobCommand, JobSnapshot


class MachineStatus(BaseModel):
    mode: Literal["hardware"] = "hardware"
    connected: bool
    controller_name: str | None = None
    connection: str | None = None
    safety_state: Literal["safe", "unsafe", "unknown"] = "unknown"
    message: str


class MachineUnavailableError(RuntimeError):
    pass


class MachineController(Protocol):
    async def status(self) -> MachineStatus: ...

    async def start_sorting(self, request: CreateJobRequest) -> JobSnapshot: ...

    async def get_job(self, job_id: str) -> JobSnapshot: ...

    async def command(self, job_id: str, command: JobCommand) -> JobSnapshot: ...


class UnconfiguredMachineController:
    """Safe default until the real controller protocol is supplied."""

    async def status(self) -> MachineStatus:
        return MachineStatus(
            connected=False,
            safety_state="unknown",
            message="Physical controller is not configured",
        )

    async def start_sorting(self, request: CreateJobRequest) -> JobSnapshot:
        raise MachineUnavailableError(
            "Physical controller is not configured; provide its protocol and connection details"
        )

    async def get_job(self, job_id: str) -> JobSnapshot:
        raise MachineUnavailableError("Physical controller is not configured")

    async def command(self, job_id: str, command: JobCommand) -> JobSnapshot:
        raise MachineUnavailableError("Physical controller is not configured")


machine_controller: MachineController = UnconfiguredMachineController()

