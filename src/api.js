const BASE = "/api";

async function handle(res) {
  if (!res.ok) {
    const text = await res.text();
    let msg = text;
    try { msg = JSON.parse(text).detail ?? text; } catch {}
    throw new Error(msg);
  }
  return res.json();
}

export async function parseRFP(file) {
  const form = new FormData();
  form.append("file", file);
  return handle(await fetch(`${BASE}/parse-rfp`, { method: "POST", body: form }));
}

export async function generateSection(sectionId, rfp, company) {
  return handle(await fetch(`${BASE}/generate-section`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sectionId, rfp, company }),
  }));
}

export async function getVault() {
  return handle(await fetch(`${BASE}/vault`));
}

export async function saveCompany(company) {
  return handle(await fetch(`${BASE}/vault/company`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(company),
  }));
}

export async function getCompany(companyId) {
  return handle(await fetch(`${BASE}/vault/company/${encodeURIComponent(companyId)}`));
}

export async function uploadDoc(companyId, file, docType, expiry) {
  const form = new FormData();
  form.append("file", file);
  form.append("docType", docType);
  if (expiry) form.append("expiry", expiry);
  return handle(await fetch(`${BASE}/vault/company/${encodeURIComponent(companyId)}/doc`, {
    method: "POST",
    body: form,
  }));
}

export async function healthCheck() {
  return handle(await fetch(`${BASE}/health`));
}
