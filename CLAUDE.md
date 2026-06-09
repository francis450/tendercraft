# TenderCraft — AI Tender Proposal Generator

## What this app does

TenderCraft helps a bid specialist (Fidelis) generate Kenyan government tender proposals faster. She uploads an RFP PDF, selects which company is bidding, and the system drafts all required proposal sections using the Claude API. The two hardest parts of every bid — the methodology (TECH-4) and the compliance checklist — are automated.

The app has two parts:
- **Frontend**: React (Vite) — the proposal workspace UI
- **Backend**: FastAPI (Python) — handles PDF parsing and Claude API calls

The API key never touches the browser. All Claude calls go through the backend.

---

## Project structure

```
tendercraft/
├── frontend/                  # Vite + React
│   ├── src/
│   │   ├── App.jsx            # Main app (see tendercraft.jsx as starting reference)
│   │   ├── api.js             # All fetch() calls to the backend
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
├── backend/                   # FastAPI
│   ├── main.py                # Routes
│   ├── rfp_parser.py          # PDF → structured RFP data via Claude
│   ├── proposal_generator.py  # Section drafting via Claude
│   ├── vault.py               # Company profiles (JSON file store for now)
│   └── requirements.txt
├── data/
│   └── vault.json             # Persisted company profiles, staff, docs
└── CLAUDE.md                  # This file
```

---

## Backend — FastAPI

### Setup

```bash
cd backend
pip install fastapi uvicorn python-multipart pdfplumber anthropic python-dotenv
```

Create `backend/.env`:
```
ANTHROPIC_API_KEY=your_key_here
```

Run:
```bash
uvicorn main:app --reload --port 8000
```

### API routes to implement

#### `POST /api/parse-rfp`
Accepts a PDF file upload. Extracts structured data from the RFP using Claude.

**Input**: multipart form — `file` (PDF)

**Process**:
1. Use `pdfplumber` to extract all text from the PDF
2. Send to Claude with the extraction prompt (see Prompts section below)
3. Return parsed JSON

**Output**:
```json
{
  "entity": "Media Council of Kenya",
  "tenderNo": "MCK/001/PROC/RFP-004/24-25",
  "title": "State of the Media Survey 2024",
  "deadline": "2025-03-28",
  "contractType": "Lump-Sum",
  "selectionMethod": "QCBS",
  "duration": "30 working days",
  "geographicalScope": "47 counties",
  "background": "...",
  "generalObjective": "...",
  "specificObjectives": ["...", "..."],
  "mandatoryDocs": ["Certificate of incorporation", "KRA tax compliance", "..."],
  "technicalCriteria": [
    { "label": "Firm experience — 5 national surveys", "marks": 20 },
    { "label": "Media-related survey experience", "marks": 5 }
  ],
  "passingScore": 80,
  "techWeight": 0.8,
  "financialWeight": 0.2,
  "requiredForms": ["TECH-1", "TECH-2", "TECH-3", "TECH-4", "TECH-5", "TECH-6A", "TECH-6B", "TECH-7", "FIN-1", "FIN-2", "FIN-3", "FIN-4"],
  "submissionAddress": "...",
  "contractNegotiationsDate": "April 2025"
}
```

#### `POST /api/generate-section`
Generates a single proposal section using Claude.

**Input**:
```json
{
  "sectionId": "tech4",
  "rfp": { ...parsed RFP object... },
  "company": { ...company profile from vault... }
}
```

**Output**:
```json
{
  "sectionId": "tech4",
  "content": "1. UNDERSTANDING OF THE ASSIGNMENT\n\n..."
}
```

#### `GET /api/vault`
Returns all saved company profiles.

#### `POST /api/vault/company`
Creates or updates a company profile.

**Input**:
```json
{
  "id": "fisacom",
  "name": "Fisacom Capital Ltd",
  "regNo": "PVT-VTUBRPL",
  "kraPIN": "P051708164R",
  "kraEmail": "fisacomcapital@gmail.com",
  "director": "Edward Gathondu",
  "postalAddress": "P.O. Box 10022-00200 Nairobi",
  "phone": "0722137172",
  "email": "info@fisacomcapital.co.ke",
  "authorizedSignatory": "Edward Gathondu",
  "signatoryTitle": "Technical Director",
  "sectors": ["Research", "M&E", "Surveys", "Capacity Building"],
  "vision": "...",
  "mission": "...",
  "coreValues": ["Competence", "Integrity", "Professionalism"],
  "servicesDescription": "...",
  "incorporationDate": "2008-05-16",
  "docs": {
    "Certificate of incorporation": { "status": "ok", "expiry": null, "filename": "cert_inc.pdf" },
    "KRA tax compliance": { "status": "ok", "expiry": "2025-09-30", "filename": "kra_tax.pdf" },
    "CR12": { "status": "ok", "expiry": null, "filename": "cr12.pdf" },
    "AGPO certificate": { "status": "ok", "expiry": "2025-06-01", "filename": "agpo.pdf" },
    "Business permit": { "status": "ok", "expiry": "2025-12-31", "filename": "permit.pdf" },
    "Research body membership": { "status": "ok", "expiry": null, "filename": "research_body.pdf" },
    "Audited accounts": { "status": "missing", "expiry": null, "filename": null },
    "Data processor certificate": { "status": "missing", "expiry": null, "filename": null }
  },
  "staff": [
    {
      "id": "k1",
      "name": "Edward Gathondu",
      "role": "Team Leader",
      "dob": "1981-06-04",
      "nationality": "Kenyan",
      "education": [
        { "degree": "PhD Demography (ongoing)", "institution": "University of Nairobi", "years": "2018-present" },
        { "degree": "MSc Social Statistics", "institution": "University of Nairobi", "years": "2012-2014" },
        { "degree": "BSc Applied Statistics", "institution": "Maseno University", "years": "2002-2006" }
      ],
      "experience": "10+ years",
      "professionalBody": "Economy Society of Kenya — ESK/FM0335",
      "isoCertified": true,
      "languages": ["English", "Kiswahili"],
      "cvFilename": "cv_edward.pdf"
    }
  ],
  "pastWork": [
    {
      "id": "pw1",
      "client": "Communication Authority of Kenya",
      "title": "Survey of repercussions of media infrastructure damage due to heavy rainfall on journalists",
      "year": 2021,
      "role": "Team Leader",
      "scope": "Designing data collection tool, data collection, analysis, report writing and presentation",
      "contractValue": null,
      "evidenceFilename": "contract_ca.pdf",
      "sectorTags": ["Media", "Survey", "Research"]
    }
  ]
}
```

#### `GET /api/vault/company/{company_id}`
Returns a single company profile.

#### `POST /api/vault/company/{company_id}/doc`
Uploads a document to a company's vault. Stores file to `data/docs/{company_id}/`.

**Input**: multipart — `file` (PDF), `docType` (string matching key in `docs` dict), `expiry` (optional date string)

---

## Frontend — React

### Setup

```bash
cd frontend
npm create vite@latest . -- --template react
npm install
npm run dev
```

### Key files

**`src/api.js`** — centralise all backend calls here:

```js
const BASE = "http://localhost:8000/api";

export async function parseRFP(file) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${BASE}/parse-rfp`, { method: "POST", body: form });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function generateSection(sectionId, rfp, company) {
  const res = await fetch(`${BASE}/generate-section`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sectionId, rfp, company }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getVault() {
  const res = await fetch(`${BASE}/vault`);
  return res.json();
}

export async function saveCompany(company) {
  const res = await fetch(`${BASE}/vault/company`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(company),
  });
  return res.json();
}

export async function uploadDoc(companyId, file, docType, expiry) {
  const form = new FormData();
  form.append("file", file);
  form.append("docType", docType);
  if (expiry) form.append("expiry", expiry);
  const res = await fetch(`${BASE}/vault/company/${companyId}/doc`, {
    method: "POST",
    body: form,
  });
  return res.json();
}
```

**`src/App.jsx`** — the UI prototype is in `tendercraft.jsx` in this repo. Use it as the visual and structural reference. Replace all simulated data and fake API calls with real calls from `api.js`. Key changes from the prototype:

1. **RFP upload**: The `<input type="file" accept=".pdf">` drop zone calls `parseRFP(file)` — no simulation. Show a real loading spinner while waiting. On success, store the parsed RFP in state and advance the wizard step.

2. **Company selection**: Load companies from `getVault()` on mount. If vault is empty, prompt user to add a company first.

3. **Generate section**: Each section card's "Generate" button calls `generateSection(sectionId, rfp, company)`. Stream is not required — a single response is fine. Show a loading state per section, not a global spinner.

4. **Regenerate**: Same call as Generate. Replaces existing content.

5. **Vault management**: Add a vault screen (sidebar link) where Fidelis can add a company, edit its details, and upload documents one by one. Each document row in the vault shows status (ok/missing), expiry date if applicable, and an upload button.

### UI design rules
- Keep the design from `tendercraft.jsx` exactly: dark sidebar (`#1A1917`), warm off-white background (`#F8F7F4`), blue accent (`#1D5FA8`), DM Serif Display for the brand name, Inter for everything else
- Three-column workspace: sections accordion (center) + compliance panel (right) + sidebar (left)
- Compliance panel updates live as vault docs change
- Section status: `pending` → `draft` (after generation) → `approved` (after Fidelis clicks approve)
- Financial sections (FIN-2, FIN-3, FIN-4) are always manual — show a structured input form, not an AI-generated text block

---

## Claude API prompts

### RFP Parser prompt

Used in `rfp_parser.py`. Send the full extracted PDF text as user message.

```
System:
You are a Kenyan government tender document analyst. Extract structured data from the RFP text provided. Return ONLY valid JSON — no preamble, no markdown fences, no explanation. If a field is not present in the document, use null. For lists, return empty arrays if nothing found.

User:
Extract the following from this RFP document and return as JSON matching this exact schema:

{
  "entity": "name of procuring entity",
  "tenderNo": "tender reference number",
  "title": "name of the assignment",
  "deadline": "submission deadline in YYYY-MM-DD format",
  "contractType": "e.g. Lump-Sum or Time-Based",
  "selectionMethod": "e.g. QCBS, QBS, SSS",
  "duration": "expected duration of assignment",
  "geographicalScope": "coverage area",
  "background": "background context from the TOR section, 2-4 sentences",
  "generalObjective": "the overall objective statement",
  "specificObjectives": ["list", "of", "specific", "objectives"],
  "mandatoryDocs": ["list of mandatory eligibility documents required"],
  "technicalCriteria": [
    { "label": "criterion description", "marks": 0 }
  ],
  "passingScore": 0,
  "techWeight": 0.0,
  "financialWeight": 0.0,
  "requiredForms": ["TECH-1", "FIN-1", "etc"],
  "submissionAddress": "physical submission address",
  "contractNegotiationsDate": "expected negotiations date if mentioned"
}

RFP TEXT:
{full_pdf_text}
```

### Section generator prompts

Used in `proposal_generator.py`. Each section has its own system prompt. The company profile and parsed RFP are injected as context.

Build a dict mapping `sectionId` → prompt. Here are the critical ones:

#### `tech2` — Organisation and experience
```
You are drafting the TECH-2 section of a Kenyan government tender proposal.
Write a professional consultant's organisation and experience section for submission to {entity}.
Use ONLY the company data provided — do not invent clients, assignments, or qualifications.
Format: plain text, no markdown. Use ALL CAPS for section headings.
Structure: (A) Firm background — 2 paragraphs. (B) Our profile — vision, mission, core values. (C) Our services — brief paragraph per service area. (D) Relevant experience — numbered list of past assignments most relevant to this RFP, with client, year, scope, and role.

Company data:
{company_json}

RFP context (use to select the most relevant past assignments):
Entity: {entity}
Assignment: {title}
Objectives: {objectives}
```

#### `tech3` — Comments on TOR
```
You are drafting the TECH-3 section of a Kenyan government tender proposal for {entity}.
Write professional, substantive comments and suggestions on the Terms of Reference.
Show deep understanding of the assignment. Suggest 2-3 genuine methodological improvements.
Also address counterpart staff and facilities required from the client.
Format: plain text, no markdown. Use ALL CAPS for headings A and B.
Length: 300-400 words.

TOR context:
Background: {background}
Objectives: {objectives}
Scope: {scope}
Duration: {duration}
```

#### `tech4` — Approach, methodology and work plan
```
You are drafting the TECH-4 section of a Kenyan government tender proposal for {entity}.
Write a detailed, professional methodology section. This is the highest-scoring section — be thorough.
Show genuine understanding of research methodology. Reference specific techniques appropriate to the assignment.
Format: plain text, numbered sections. Use ALL CAPS for main headings.
Structure:
  1. Our understanding of the assignment (background, objectives restated in own words)
  2. Proposed methodology (stage by stage — inception, desk review, instrument design, sampling, data collection, analysis, reporting, closure)
  3. For each stage: objectives, activities, outputs
  4. Data collection approach (tools, training, quality control)
  5. Data analysis approach (descriptive + inferential statistics, disaggregation)
  6. Reporting approach
Length: 800-1200 words.

RFP context:
Entity: {entity}
Assignment: {title}
Background: {background}
General objective: {generalObjective}
Specific objectives: {objectives}
Scope: {scope}
Duration: {duration}

Company capability context (use to ground the methodology in real tools/experience):
{company_name} has experience in: {company_sectors}
Data tools used: ODK, SPSS, R, CAQDAS
```

#### `tech5` — Work schedule
```
You are drafting the TECH-5 work schedule for a Kenyan government tender proposal.
Create a realistic work schedule broken into deliverables and activities.
Format: plain text table using dots and dashes for alignment. No markdown.
Structure: list each deliverable (D-1, D-2, D-3...) with sub-activities and day ranges.
Base the timeline on the duration specified.

Assignment: {title}
Duration: {duration}
Specific objectives: {objectives}
Deliverables should map to: inception report, data collection complete, draft report, final report and presentation.
```

#### `tech6a` — Team composition table
```
You are drafting the TECH-6A team composition table for a Kenyan government tender proposal.
Format as a plain text table. Columns: position code, name, role, and input per deliverable (D-0 through D-3) in person/months, then total.
Assign realistic person-month inputs based on the assignment duration and each person's role.
Use ONLY the staff listed in the company profile.

Staff:
{staff_json}

Assignment duration: {duration}
Deliverables: D-0 Inception, D-1 Data collection, D-2 Analysis, D-3 Final report
```

#### `tech1`, `fin1` — Template sections
```
You are filling in a standard Kenyan government tender form for {entity}.
Complete the form using the company and RFP details provided.
Format: plain text. Fill in all blanks. Use today's date: {today}.
Do not add sections that are not in the template.

Template type: {sectionId}
Company: {company_name}, {company_address}
Authorized signatory: {signatory}, {signatory_title}
Tender no.: {tenderNo}
Assignment: {title}
```

For sections not listed above (`tech6b`, `tech7`, `tech8` declarations), generate structured plain text using the company vault data directly — no AI call needed, just format the data.

---

## Vault storage

Use a simple JSON file at `data/vault.json` for now. Structure:

```json
{
  "companies": [
    { ...company object... }
  ]
}
```

Load on startup, write on every save. No database needed for the prototype. Add SQLite later if needed.

Uploaded documents store to `data/docs/{company_id}/{filename}`. Return the relative path in the vault record.

---

## Compliance check logic

Run this on the frontend whenever the vault or parsed RFP changes. No backend call needed.

```js
function checkCompliance(rfpMandatoryDocs, companyDocs) {
  return rfpMandatoryDocs.map(requiredItem => {
    // fuzzy match: find a vault doc whose key appears in the required item string
    const match = Object.entries(companyDocs).find(([key]) =>
      requiredItem.toLowerCase().includes(key.toLowerCase().split(" ")[0])
      || key.toLowerCase().includes(requiredItem.toLowerCase().split(" ")[0])
    );
    if (!match) return { label: requiredItem, status: "missing" };
    const [, doc] = match;
    if (doc.status === "missing") return { label: requiredItem, status: "missing" };
    if (doc.expiry) {
      const daysLeft = (new Date(doc.expiry) - new Date()) / (1000 * 60 * 60 * 24);
      if (daysLeft < 0) return { label: requiredItem, status: "expired" };
      if (daysLeft < 30) return { label: requiredItem, status: "expiring", daysLeft: Math.round(daysLeft) };
    }
    return { label: requiredItem, status: "ok" };
  });
}
```

---

## CORS

Add this to FastAPI `main.py` so the frontend can call the backend during local development:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## PDF text extraction

In `rfp_parser.py`:

```python
import pdfplumber

def extract_pdf_text(file_bytes: bytes) -> str:
    import io
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        pages = []
        for page in pdf.pages:
            text = page.extract_text()
            if text:
                pages.append(text)
    return "\n\n".join(pages)
```

Large RFPs (100+ pages) can produce 50,000+ characters. Truncate to 80,000 characters before sending to Claude if needed — the mandatory docs, TOR, and criteria are almost always in the first 60% of the document.

---

## Known edge cases

- Some RFP PDFs are scanned (image-only). `pdfplumber` will return empty text. Detect this (extracted text < 500 chars for a multi-page PDF) and return a clear error to the frontend: `"This PDF appears to be a scanned image. Please upload a text-based PDF."`
- RFPs sometimes have the mandatory criteria in a table. `pdfplumber` extracts table text but may lose column alignment. The Claude prompt handles this — the model reconstructs structure from context even if formatting is broken.
- Deadlines are written in many formats in Kenyan RFPs ("28th March 2025", "28/03/2025", "28.03.2025"). Ask Claude to normalise to `YYYY-MM-DD` in the extraction prompt.
- Some RFPs specify the passing score as a percentage, others as a raw number out of 100. Normalise to a number (e.g. 80, not "80%").

---

## What to build in order

1. Backend skeleton — FastAPI with CORS, `/api/parse-rfp` stub returning hardcoded JSON
2. Frontend — replace simulated RFP parse in `tendercraft.jsx` with real `parseRFP()` call
3. Real `/api/parse-rfp` — pdfplumber + Claude extraction prompt
4. `/api/generate-section` — Claude section drafting, starting with `tech4` (most value)
5. Vault CRUD — `GET /api/vault`, `POST /api/vault/company`, doc upload
6. Wire vault into frontend — company selection pulls from API, compliance check runs live
7. Remaining sections — implement remaining prompts
8. Financial forms — manual input UI for FIN-2/3/4 (no Claude call)
9. Export — assemble approved sections into a DOCX using `python-docx`

---

## Reference files in this repo

- `tendercraft.jsx` — the full UI prototype. Visual design, component structure, and state shape are all here. Use as the starting point for `frontend/src/App.jsx`.
- `el-nino_survey.pdf` — a real completed proposal by Fisacom Capital Ltd for MCK. Use as ground truth for what good TECH-2, TECH-3, TECH-4 content looks like. The methodology structure, writing style, and section ordering in this document should inform the generation prompts.
- `REQUEST_FOR_PROPOSAL_FOR_STATE_OF_THE_MEDIA.pdf` — a real MCK RFP. Use to test the RFP parser end-to-end.
