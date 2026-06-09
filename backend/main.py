from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

load_dotenv()

from proposal_generator import generate_section
from rfp_parser import parse_rfp
from vault import DOCS_DIR, get_all_companies, get_company, save_company, save_doc

app = FastAPI(title="TenderCraft API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/parse-rfp")
async def parse_rfp_route(file: UploadFile = File(...)):
    contents = await file.read()
    try:
        return parse_rfp(contents)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


class GenerateSectionRequest(BaseModel):
    sectionId: str
    rfp: dict
    company: dict


@app.post("/api/generate-section")
def generate_section_route(req: GenerateSectionRequest):
    try:
        content = generate_section(req.sectionId, req.rfp, req.company)
        return {"sectionId": req.sectionId, "content": content}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/vault")
def get_vault():
    return {"companies": get_all_companies()}


@app.post("/api/vault/company")
def upsert_company(company: dict):
    if not company.get("id"):
        raise HTTPException(status_code=422, detail="Company must have an id field")
    return save_company(company)


@app.get("/api/vault/company/{company_id}")
def get_company_route(company_id: str):
    company = get_company(company_id)
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return company


@app.post("/api/vault/company/{company_id}/doc")
async def upload_doc_route(
    company_id: str,
    file: UploadFile = File(...),
    docType: str = Form(...),
    expiry: Optional[str] = Form(None),
):
    dest_dir = DOCS_DIR / company_id
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / file.filename
    contents = await file.read()
    with open(dest, "wb") as f:
        f.write(contents)
    updated = save_doc(company_id, docType, file.filename, expiry or None)
    if not updated:
        raise HTTPException(status_code=404, detail="Company not found")
    return updated
