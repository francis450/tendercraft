import json
from pathlib import Path

DATA_DIR = Path(__file__).parent.parent / "data"
VAULT_FILE = DATA_DIR / "vault.json"
DOCS_DIR = DATA_DIR / "docs"


def _load() -> dict:
    if not VAULT_FILE.exists():
        return {"companies": []}
    with open(VAULT_FILE, encoding="utf-8") as f:
        return json.load(f)


def _save(data: dict) -> None:
    DATA_DIR.mkdir(exist_ok=True)
    with open(VAULT_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def get_all_companies() -> list:
    return _load()["companies"]


def get_company(company_id: str) -> dict | None:
    return next((c for c in get_all_companies() if c["id"] == company_id), None)


def save_company(company: dict) -> dict:
    data = _load()
    companies = data["companies"]
    idx = next((i for i, c in enumerate(companies) if c["id"] == company["id"]), None)
    if idx is not None:
        companies[idx] = company
    else:
        companies.append(company)
    _save(data)
    return company


def save_doc(company_id: str, doc_type: str, filename: str, expiry: str | None) -> dict | None:
    data = _load()
    companies = data["companies"]
    idx = next((i for i, c in enumerate(companies) if c["id"] == company_id), None)
    if idx is None:
        return None
    companies[idx].setdefault("docs", {})[doc_type] = {
        "status": "ok",
        "expiry": expiry,
        "filename": filename,
    }
    _save(data)
    return companies[idx]
