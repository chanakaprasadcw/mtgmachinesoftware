from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_health_reports_hardware_mode_without_claiming_a_connection():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "mode": "hardware",
        "machine_connected": False,
        "safety_state": "unknown",
    }


def test_game_profiles_change_available_fields():
    response = client.get("/api/game-profiles")
    assert response.status_code == 200
    games = {item["id"]: item for item in response.json()}
    assert {"mtg", "pokemon", "yugioh"} == set(games)
    assert "color" in {field["key"] for field in games["mtg"]["sort_fields"]}
    assert "energy_type" in {field["key"] for field in games["pokemon"]["sort_fields"]}
    assert "attribute" in {field["key"] for field in games["yugioh"]["sort_fields"]}


def test_each_profile_has_exactly_twenty_outputs_and_safe_exception_behavior():
    for game_id in ("mtg", "pokemon", "yugioh"):
        response = client.get(f"/api/game-profiles/{game_id}/sort-profiles")
        assert response.status_code == 200
        for profile in response.json():
            assert len(profile["bins"]) == 20
            if profile["name"] == "Alphabetical":
                assert all(item["enabled"] for item in profile["bins"])
                assert not any(
                    item["rule"]["operator"] == "manual_review"
                    for item in profile["bins"]
                )
            else:
                assert any(
                    item["enabled"] and item["rule"]["operator"] == "manual_review"
                    for item in profile["bins"]
                )


def test_alphabetical_profiles_cover_a_to_z_once_across_all_twenty_outputs():
    expected = {
        "mtg": ["A", "B", "C", "D", "E", "F", "G", "H", "I–J", "K", "L", "M", "N–O", "P–Q", "R", "S", "T", "U–V", "W–X", "Y–Z"],
        "pokemon": ["A", "B", "C", "D", "E", "F", "G", "H–I", "J–K", "L", "M", "N–O", "P", "Q–R", "S", "T", "U", "V", "W–X", "Y–Z"],
        "yugioh": ["A", "B", "C", "D", "E", "F", "G", "H–I", "J–K", "L", "M", "N–O", "P", "Q", "R", "S", "T", "U–V", "W–X", "Y–Z"],
    }
    for game_id, labels in expected.items():
        profiles = client.get(f"/api/game-profiles/{game_id}/sort-profiles").json()
        alphabetical = next(item for item in profiles if item["name"] == "Alphabetical")
        assert [item["label"] for item in alphabetical["bins"]] == labels


def test_machine_status_is_explicitly_unconfigured():
    response = client.get("/api/machine/status")
    assert response.status_code == 200
    assert response.json() == {
        "mode": "hardware",
        "connected": False,
        "controller_name": None,
        "connection": None,
        "safety_state": "unknown",
        "message": "Physical controller is not configured",
    }


def test_sorting_cannot_start_until_real_controller_is_configured():
    profile = client.get("/api/game-profiles/mtg/sort-profiles").json()[0]
    inputs = [
        {"id": index, "enabled": index == 1}
        for index in range(1, 6)
    ]
    created = client.post(
        "/api/jobs",
        json={
            "game_id": "mtg",
            "profile": profile,
            "inputs": inputs,
        },
    )
    assert created.status_code == 503
    assert "Physical controller is not configured" in created.json()["detail"]
