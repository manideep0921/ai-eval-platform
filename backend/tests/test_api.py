import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from unittest.mock import AsyncMock, patch
import json

from app.main import app
from app.core.database import init_db


@pytest_asyncio.fixture
async def client():
    await init_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c


@pytest.mark.asyncio
async def test_root(client):
    response = await client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "AI Evaluation Platform"


@pytest.mark.asyncio
async def test_health(client):
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


@pytest.mark.asyncio
async def test_list_evaluations_empty(client):
    response = await client.get("/api/evaluations/")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


@pytest.mark.asyncio
async def test_get_evaluation_not_found(client):
    response = await client.get("/api/evaluations/99999")
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_evaluation_stats_empty(client):
    response = await client.get("/api/evaluations/stats")
    assert response.status_code == 200
    data = response.json()
    assert "total_runs" in data


@pytest.mark.asyncio
async def test_list_adversarial_empty(client):
    response = await client.get("/api/adversarial/")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


@pytest.mark.asyncio
async def test_list_snapshots_empty(client):
    response = await client.get("/api/regression/snapshots")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


@pytest.mark.asyncio
async def test_list_self_improve_empty(client):
    response = await client.get("/api/regression/self-improve")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


@pytest.mark.asyncio
async def test_hallucination_detect_missing_fields(client):
    response = await client.post("/api/hallucination/detect", json={"prompt": "", "response_text": ""})
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_snapshot_no_runs(client):
    response = await client.post("/api/regression/snapshots", json={
        "snapshot_name": "test",
        "model": "claude-sonnet-4-20250514",
    })
    assert response.status_code == 400
