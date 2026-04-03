"""Client for stateless calls to external annexure service."""

import asyncio
import logging
import re
import time
import uuid
from dataclasses import dataclass
from typing import Any, Dict, Optional

import httpx

from app.services.config import Config

logger = logging.getLogger(__name__)

RETRYABLE_STATUSES = {502, 503, 504}
MAX_RETRIES = 2
BASE_BACKOFF_SECONDS = 0.5
GENERIC_NO_LOOKUP_PHRASE = "doesn't require tabular data lookup"
COULD_NOT_EXECUTE_PHRASE = "could not execute this query on any annexure"


class AnnexureClientError(Exception):
    """Structured error returned by annexure service integration."""

    def __init__(
        self,
        status_code: int,
        message: str,
        error_code: str,
        retry_count: int = 0,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.error_code = error_code
        self.retry_count = retry_count


@dataclass
class AnnexureClientResult:
    """Normalized annexure response returned to API layer."""

    laq_number: str
    answer: str
    has_annexure_data: bool
    annexure_data: list[dict[str, Any]]
    query_used: dict[str, Any]
    retry_count: int


class AnnexureClient:
    """Per-request client wrapper for annexure upstream calls."""

    def __init__(self, config: Config) -> None:
        self.config = config

    def _assert_config(self) -> str:
        base_url = (self.config.annexure_api_base_url or "").strip().rstrip("/")
        if not base_url:
            raise AnnexureClientError(
                status_code=503,
                message="Annexure service temporarily unavailable",
                error_code="ANNEXURE_CONFIG_ERROR",
            )
        return base_url

    def _build_headers(self, request_id: str) -> Dict[str, str]:
        headers: Dict[str, str] = {"X-Request-ID": request_id}
        token = self.config.annexure_api_token
        if token:
            headers["Authorization"] = f"Bearer {token}"
        return headers

    @staticmethod
    def _needs_forced_lookup_retry(answer: str, has_annexure_data: bool) -> bool:
        """Detect generic upstream fallback responses that should be retried."""
        if not has_annexure_data:
            return False
        normalized = (answer or "").strip().lower()
        return (
            GENERIC_NO_LOOKUP_PHRASE in normalized
            or COULD_NOT_EXECUTE_PHRASE in normalized
        )

    @staticmethod
    def _sanitize_question(question: str) -> str:
        """Normalize punctuation-heavy follow-up questions for upstream query generation."""
        cleaned = re.sub(r"[()\[\]{}]", " ", question or "")
        cleaned = cleaned.replace("-", " ")
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        return cleaned

    @staticmethod
    def _normalize_laq_number(laq_number: str) -> str:
        """Normalize local LAQ identifiers to upstream format (e.g., 'LAQ 029')."""
        cleaned = (laq_number or "").strip()
        if not cleaned:
            return cleaned

        upper = cleaned.upper()
        if upper.startswith("LAQ"):
            suffix = cleaned[3:].strip(" -_:")
            return f"LAQ {suffix}" if suffix else "LAQ"

        return f"LAQ {cleaned}"

    @staticmethod
    def _map_error(
        status_code: int,
        retry_count: int,
        invalid_message: str,
    ) -> AnnexureClientError:
        if status_code in (400, 422):
            return AnnexureClientError(
                status_code=400,
                message=invalid_message,
                error_code="ANNEXURE_INVALID_QUERY",
                retry_count=retry_count,
            )
        if status_code == 404:
            return AnnexureClientError(
                status_code=404,
                message="No annexure data found for this LAQ",
                error_code="ANNEXURE_NO_DATA",
                retry_count=retry_count,
            )

        return AnnexureClientError(
            status_code=503,
            message="Annexure service temporarily unavailable",
            error_code="ANNEXURE_SERVICE_UNAVAILABLE",
            retry_count=retry_count,
        )

    async def _post_with_retry(
        self,
        *,
        endpoint: str,
        request_id: str,
        laq_number: str,
        json_payload: Optional[dict[str, Any]] = None,
        files: Optional[dict[str, Any]] = None,
        data: Optional[dict[str, Any]] = None,
        invalid_message: str,
    ) -> tuple[httpx.Response, int]:
        base_url = self._assert_config()
        url = f"{base_url}{endpoint}"
        headers = self._build_headers(request_id)
        timeout = httpx.Timeout(self.config.annexure_api_timeout_seconds)

        retry_count = 0
        start_time = time.perf_counter()

        async with httpx.AsyncClient(timeout=timeout) as client:
            for attempt in range(MAX_RETRIES + 1):
                try:
                    response = await client.post(
                        url,
                        json=json_payload,
                        files=files,
                        data=data,
                        headers=headers,
                    )

                    if (
                        response.status_code in RETRYABLE_STATUSES
                        and attempt < MAX_RETRIES
                    ):
                        retry_count += 1
                        await asyncio.sleep(BASE_BACKOFF_SECONDS * (2**attempt))
                        continue

                    if response.status_code >= 400:
                        raise self._map_error(
                            response.status_code,
                            retry_count,
                            invalid_message,
                        )

                    latency_ms = round((time.perf_counter() - start_time) * 1000, 2)
                    logger.info(
                        "Annexure upstream call succeeded",
                        extra={
                            "laqNumber": laq_number,
                            "endpoint": endpoint,
                            "latencyMs": latency_ms,
                            "status": response.status_code,
                            "retryCount": retry_count,
                            "errorCode": "",
                            "requestId": request_id,
                        },
                    )
                    return response, retry_count
                except AnnexureClientError as mapped_error:
                    latency_ms = round((time.perf_counter() - start_time) * 1000, 2)
                    logger.warning(
                        "Annexure upstream call failed",
                        extra={
                            "laqNumber": laq_number,
                            "endpoint": endpoint,
                            "latencyMs": latency_ms,
                            "status": mapped_error.status_code,
                            "retryCount": mapped_error.retry_count,
                            "errorCode": mapped_error.error_code,
                            "requestId": request_id,
                        },
                    )
                    raise
                except (httpx.TimeoutException, httpx.NetworkError, httpx.HTTPError):
                    if attempt < MAX_RETRIES:
                        retry_count += 1
                        await asyncio.sleep(BASE_BACKOFF_SECONDS * (2**attempt))
                        continue

                    latency_ms = round((time.perf_counter() - start_time) * 1000, 2)
                    logger.error(
                        "Annexure upstream unavailable",
                        extra={
                            "laqNumber": laq_number,
                            "endpoint": endpoint,
                            "latencyMs": latency_ms,
                            "status": 503,
                            "retryCount": retry_count,
                            "errorCode": "ANNEXURE_SERVICE_UNAVAILABLE",
                            "requestId": request_id,
                        },
                    )
                    raise AnnexureClientError(
                        status_code=503,
                        message="Annexure service temporarily unavailable",
                        error_code="ANNEXURE_SERVICE_UNAVAILABLE",
                        retry_count=retry_count,
                    )

        raise AnnexureClientError(
            status_code=503,
            message="Annexure service temporarily unavailable",
            error_code="ANNEXURE_SERVICE_UNAVAILABLE",
            retry_count=retry_count,
        )

    async def chat_followup(
        self,
        *,
        laq_number: str,
        question: str,
        parent_answer_text: Optional[str] = None,
        request_id: Optional[str] = None,
    ) -> AnnexureClientResult:
        req_id = request_id or uuid.uuid4().hex
        normalized_laq = self._normalize_laq_number(laq_number)
        payload = {"laq_number": normalized_laq, "question": question}
        if parent_answer_text and parent_answer_text.strip():
            # Send both keys for compatibility with upstream API versions.
            payload["parent_answer_text"] = parent_answer_text
            payload["parentAnswerText"] = parent_answer_text

        forced_lookup_prompt = (
            "Use annexure rows to compute or extract the requested value. "
            "If numeric columns exist, return totals/aggregates with a short markdown table. "
            "If specific columns are unavailable, explicitly list available columns and return the closest computable summary."
        )

        response, retry_count = await self._post_with_retry(
            endpoint="/chat",
            request_id=req_id,
            laq_number=normalized_laq,
            json_payload=payload,
            invalid_message="Invalid annexure follow-up query",
        )

        try:
            body = response.json()
        except ValueError as exc:
            raise AnnexureClientError(
                status_code=503,
                message="Annexure service temporarily unavailable",
                error_code="ANNEXURE_INVALID_RESPONSE",
                retry_count=retry_count,
            ) from exc

        has_data = bool(body.get("has_annexure_data", False))
        if not has_data:
            raise AnnexureClientError(
                status_code=404,
                message="No annexure data found for this LAQ",
                error_code="ANNEXURE_NO_DATA",
                retry_count=retry_count,
            )

        annexure_data = body.get("annexure_data")
        if not isinstance(annexure_data, list):
            annexure_data = []

        query_used = body.get("query_used")
        if not isinstance(query_used, dict):
            query_used = {}

        answer_text = body.get("answer") or ""
        if self._needs_forced_lookup_retry(answer_text, has_data):
            sanitized_question = self._sanitize_question(question)
            retry_payload = dict(payload)
            retry_payload["question"] = (
                f"{sanitized_question}\n\n{forced_lookup_prompt}\n"
                "Prefer tolerant matching for entity names (case-insensitive, punctuation-insensitive, partial contains)."
            )

            retry_response, retry_count_2 = await self._post_with_retry(
                endpoint="/chat",
                request_id=req_id,
                laq_number=normalized_laq,
                json_payload=retry_payload,
                invalid_message="Invalid annexure follow-up query",
            )
            retry_count += retry_count_2

            try:
                retry_body = retry_response.json()
                retry_has_data = bool(retry_body.get("has_annexure_data", False))
                retry_answer = retry_body.get("answer") or ""
                if retry_has_data and retry_answer.strip():
                    body = retry_body
                    has_data = retry_has_data
                    answer_text = retry_answer
                    annexure_data = body.get("annexure_data")
                    if not isinstance(annexure_data, list):
                        annexure_data = []
                    query_used = body.get("query_used")
                    if not isinstance(query_used, dict):
                        query_used = {}
            except ValueError:
                # Keep original response if retry response is malformed.
                pass

        return AnnexureClientResult(
            laq_number=body.get("laq_number") or normalized_laq,
            answer=answer_text,
            has_annexure_data=has_data,
            annexure_data=annexure_data,
            query_used=query_used,
            retry_count=retry_count,
        )

    async def upload_annexure(
        self,
        *,
        laq_number: str,
        annexure_number: str,
        filename: str,
        file_bytes: bytes,
        content_type: str,
        description: Optional[str],
        request_id: Optional[str] = None,
    ) -> tuple[dict[str, Any], int]:
        req_id = request_id or uuid.uuid4().hex
        normalized_laq = self._normalize_laq_number(laq_number)

        multipart_files = {
            "file": (filename, file_bytes, content_type or "application/octet-stream")
        }
        multipart_data = {
            "laq_number": normalized_laq,
            "annexure_number": annexure_number,
        }
        if description:
            multipart_data["description"] = description

        response, retry_count = await self._post_with_retry(
            endpoint="/annexure/upload",
            request_id=req_id,
            laq_number=normalized_laq,
            files=multipart_files,
            data=multipart_data,
            invalid_message="Invalid annexure upload request",
        )

        try:
            return response.json(), retry_count
        except ValueError as exc:
            raise AnnexureClientError(
                status_code=503,
                message="Annexure service temporarily unavailable",
                error_code="ANNEXURE_INVALID_RESPONSE",
                retry_count=retry_count,
            ) from exc
