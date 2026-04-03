"""Stateless annexure follow-up and upload proxy endpoints."""

from typing import Optional

from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile

from app.models.schemas import (
    AnnexureFollowUpRequest,
    AnnexureFollowUpResponse,
    AnnexureUploadProxyResponse,
)
from app.services.annexure_client import AnnexureClient, AnnexureClientError
from app.services.config import Config

router = APIRouter()


def _error_payload(message: str, error_code: str, retry_count: int = 0) -> dict:
    return {
        "message": message,
        "errorCode": error_code,
        "retryCount": retry_count,
    }


@router.post("/annexure-followup", response_model=AnnexureFollowUpResponse)
async def annexure_followup_chat(
    payload: AnnexureFollowUpRequest,
    x_request_id: Optional[str] = Header(default=None, alias="X-Request-ID"),
) -> AnnexureFollowUpResponse:
    """Answer annexure-specific follow-up queries for an LAQ context."""

    config = Config()
    client = AnnexureClient(config)

    try:
        result = await client.chat_followup(
            laq_number=payload.laqNumber,
            question=payload.followUpQuestion,
            parent_answer_text=payload.parentAnswerText,
            request_id=x_request_id,
        )
        return AnnexureFollowUpResponse(
            sourceType="annexure_followup",
            laqNumber=result.laq_number,
            answer=result.answer,
            hasAnnexureData=result.has_annexure_data,
            annexureData=result.annexure_data,
            queryUsed=result.query_used,
        )
    except AnnexureClientError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=_error_payload(exc.message, exc.error_code, exc.retry_count),
        )


@router.post("/annexure/upload", response_model=AnnexureUploadProxyResponse)
async def upload_annexure_proxy(
    laq_number: str = Form(...),
    annexure_number: str = Form(...),
    file: UploadFile = File(...),
    description: Optional[str] = Form(default=None),
    x_request_id: Optional[str] = Header(default=None, alias="X-Request-ID"),
) -> AnnexureUploadProxyResponse:
    """Proxy annexure file ingestion to the external annexure service."""

    config = Config()
    client = AnnexureClient(config)

    try:
        file_bytes = await file.read()
        upstream_response, _retry_count = await client.upload_annexure(
            laq_number=laq_number,
            annexure_number=annexure_number,
            filename=file.filename or "annexure-file",
            file_bytes=file_bytes,
            content_type=file.content_type or "application/octet-stream",
            description=description,
            request_id=x_request_id,
        )

        return AnnexureUploadProxyResponse(
            success=True,
            message="Annexure uploaded successfully",
            laqNumber=laq_number,
            annexureNumber=annexure_number,
            upstream=upstream_response,
        )
    except AnnexureClientError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=_error_payload(exc.message, exc.error_code, exc.retry_count),
        )
