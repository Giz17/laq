"""Unit tests for annexure follow-up API endpoint."""

from fastapi.testclient import TestClient

from app.main import app
from app.services.annexure_client import AnnexureClient, AnnexureClientError, AnnexureClientResult

client = TestClient(app)


def test_annexure_followup_success(monkeypatch):
    """Should return normalized annexure follow-up response on success."""

    async def _mock_chat_followup(self, laq_number, question, request_id=None):
        return AnnexureClientResult(
            laq_number=laq_number,
            answer="Department-wise breakup is available in Annexure 2.",
            has_annexure_data=True,
            annexure_data=[{"department": "Education", "amount": 100}],
            query_used={"laq_number": laq_number, "question": question},
            retry_count=0,
        )

    monkeypatch.setattr(AnnexureClient, "chat_followup", _mock_chat_followup)

    response = client.post(
        "/api/laq/annexure-followup",
        json={
            "laqNumber": "LAQ 012",
            "followUpQuestion": "Show department-wise breakup",
            "parentAnswerText": "Base LAQ answer",
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["sourceType"] == "annexure_followup"
    assert body["laqNumber"] == "LAQ 012"
    assert body["hasAnnexureData"] is True
    assert body["annexureData"][0]["department"] == "Education"


def test_annexure_followup_validation_error():
    """Should enforce follow-up question minimum length validation."""

    response = client.post(
        "/api/laq/annexure-followup",
        json={
            "laqNumber": "LAQ 012",
            "followUpQuestion": "ok",
        },
    )

    assert response.status_code == 422


def test_annexure_followup_upstream_4xx_mapping(monkeypatch):
    """Should map upstream 4xx to API 400 with stable internal error code."""

    async def _mock_chat_followup(self, laq_number, question, request_id=None):
        raise AnnexureClientError(
            status_code=400,
            message="Invalid annexure follow-up query",
            error_code="ANNEXURE_INVALID_QUERY",
            retry_count=0,
        )

    monkeypatch.setattr(AnnexureClient, "chat_followup", _mock_chat_followup)

    response = client.post(
        "/api/laq/annexure-followup",
        json={
            "laqNumber": "LAQ 012",
            "followUpQuestion": "bad query",
        },
    )

    assert response.status_code == 400
    body = response.json()
    assert body["detail"]["message"] == "Invalid annexure follow-up query"
    assert body["detail"]["errorCode"] == "ANNEXURE_INVALID_QUERY"


def test_annexure_followup_timeout_or_5xx_mapping_with_retries(monkeypatch):
    """Should map timeout/upstream 5xx to 503 and return retry count."""

    async def _mock_chat_followup(self, laq_number, question, request_id=None):
        raise AnnexureClientError(
            status_code=503,
            message="Annexure service temporarily unavailable",
            error_code="ANNEXURE_SERVICE_UNAVAILABLE",
            retry_count=2,
        )

    monkeypatch.setattr(AnnexureClient, "chat_followup", _mock_chat_followup)

    response = client.post(
        "/api/laq/annexure-followup",
        json={
            "laqNumber": "LAQ 012",
            "followUpQuestion": "Show breakup by district",
        },
    )

    assert response.status_code == 503
    body = response.json()
    assert body["detail"]["message"] == "Annexure service temporarily unavailable"
    assert body["detail"]["errorCode"] == "ANNEXURE_SERVICE_UNAVAILABLE"
    assert body["detail"]["retryCount"] == 2
