from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_health() -> None:
    assert client.get("/health").json() == {"status": "ready", "framework": "fastapi"}


def test_lists_eleven_ood_scenarios() -> None:
    body = client.get("/api/v1/ood/scenarios").json()
    assert body["meta"]["count"] == 11


def test_ood_command_is_accepted_and_traced() -> None:
    response = client.post(
        "/api/v1/ood/scenarios/parking-lot/commands",
        json={"command": "enter", "payload": {"vehicle_id": "car-42"}, "idempotency_key": "entry-000042"},
    )
    assert response.status_code == 202
    assert response.json()["data"]["status"] == "accepted"
    assert len(response.json()["trace"]) == 4


def test_errors_use_the_shared_contract() -> None:
    missing = client.get("/api/v1/ood/scenarios/nope")
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "NOT_FOUND"

    bad_command = client.post(
        "/api/v1/ood/scenarios/parking-lot/commands",
        json={"command": "teleport", "payload": {}, "idempotency_key": "entry-000043"},
    )
    assert bad_command.status_code == 422
    assert bad_command.json()["error"]["code"] == "UNPROCESSABLE_ENTITY"

    invalid = client.post("/api/v1/ai/inference", json={"prompt": ""})
    assert invalid.status_code == 422
    assert invalid.json()["error"]["code"] == "VALIDATION_FAILED"
    assert invalid.json()["error"]["details"][0]["field"].endswith("prompt")

    no_job = client.delete("/api/v1/ai/jobs/job_missing")
    assert no_job.status_code == 404
    assert no_job.json()["error"]["code"] == "NOT_FOUND"


def test_image_upload_rejects_non_images() -> None:
    response = client.post("/api/v1/public-lab/images", files={"image": ("a.txt", b"hello", "text/plain")})
    assert response.status_code == 415
    assert response.json()["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE"


def test_cors_preflight_allows_the_site_origin() -> None:
    response = client.options(
        "/api/v1/ai/inference",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "POST"},
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
