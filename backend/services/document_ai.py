import os
import httpx
import asyncio
import zipfile
import io

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
BASE_URL = "https://api.sarvam.ai"
HEADERS = {"api-subscription-key": SARVAM_API_KEY}

TERMINAL_STATES = {"completed", "partially_completed", "failed", "rejected"}


async def parse_receipt(image_bytes: bytes, filename: str, language: str = "en-IN") -> str:
    """Submit receipt image to Document AI, poll until done, return extracted text."""

    # Step 1: Submit parse job
    async with httpx.AsyncClient(timeout=30) as client:
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "jpg"
        mime = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png",
                "pdf": "application/pdf", "webp": "image/webp"}.get(ext, "image/jpeg")

        response = await client.post(
            f"{BASE_URL}/doc-ai/v1/job/parse",
            headers=HEADERS,
            files={"file": (filename, image_bytes, mime)},
            data={"language": language, "output_format": "md"},
        )
        if not response.is_success:
            raise Exception(f"Document AI submit error {response.status_code}: {response.text}")
        job_id = response.json()["job_id"]

    # Step 2: Poll for completion (max 30 seconds)
    for _ in range(10):
        await asyncio.sleep(3)
        async with httpx.AsyncClient(timeout=10) as client:
            status_res = await client.get(
                f"{BASE_URL}/doc-ai/v1/job/{job_id}/status",
                headers=HEADERS,
            )
            status = status_res.json().get("status", "")
            if status in TERMINAL_STATES:
                break

    if status not in ("completed", "partially_completed"):
        raise Exception(f"Document AI job failed with status: {status}")

    # Step 3: Get download URL
    async with httpx.AsyncClient(timeout=10) as client:
        dl_res = await client.get(
            f"{BASE_URL}/doc-ai/v1/job/{job_id}/download-url",
            headers=HEADERS,
        )
        download_url = dl_res.json()["url"]

    # Step 4: Download ZIP and extract markdown text
    async with httpx.AsyncClient(timeout=30) as client:
        zip_res = await client.get(download_url)
        zip_bytes = zip_res.content

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        text_parts = []
        for name in zf.namelist():
            if name.endswith(".md") or name.endswith(".txt"):
                text_parts.append(zf.read(name).decode("utf-8", errors="ignore"))
        return "\n".join(text_parts)
