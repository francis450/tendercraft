import json
from datetime import date

import anthropic

client = anthropic.Anthropic()


def _claude(system: str, user: str) -> str:
    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4000,
        system=system,
        messages=[{"role": "user", "content": user}],
    )
    return response.content[0].text.strip()


def generate_section(section_id: str, rfp: dict, company: dict) -> str:
    entity = rfp.get("entity", "")
    title = rfp.get("title", "")
    background = rfp.get("background", "")
    general_obj = rfp.get("generalObjective", "")
    objectives = "\n".join(f"- {o}" for o in (rfp.get("specificObjectives") or []))
    scope = rfp.get("geographicalScope", "")
    duration = rfp.get("duration", "")
    tender_no = rfp.get("tenderNo", "")
    today = date.today().strftime("%d %B %Y")

    company_name = company.get("name", "")
    company_address = company.get("postalAddress", "")
    signatory = company.get("authorizedSignatory") or company.get("director", "")
    signatory_title = company.get("signatoryTitle", "Director")
    sectors = ", ".join(company.get("sectors", []))
    company_json = json.dumps(company, indent=2)
    staff_json = json.dumps(company.get("staff", []), indent=2)

    if section_id == "tech1":
        return _claude(
            "You are completing a standard Kenyan government TECH-1 Technical Proposal Submission Form. "
            "Format: plain text only. Fill all blanks. Do not add extra sections.",
            f"""Complete a TECH-1 Technical Proposal Submission Form:

Company: {company_name}
Address: {company_address}
Authorized signatory: {signatory}, {signatory_title}
Tender no.: {tender_no}
Assignment: {title}
Entity: {entity}
Today's date: {today}

Include: date, addressee, offer statement, company details, authorized signature block.""",
        )

    if section_id == "tech2":
        return _claude(
            f"You are drafting the TECH-2 section of a Kenyan government tender proposal for {entity}. "
            "Write a professional organisation and experience section. "
            "Use ONLY the company data provided — do not invent clients, assignments, or qualifications. "
            "Format: plain text, no markdown. Use ALL CAPS for section headings.",
            f"""Write TECH-2 Organisation and Experience.
Structure:
(A) FIRM BACKGROUND — 2 paragraphs.
(B) OUR PROFILE — vision, mission, core values.
(C) OUR SERVICES — brief paragraph per service area.
(D) RELEVANT EXPERIENCE — numbered list of past assignments most relevant to this RFP (client, year, scope, role).

Company data:
{company_json}

RFP context:
Entity: {entity}
Assignment: {title}
Objectives:
{objectives}""",
        )

    if section_id == "tech3":
        return _claude(
            f"You are drafting the TECH-3 section of a Kenyan government tender proposal for {entity}. "
            "Write professional, substantive comments on the Terms of Reference. "
            "Show deep understanding. Suggest 2-3 genuine methodological improvements. "
            "Format: plain text, ALL CAPS headings A and B. Length: 300-400 words.",
            f"""Write TECH-3 Comments on TOR.

A. COMMENTS ON THE TERMS OF REFERENCE
B. COUNTERPART STAFF AND FACILITIES

Background: {background}
Objectives:
{objectives}
Scope: {scope}
Duration: {duration}""",
        )

    if section_id == "tech4":
        return _claude(
            f"You are drafting the TECH-4 section of a Kenyan government tender proposal for {entity}. "
            "Write a detailed methodology section — the highest-scoring section. "
            "Format: plain text, numbered sections, ALL CAPS main headings. Length: 800-1200 words.",
            f"""Write TECH-4 Approach, Methodology and Work Plan.

Entity: {entity}
Assignment: {title}
Background: {background}
General objective: {general_obj}
Specific objectives:
{objectives}
Scope: {scope}
Duration: {duration}
Company capabilities: {company_name} — experience in: {sectors}
Data tools available: ODK, SPSS, R, CAQDAS

Structure:
1. UNDERSTANDING OF THE ASSIGNMENT
2. PROPOSED METHODOLOGY (stage by stage: inception, desk review, instrument design, sampling, data collection, analysis, reporting, closure)
3. DATA COLLECTION APPROACH
4. DATA ANALYSIS APPROACH
5. REPORTING APPROACH""",
        )

    if section_id == "tech5":
        return _claude(
            "You are drafting a TECH-5 work schedule for a Kenyan government tender. "
            "Create a realistic schedule broken into deliverables and activities. "
            "Format: plain text table using dots and dashes for alignment. No markdown.",
            f"""Write TECH-5 Work Schedule.

Assignment: {title}
Duration: {duration}
Objectives:
{objectives}

Deliverables: D-1 Inception report, D-2 Data collection complete, D-3 Draft report, D-4 Final report and presentation.
For each deliverable list sub-activities with day ranges.""",
        )

    if section_id == "tech6a":
        return _claude(
            "You are drafting TECH-6A team composition for a Kenyan government tender. "
            "Format as a plain text table. No markdown. "
            "Columns: position code, name, role, D-0 through D-3 person-months, total.",
            f"""Write TECH-6A Team Composition Table.

Staff:
{staff_json}

Assignment duration: {duration}
Deliverables: D-0 Inception, D-1 Data collection, D-2 Analysis, D-3 Final report

Assign realistic person-month inputs based on each person's role.""",
        )

    if section_id == "tech6b":
        staff = company.get("staff", [])
        lines = ["CVs attached as separate PDF documents for:\n"]
        for s in staff:
            edu_parts = [
                f"{e['degree']} ({e['institution']}, {e['years']})"
                for e in s.get("education", [])
            ]
            lines.append(f"• {s['name']} — {s['role']}")
            if edu_parts:
                lines.append(f"  {'; '.join(edu_parts)}")
            lines.append(f"  Experience: {s.get('experience', 'N/A')}")
            if s.get("isoCertified"):
                lines.append("  ISO 9001:2015 certified")
            if s.get("professionalBody"):
                lines.append(f"  {s['professionalBody']}")
            lines.append("")
        return "\n".join(lines)

    if section_id == "tech7":
        docs = company.get("docs", {})
        lines = ["MANDATORY SUPPORT DOCUMENTS — CHECKLIST\n"]
        for i, (doc_type, doc_info) in enumerate(docs.items(), 1):
            status = "ATTACHED" if doc_info.get("status") == "ok" else "MISSING"
            padding = max(1, 55 - len(doc_type))
            lines.append(f"Annex {i}: {doc_type} {'.' * padding} {status}")
        return "\n".join(lines)

    if section_id == "fin1":
        return _claude(
            "You are completing a FIN-1 Financial Proposal Submission Form for a Kenyan government tender. "
            "Format: plain text. Include blanks for the financial amount.",
            f"""Complete FIN-1 Financial Proposal Submission Form.

Date: {today}
Entity: {entity}
Assignment: {title}
Tender no.: {tender_no}
Company: {company_name}
Authorized signatory: {signatory}, {signatory_title}""",
        )

    # fin2/fin3/fin4 are manual
    return f"[{section_id.upper()} — manual completion required]"
