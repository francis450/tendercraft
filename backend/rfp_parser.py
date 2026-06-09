import io
import json

import anthropic
import pdfplumber

client = anthropic.Anthropic()

_SCHEMA_EXAMPLE = {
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
    "technicalCriteria": [{"label": "criterion description", "marks": 0}],
    "passingScore": 80,
    "techWeight": 0.8,
    "financialWeight": 0.2,
    "requiredForms": ["TECH-1", "FIN-1"],
    "submissionAddress": "physical submission address",
    "contractNegotiationsDate": "expected negotiations date if mentioned",
}

_SYSTEM = (
    "You are a Kenyan government tender document analyst. "
    "Extract structured data from the RFP text provided. "
    "Return ONLY valid JSON — no preamble, no markdown fences, no explanation. "
    "If a field is not present, use null. For lists, return empty arrays if nothing found."
)

_PROMPT = """Extract the following from this RFP document and return as JSON matching this exact schema:

{schema}

Deadlines must be normalised to YYYY-MM-DD. Passing score must be a number (not "80%").

RFP TEXT:
{text}"""


def extract_pdf_text(file_bytes: bytes) -> str:
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        pages = [page.extract_text() for page in pdf.pages if page.extract_text()]
    return "\n\n".join(pages)


def parse_rfp(file_bytes: bytes) -> dict:
    text = extract_pdf_text(file_bytes)

    if len(text) < 500 and len(file_bytes) > 50_000:
        raise ValueError(
            "This PDF appears to be a scanned image. Please upload a text-based PDF."
        )

    text = text[:80_000]

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4000,
        system=_SYSTEM,
        messages=[
            {
                "role": "user",
                "content": _PROMPT.format(
                    schema=json.dumps(_SCHEMA_EXAMPLE, indent=2), text=text
                ),
            }
        ],
    )

    raw = response.content[0].text.strip()
    # strip accidental markdown fences
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    return json.loads(raw)
