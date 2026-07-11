from __future__ import annotations

from fastapi import FastAPI, HTTPException, WebSocket, status
from fastapi.middleware.cors import CORSMiddleware

from .domain import CreateJobRequest, JobCommand, JobSnapshot, SortProfile
from .machine import MachineStatus, MachineUnavailableError, machine_controller
from .profiles import get_game_profile, get_game_profiles, get_sort_profiles
from .rule_engine import route_card


app = FastAPI(
    title="CardFlow Machine API",
    version="0.1.0",
    description="Hardware control API for the trading-card sorting machine.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict:
    machine = await machine_controller.status()
    return {
        "status": "ok",
        "mode": machine.mode,
        "machine_connected": machine.connected,
        "safety_state": machine.safety_state,
    }


@app.get("/api/machine/status", response_model=MachineStatus)
async def machine_status():
    return await machine_controller.status()


@app.get("/api/game-profiles")
async def game_profiles():
    return get_game_profiles()


@app.get("/api/game-profiles/{game_id}")
async def game_profile(game_id: str):
    profile = get_game_profile(game_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Unknown card game")
    return profile


@app.get("/api/game-profiles/{game_id}/sort-profiles", response_model=list[SortProfile])
async def sort_profiles(game_id: str):
    if not get_game_profile(game_id):
        raise HTTPException(status_code=404, detail="Unknown card game")
    return get_sort_profiles(game_id)


@app.post("/api/sort/preview")
async def preview_sort(profile: SortProfile, card: dict):
    from .domain import Card

    parsed_card = Card.model_validate(card)
    return route_card(parsed_card, profile)


@app.post("/api/jobs", response_model=JobSnapshot, status_code=status.HTTP_201_CREATED)
async def create_job(request: CreateJobRequest):
    if not get_game_profile(request.game_id):
        raise HTTPException(status_code=400, detail="Unknown card game")
    try:
        return await machine_controller.start_sorting(request)
    except MachineUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/jobs/{job_id}", response_model=JobSnapshot)
async def get_job(job_id: str):
    try:
        return await machine_controller.get_job(job_id)
    except MachineUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/api/jobs/{job_id}/commands", response_model=JobSnapshot)
async def command_job(job_id: str, command: JobCommand):
    try:
        return await machine_controller.command(job_id, command)
    except MachineUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.websocket("/ws/jobs/{job_id}")
async def job_events(websocket: WebSocket, job_id: str):
    machine = await machine_controller.status()
    if not machine.connected:
        await websocket.close(code=1013, reason="Physical controller is not configured")
        return
    await websocket.close(code=1011, reason="Controller event stream is not implemented")
