import { useState, useRef, useEffect } from "react";
import {
  parseRFP,
  generateSection,
  getVault,
  saveCompany,
  uploadDoc,
} from "./api.js";

// ─── constants ────────────────────────────────────────────────────────────────

const SECTION_DEFS = [
  { id: "tech1",  label: "TECH-1 — Submission form",                  source: "template" },
  { id: "tech2",  label: "TECH-2 — Organisation & experience",        source: "vault" },
  { id: "tech3",  label: "TECH-3 — Comments on TOR",                  source: "ai" },
  { id: "tech4",  label: "TECH-4 — Approach, methodology & work plan",source: "ai" },
  { id: "tech5",  label: "TECH-5 — Work schedule",                    source: "ai" },
  { id: "tech6a", label: "TECH-6A — Team composition",                source: "vault" },
  { id: "tech6b", label: "TECH-6B — CVs",                             source: "vault" },
  { id: "tech7",  label: "TECH-7 — Mandatory support documents",      source: "vault" },
  { id: "fin1",   label: "FIN-1 — Financial proposal submission",     source: "template" },
  { id: "fin2",   label: "FIN-2 — Summary of costs",                  source: "manual" },
  { id: "fin3",   label: "FIN-3 — Breakdown of remuneration",         source: "manual" },
  { id: "fin4",   label: "FIN-4 — Breakdown of reimbursables",        source: "manual" },
];

const SOURCE_COLORS = {
  vault:    { bg: "#EEF4FF", text: "#1D5FA8", label: "vault" },
  ai:       { bg: "#F0FDF4", text: "#1A7A4A", label: "AI draft" },
  template: { bg: "#FFF7ED", text: "#C47A1A", label: "template" },
  manual:   { bg: "#FDF2F8", text: "#9333EA", label: "manual" },
};

const STANDARD_DOCS = [
  { key: "Certificate of incorporation", expiryRequired: false },
  { key: "KRA tax compliance",           expiryRequired: true  },
  { key: "CR12",                         expiryRequired: false },
  { key: "AGPO certificate",             expiryRequired: true  },
  { key: "Business permit",              expiryRequired: true  },
  { key: "Research body membership",     expiryRequired: false },
  { key: "Audited accounts",             expiryRequired: false },
  { key: "Data processor certificate",   expiryRequired: false },
];

const BLANK_COMPANY = {
  id: "", name: "", regNo: "", kraPIN: "", director: "",
  postalAddress: "", phone: "", email: "",
  authorizedSignatory: "", signatoryTitle: "Director",
  sectors: [], vision: "", mission: "", coreValues: [],
  servicesDescription: "", incorporationDate: "",
  docs: {}, staff: [], pastWork: [],
};

// ─── compliance helper ─────────────────────────────────────────────────────────

function checkCompliance(mandatoryDocs = [], companyDocs = {}) {
  return mandatoryDocs.map(req => {
    const match = Object.entries(companyDocs).find(([key]) =>
      req.toLowerCase().includes(key.toLowerCase().split(" ")[0]) ||
      key.toLowerCase().includes(req.toLowerCase().split(" ")[0])
    );
    if (!match) return { label: req, status: "missing" };
    const [, doc] = match;
    if (doc.status === "missing" || !doc.status) return { label: req, status: "missing" };
    if (doc.expiry) {
      const daysLeft = (new Date(doc.expiry) - new Date()) / 86_400_000;
      if (daysLeft < 0)  return { label: req, status: "expired" };
      if (daysLeft < 30) return { label: req, status: "expiring", daysLeft: Math.round(daysLeft) };
    }
    return { label: req, status: "ok" };
  });
}

// ─── styles ────────────────────────────────────────────────────────────────────

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=DM+Serif+Display&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Inter', sans-serif; background: #F8F7F4; color: #1A1917; font-size: 14px; }
  :root {
    --blue: #1D5FA8; --blue-light: #EEF4FF; --blue-mid: #BFDBFE;
    --green: #1A7A4A; --green-light: #F0FDF4;
    --amber: #C47A1A; --amber-light: #FFF7ED;
    --red: #B91C1C; --red-light: #FEF2F2;
    --border: #E2DDD8; --surface: #FFFFFF; --muted: #6B6860;
  }
  .app { display: flex; height: 100vh; overflow: hidden; }
  .sidebar { width: 220px; min-width: 220px; background: #1A1917; color: #F8F7F4; display: flex; flex-direction: column; padding: 0; overflow-y: auto; }
  .sidebar-brand { padding: 20px 18px 16px; border-bottom: 1px solid #2E2C2A; }
  .brand-name { font-family: 'DM Serif Display', serif; font-size: 20px; color: #F8F7F4; letter-spacing: -0.3px; }
  .brand-sub { font-size: 11px; color: #9B9690; margin-top: 2px; letter-spacing: 0.5px; text-transform: uppercase; }
  .sidebar-section { padding: 16px 18px 8px; font-size: 10px; color: #6B6860; letter-spacing: 0.8px; text-transform: uppercase; font-weight: 600; }
  .sidebar-btn { display: flex; align-items: center; gap: 8px; padding: 8px 18px; font-size: 13px; color: #C9C6C0; cursor: pointer; border: none; background: none; width: 100%; text-align: left; transition: background 0.15s; }
  .sidebar-btn:hover { background: #2E2C2A; color: #F8F7F4; }
  .sidebar-btn.active { background: #1D5FA8; color: #fff; }
  .sidebar-btn .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--green); flex-shrink: 0; }
  .sidebar-btn .dot.amber { background: var(--amber); }
  .sidebar-new { margin: 12px 14px; padding: 10px; background: var(--blue); color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 13px; font-weight: 500; width: calc(100% - 28px); display: flex; align-items: center; justify-content: center; gap: 6px; transition: opacity 0.15s; }
  .sidebar-new:hover { opacity: 0.9; }
  .main { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
  .topbar { background: var(--surface); border-bottom: 1px solid var(--border); padding: 0 24px; height: 52px; display: flex; align-items: center; gap: 16px; flex-shrink: 0; }
  .topbar-title { font-size: 15px; font-weight: 600; }
  .topbar-meta { font-size: 12px; color: var(--muted); }
  .topbar-spacer { flex: 1; }
  .pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 500; }
  .pill.green  { background: var(--green-light); color: var(--green); }
  .pill.amber  { background: var(--amber-light); color: var(--amber); }
  .pill.blue   { background: var(--blue-light);  color: var(--blue);  }
  .pill.gray   { background: #F1EFE8; color: #6B6860; }
  .pill.red    { background: var(--red-light);   color: var(--red);   }
  .workspace { flex: 1; display: flex; overflow: hidden; }
  .proposal-area { flex: 1; overflow-y: auto; padding: 20px 24px; }
  .compliance-panel { width: 280px; min-width: 280px; background: var(--surface); border-left: 1px solid var(--border); overflow-y: auto; padding: 18px 16px; }
  .panel-heading { font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 12px; }
  .progress-bar-wrap { background: #E2DDD8; border-radius: 4px; height: 6px; margin-bottom: 6px; overflow: hidden; }
  .progress-bar-fill { height: 100%; border-radius: 4px; transition: width 0.4s; }
  .progress-bar-fill.green { background: var(--green); }
  .progress-bar-fill.amber { background: var(--amber); }
  .checklist-item { display: flex; align-items: flex-start; gap: 8px; padding: 6px 0; border-bottom: 1px solid #F1EFE8; font-size: 12px; }
  .checklist-item:last-child { border-bottom: none; }
  .check-icon { flex-shrink: 0; width: 16px; height: 16px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 9px; margin-top: 1px; }
  .check-icon.ok       { background: var(--green-light); color: var(--green); }
  .check-icon.missing  { background: var(--red-light);   color: var(--red);   }
  .check-icon.expired  { background: var(--red-light);   color: var(--red);   }
  .check-icon.expiring { background: var(--amber-light); color: var(--amber); }
  .check-icon.warn     { background: var(--amber-light); color: var(--amber); }
  .section-card { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; margin-bottom: 8px; overflow: hidden; }
  .section-header { display: flex; align-items: center; gap: 10px; padding: 12px 16px; cursor: pointer; user-select: none; transition: background 0.12s; }
  .section-header:hover { background: #FAFAF8; }
  .section-label { flex: 1; font-size: 13px; font-weight: 500; }
  .section-source { font-size: 10px; font-weight: 500; padding: 2px 7px; border-radius: 10px; }
  .section-status { font-size: 11px; font-weight: 500; }
  .status-approved { color: var(--green); }
  .status-draft    { color: var(--amber); }
  .status-pending  { color: #9B9690; }
  .section-chevron { color: var(--muted); font-size: 10px; transition: transform 0.2s; }
  .section-chevron.open { transform: rotate(180deg); }
  .section-body { padding: 0 16px 16px; border-top: 1px solid var(--border); }
  .section-content { font-family: 'Courier New', monospace; font-size: 12px; line-height: 1.7; color: #2E2C2A; background: #FAFAF8; border: 1px solid var(--border); border-radius: 6px; padding: 14px; margin: 12px 0 10px; white-space: pre-wrap; min-height: 80px; }
  .section-actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .btn { padding: 7px 14px; border-radius: 6px; font-size: 12px; font-weight: 500; cursor: pointer; border: none; transition: all 0.15s; display: inline-flex; align-items: center; gap: 5px; }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-primary { background: var(--blue);  color: #fff; }
  .btn-primary:hover:not(:disabled) { opacity: 0.9; }
  .btn-outline { background: transparent; color: var(--blue); border: 1px solid var(--blue-mid); }
  .btn-outline:hover:not(:disabled) { background: var(--blue-light); }
  .btn-ghost { background: transparent; color: var(--muted); border: 1px solid var(--border); }
  .btn-ghost:hover:not(:disabled) { background: #F1EFE8; }
  .btn-green { background: var(--green); color: #fff; }
  .btn-green:hover:not(:disabled) { opacity: 0.9; }
  .btn-danger { background: var(--red); color: #fff; }
  .textarea-edit { width: 100%; font-family: 'Courier New', monospace; font-size: 12px; line-height: 1.7; background: #FAFAF8; border: 1.5px solid var(--blue); border-radius: 6px; padding: 14px; margin: 12px 0 10px; white-space: pre-wrap; min-height: 200px; resize: vertical; outline: none; color: #1A1917; }
  .generating-pulse { display: flex; align-items: center; gap: 8px; color: var(--blue); font-size: 12px; padding: 10px 0; }
  .pulse-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--blue); animation: pulse 1s ease-in-out infinite; }
  .pulse-dot:nth-child(2) { animation-delay: 0.2s; }
  .pulse-dot:nth-child(3) { animation-delay: 0.4s; }
  @keyframes pulse { 0%,100%{opacity:0.3;transform:scale(0.8)} 50%{opacity:1;transform:scale(1)} }
  .home-page { padding: 40px 48px; max-width: 900px; }
  .home-title { font-family: 'DM Serif Display', serif; font-size: 32px; color: #1A1917; margin-bottom: 6px; }
  .home-sub { color: var(--muted); font-size: 15px; margin-bottom: 36px; }
  .stat-row { display: flex; gap: 16px; margin-bottom: 32px; }
  .stat-card { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 18px 22px; flex: 1; }
  .stat-number { font-size: 28px; font-weight: 600; color: var(--blue); }
  .stat-label { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .recent-section { margin-top: 8px; }
  .recent-heading { font-size: 13px; font-weight: 600; color: #1A1917; margin-bottom: 12px; }
  .recent-row { display: flex; align-items: center; gap: 12px; padding: 12px 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; margin-bottom: 8px; cursor: pointer; transition: border-color 0.15s; }
  .recent-row:hover { border-color: var(--blue-mid); }
  .recent-row-title { flex: 1; font-size: 13px; font-weight: 500; }
  .recent-row-meta { font-size: 11px; color: var(--muted); }
  .wizard { max-width: 560px; margin: 40px auto; padding: 0 24px; }
  .wizard-title { font-family: 'DM Serif Display', serif; font-size: 26px; margin-bottom: 4px; }
  .wizard-sub { color: var(--muted); font-size: 14px; margin-bottom: 28px; }
  .step-row { display: flex; gap: 6px; margin-bottom: 28px; }
  .step-pip { flex: 1; height: 4px; border-radius: 2px; background: var(--border); transition: background 0.3s; }
  .step-pip.done   { background: var(--blue); }
  .step-pip.active { background: var(--blue-mid); }
  .upload-zone { border: 2px dashed var(--border); border-radius: 10px; padding: 40px 24px; text-align: center; background: var(--surface); cursor: pointer; transition: border-color 0.2s; }
  .upload-zone:hover { border-color: var(--blue); }
  .upload-zone.dragover { border-color: var(--blue); background: var(--blue-light); }
  .upload-zone-icon { font-size: 32px; margin-bottom: 10px; }
  .upload-zone-label { font-size: 14px; font-weight: 500; margin-bottom: 6px; }
  .upload-zone-sub { font-size: 12px; color: var(--muted); }
  .rfp-preview { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 16px; margin-bottom: 20px; }
  .rfp-preview-title { font-size: 13px; font-weight: 600; margin-bottom: 10px; }
  .rfp-row { display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px solid #F1EFE8; font-size: 12px; }
  .rfp-row:last-child { border-bottom: none; }
  .rfp-row-key { color: var(--muted); }
  .rfp-row-val { font-weight: 500; text-align: right; max-width: 60%; }
  .company-card { border: 1.5px solid var(--border); border-radius: 8px; padding: 14px 16px; cursor: pointer; background: var(--surface); transition: all 0.15s; margin-bottom: 10px; }
  .company-card:hover { border-color: var(--blue); }
  .company-card.selected { border-color: var(--blue); background: var(--blue-light); }
  .company-card-name { font-weight: 600; font-size: 13px; margin-bottom: 4px; }
  .company-card-meta { font-size: 11px; color: var(--muted); }
  .company-tags { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 8px; }
  .tag { font-size: 10px; background: #F1EFE8; color: var(--muted); padding: 2px 8px; border-radius: 10px; }
  .parsing-anim { text-align: center; padding: 32px; }
  .parsing-text { font-size: 14px; color: var(--blue); margin-top: 12px; }
  .parsing-spinner { width: 32px; height: 32px; border: 3px solid var(--blue-light); border-top-color: var(--blue); border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .criteria-table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 8px; }
  .criteria-table th { text-align: left; padding: 6px 8px; background: #F1EFE8; color: var(--muted); font-weight: 600; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
  .criteria-table td { padding: 6px 8px; border-bottom: 1px solid #F1EFE8; }
  .criteria-table tr:last-child td { border-bottom: none; }
  .marks-badge { background: var(--blue-light); color: var(--blue); font-weight: 600; padding: 1px 6px; border-radius: 4px; }
  .tabs { display: flex; border-bottom: 1px solid var(--border); padding: 0 24px; background: var(--surface); }
  .tab { padding: 12px 16px; font-size: 13px; font-weight: 500; color: var(--muted); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; transition: all 0.15s; }
  .tab.active { color: var(--blue); border-bottom-color: var(--blue); }
  .tab:hover:not(.active) { color: #1A1917; }
  .section-generating { display: flex; align-items: center; gap: 8px; padding: 10px 14px; font-size: 12px; color: var(--blue); background: var(--blue-light); border-radius: 6px; margin: 12px 0 10px; }
  .error-banner { background: var(--red-light); color: var(--red); border: 1px solid #FECACA; border-radius: 6px; padding: 10px 14px; font-size: 12px; margin-bottom: 12px; }
  .vault-page { padding: 28px 32px; max-width: 900px; overflow-y: auto; flex: 1; }
  .vault-title { font-family: 'DM Serif Display', serif; font-size: 26px; margin-bottom: 4px; }
  .vault-sub { color: var(--muted); font-size: 14px; margin-bottom: 24px; }
  .doc-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid #F1EFE8; font-size: 12px; }
  .doc-row:last-child { border-bottom: none; }
  .doc-name { flex: 1; }
  .doc-expiry { font-size: 11px; color: var(--muted); }
  .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .form-group { display: flex; flex-direction: column; gap: 4px; }
  .form-group.full { grid-column: 1 / -1; }
  .form-label { font-size: 11px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px; }
  .form-input { padding: 8px 10px; border: 1px solid var(--border); border-radius: 6px; font-size: 13px; font-family: 'Inter', sans-serif; outline: none; transition: border-color 0.15s; background: var(--surface); color: #1A1917; }
  .form-input:focus { border-color: var(--blue); }
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 100; }
  .modal { background: var(--surface); border-radius: 10px; padding: 24px; width: 580px; max-height: 80vh; overflow-y: auto; box-shadow: 0 20px 60px rgba(0,0,0,0.2); }
  .modal-title { font-size: 16px; font-weight: 600; margin-bottom: 18px; }
  .modal-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 20px; }
`;

// ─── main component ────────────────────────────────────────────────────────────

export default function App() {
  const [view, setView]                   = useState("home");
  const [companies, setCompanies]         = useState([]);
  const [rfp, setRfp]                     = useState(null);
  const [activeCompany, setActiveCompany] = useState(null);
  const [rfpStep, setRfpStep]             = useState(1);
  const [parseError, setParseError]       = useState("");
  const [activeTab, setActiveTab]         = useState("proposal");
  const [sections, setSections]           = useState({});
  const [sectionStatus, setSectionStatus] = useState({});
  const [openSection, setOpenSection]     = useState(null);
  const [editingSection, setEditingSection] = useState(null);
  const [editContent, setEditContent]     = useState("");
  const [generatingSections, setGeneratingSections] = useState(new Set());
  const [sectionErrors, setSectionErrors] = useState({});

  // vault management
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [editCompany, setEditCompany]           = useState(BLANK_COMPANY);
  const [savingCompany, setSavingCompany]       = useState(false);
  const [uploadingDoc, setUploadingDoc]         = useState(null);
  const [expandedCompany, setExpandedCompany]   = useState(null);

  const fileInputRef  = useRef();
  const docInputRefs  = useRef({});

  // load vault on mount
  useEffect(() => {
    getVault()
      .then(data => setCompanies(data.companies ?? []))
      .catch(() => {});
  }, []);

  // ── wizard ────────────────────────────────────────────────────────────────

  function startNewProposal() {
    setView("new");
    setRfpStep(1);
    setRfp(null);
    setActiveCompany(null);
    setParseError("");
    setSections({});
    setSectionStatus({});
    setOpenSection(null);
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError("");
    setRfpStep(2);
    try {
      const parsed = await parseRFP(file);
      setRfp(parsed);
      setRfpStep(3);
    } catch (err) {
      setParseError(err.message ?? "Failed to parse RFP.");
      setRfpStep(1);
    }
  }

  function selectCompany(c) {
    setActiveCompany(c);
    setRfpStep(4);
  }

  // ── section generation ────────────────────────────────────────────────────

  async function doGenerate(sectionId) {
    if (!rfp || !activeCompany) return;
    setGeneratingSections(prev => new Set([...prev, sectionId]));
    setSectionErrors(prev => { const n = { ...prev }; delete n[sectionId]; return n; });
    try {
      const res = await generateSection(sectionId, rfp, activeCompany);
      setSections(prev => ({ ...prev, [sectionId]: res.content }));
      setSectionStatus(prev => ({ ...prev, [sectionId]: "draft" }));
    } catch (err) {
      setSectionErrors(prev => ({ ...prev, [sectionId]: err.message ?? "Generation failed" }));
    } finally {
      setGeneratingSections(prev => { const n = new Set(prev); n.delete(sectionId); return n; });
    }
  }

  async function generateAll() {
    setView("workspace");
    const autoSections = SECTION_DEFS
      .filter(s => s.source !== "manual")
      .map(s => s.id);
    for (const id of autoSections) {
      await doGenerate(id);
    }
  }

  // ── edit / approve ─────────────────────────────────────────────────────────

  function startEdit(id) {
    setEditingSection(id);
    setEditContent(sections[id] ?? "");
  }

  function saveEdit(id) {
    setSections(prev => ({ ...prev, [id]: editContent }));
    setSectionStatus(prev => ({ ...prev, [id]: "approved" }));
    setEditingSection(null);
  }

  function approveSection(id) {
    setSectionStatus(prev => ({ ...prev, [id]: "approved" }));
  }

  // ── vault management ───────────────────────────────────────────────────────

  function openAddCompany() {
    setEditCompany({ ...BLANK_COMPANY });
    setShowCompanyModal(true);
  }

  function openEditCompany(c) {
    setEditCompany({ ...c });
    setShowCompanyModal(true);
  }

  async function handleSaveCompany() {
    if (!editCompany.id || !editCompany.name) return;
    setSavingCompany(true);
    try {
      const saved = await saveCompany(editCompany);
      setCompanies(prev => {
        const idx = prev.findIndex(c => c.id === saved.id);
        return idx >= 0
          ? prev.map((c, i) => (i === idx ? saved : c))
          : [...prev, saved];
      });
      setShowCompanyModal(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingCompany(false);
    }
  }

  async function handleDocUpload(companyId, docType, file, expiry) {
    setUploadingDoc(`${companyId}::${docType}`);
    try {
      const updated = await uploadDoc(companyId, file, docType, expiry);
      setCompanies(prev => prev.map(c => (c.id === companyId ? updated : c)));
      if (activeCompany?.id === companyId) setActiveCompany(updated);
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingDoc(null);
    }
  }

  // ── derived ────────────────────────────────────────────────────────────────

  const complianceItems = rfp && activeCompany
    ? checkCompliance(rfp.mandatoryDocs ?? [], activeCompany.docs ?? {})
    : [];
  const compliantCount  = complianceItems.filter(i => i.status === "ok").length;
  const compliancePct   = complianceItems.length
    ? Math.round((compliantCount / complianceItems.length) * 100)
    : 0;
  const approvedCount   = Object.values(sectionStatus).filter(s => s === "approved").length;

  // ── render ─────────────────────────────────────────────────────────────────

  const totalStaff = companies.reduce((n, c) => n + (c.staff?.length ?? 0), 0);

  return (
    <>
      <style>{styles}</style>
      <div className="app">

        {/* ── SIDEBAR ── */}
        <div className="sidebar">
          <div className="sidebar-brand">
            <div className="brand-name">TenderCraft</div>
            <div className="brand-sub">Proposal Generator</div>
          </div>
          <button className="sidebar-new" onClick={startNewProposal}>+ New proposal</button>
          <div className="sidebar-section">Navigation</div>
          <button className={`sidebar-btn ${view === "home"  ? "active" : ""}`} onClick={() => setView("home")}>
            📊 Dashboard
          </button>
          <button className={`sidebar-btn ${view === "vault" ? "active" : ""}`} onClick={() => setView("vault")}>
            🗄️ Company vault
          </button>
          {view === "workspace" && (
            <button className="sidebar-btn active">📄 Current proposal</button>
          )}
          <div className="sidebar-section">Companies</div>
          {companies.map(c => (
            <button key={c.id} className="sidebar-btn" onClick={() => setView("vault")}>
              <span className="dot" /> {c.name.split(" ").slice(0, 2).join(" ")}
            </button>
          ))}
          {companies.length === 0 && (
            <div style={{ padding: "8px 18px", fontSize: 11, color: "#6B6860" }}>
              No companies yet
            </div>
          )}
        </div>

        {/* ── MAIN ── */}
        <div className="main">

          {/* HOME */}
          {view === "home" && (
            <div style={{ overflow: "auto", flex: 1 }}>
              <div className="home-page">
                <div className="home-title">Good morning, Fidelis</div>
                <div className="home-sub">
                  {companies.length} {companies.length === 1 ? "company" : "companies"} in vault · {totalStaff} staff profiles
                </div>
                <div className="stat-row">
                  <div className="stat-card">
                    <div className="stat-number">{companies.length}</div>
                    <div className="stat-label">Companies in vault</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number">{totalStaff}</div>
                    <div className="stat-label">Staff profiles</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number">
                      {companies.reduce((n, c) => n + Object.values(c.docs ?? {}).filter(d => d.status === "ok").length, 0)}
                    </div>
                    <div className="stat-label">Documents ready</div>
                  </div>
                </div>
                <div className="recent-section">
                  <div className="recent-heading">Quick start</div>
                  <div className="recent-row" onClick={startNewProposal}>
                    <div>
                      <div className="recent-row-title">+ New proposal</div>
                      <div className="recent-row-meta">Upload an RFP PDF to begin</div>
                    </div>
                    <span className="pill blue">Start</span>
                  </div>
                  <div className="recent-row" onClick={() => setView("vault")}>
                    <div>
                      <div className="recent-row-title">Manage company vault</div>
                      <div className="recent-row-meta">Add companies, staff profiles, and upload documents</div>
                    </div>
                    <span className="pill gray">Vault</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VAULT */}
          {view === "vault" && (
            <div style={{ overflow: "auto", flex: 1 }}>
              <div className="vault-page">
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
                  <div className="vault-title">Company vault</div>
                  <button className="btn btn-primary" style={{ marginLeft: "auto" }} onClick={openAddCompany}>
                    + Add company
                  </button>
                </div>
                <div className="vault-sub">Manage company profiles, staff, and compliance documents.</div>

                {companies.length === 0 && (
                  <div style={{ color: "var(--muted)", fontSize: 13, padding: "20px 0" }}>
                    No companies yet. Add one to get started.
                  </div>
                )}

                {companies.map(company => {
                  const isExpanded = expandedCompany === company.id;
                  const docs = company.docs ?? {};
                  const okCount = Object.values(docs).filter(d => d.status === "ok").length;
                  const totalDocs = Object.keys(docs).length;
                  return (
                    <div key={company.id} className="section-card" style={{ marginBottom: 12 }}>
                      <div
                        className="section-header"
                        onClick={() => setExpandedCompany(isExpanded ? null : company.id)}
                      >
                        <span className="section-label">{company.name}</span>
                        <span style={{ fontSize: 11, color: "var(--muted)" }}>
                          {company.regNo} · {company.staff?.length ?? 0} staff · {okCount}/{totalDocs} docs
                        </span>
                        <button
                          className="btn btn-ghost"
                          style={{ padding: "4px 10px" }}
                          onClick={e => { e.stopPropagation(); openEditCompany(company); }}
                        >
                          Edit
                        </button>
                        <span className={`section-chevron ${isExpanded ? "open" : ""}`}>▼</span>
                      </div>

                      {isExpanded && (
                        <div className="section-body">
                          <div style={{ marginBottom: 14 }}>
                            <div className="panel-heading">Documents</div>
                            {STANDARD_DOCS.map(({ key: docType, expiryRequired }) => {
                              const docInfo  = docs[docType] ?? { status: "missing", expiry: null };
                              const inputKey = `${company.id}::${docType}`;
                              const isUploading = uploadingDoc === inputKey;
                              const isOk = docInfo.status === "ok";
                              return (
                                <div className="doc-row" key={docType}>
                                  <div className={`check-icon ${isOk ? "ok" : "missing"}`}>
                                    {isOk ? "✓" : "✗"}
                                  </div>
                                  <div className="doc-name">{docType}</div>
                                  {isOk && docInfo.expiry && (
                                    <div className="doc-expiry">exp {docInfo.expiry}</div>
                                  )}
                                  {isOk && docInfo.filename && (
                                    <div className="doc-expiry" style={{ color: "var(--green)" }}>
                                      {docInfo.filename}
                                    </div>
                                  )}
                                  <span className={`pill ${isOk ? "green" : "red"}`} style={{ fontSize: 10 }}>
                                    {isOk ? "ready" : "missing"}
                                  </span>
                                  <input
                                    type="file"
                                    accept=".pdf,.doc,.docx,.jpg,.png"
                                    style={{ display: "none" }}
                                    ref={el => { docInputRefs.current[inputKey] = el; }}
                                    onChange={e => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      const expiry = expiryRequired
                                        ? prompt(`Expiry date for "${docType}" (YYYY-MM-DD), or leave blank:`) || null
                                        : null;
                                      handleDocUpload(company.id, docType, file, expiry);
                                      e.target.value = "";
                                    }}
                                  />
                                  <button
                                    className="btn btn-ghost"
                                    style={{ padding: "3px 8px", fontSize: 11 }}
                                    disabled={isUploading}
                                    onClick={() => docInputRefs.current[inputKey]?.click()}
                                  >
                                    {isUploading ? "…" : isOk ? "Replace" : "Upload"}
                                  </button>
                                </div>
                              );
                            })}
                          </div>

                          {(company.staff ?? []).length > 0 && (
                            <div>
                              <div className="panel-heading">Key staff</div>
                              {company.staff.map(s => (
                                <div key={s.id ?? s.name} style={{ fontSize: 12, padding: "6px 0", borderBottom: "1px solid #F1EFE8" }}>
                                  <span style={{ fontWeight: 600 }}>{s.name}</span>
                                  <span style={{ color: "var(--muted)" }}> — {s.role} · {s.experience}</span>
                                  {s.isoCertified && <span className="pill green" style={{ marginLeft: 8, fontSize: 10 }}>ISO</span>}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* NEW PROPOSAL WIZARD */}
          {view === "new" && (
            <div style={{ overflow: "auto", flex: 1 }}>
              <div className="wizard">
                <div className="wizard-title">New proposal</div>
                <div className="wizard-sub">Upload the RFP, pick a company, and let TenderCraft draft it.</div>
                <div className="step-row">
                  {[1,2,3,4].map(n => (
                    <div key={n} className={`step-pip ${rfpStep > n ? "done" : rfpStep === n ? "active" : ""}`} />
                  ))}
                </div>

                {/* step 1 — upload */}
                {rfpStep === 1 && (
                  <>
                    {parseError && <div className="error-banner">{parseError}</div>}
                    <div
                      className="upload-zone"
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add("dragover"); }}
                      onDragLeave={e => e.currentTarget.classList.remove("dragover")}
                      onDrop={e => {
                        e.preventDefault();
                        e.currentTarget.classList.remove("dragover");
                        const file = e.dataTransfer.files?.[0];
                        if (file) {
                          const dt = new DataTransfer();
                          dt.items.add(file);
                          fileInputRef.current.files = dt.files;
                          handleFileChange({ target: { files: dt.files } });
                        }
                      }}
                    >
                      <div className="upload-zone-icon">📄</div>
                      <div className="upload-zone-label">Upload the RFP document</div>
                      <div className="upload-zone-sub">Click or drag and drop · PDF up to 50 MB</div>
                    </div>
                    <input
                      type="file"
                      accept=".pdf"
                      ref={fileInputRef}
                      style={{ display: "none" }}
                      onChange={handleFileChange}
                    />
                  </>
                )}

                {/* step 2 — parsing */}
                {rfpStep === 2 && (
                  <div className="parsing-anim">
                    <div className="parsing-spinner" />
                    <div className="parsing-text">Parsing RFP — extracting TOR, criteria, forms list…</div>
                  </div>
                )}

                {/* step 3 — preview */}
                {rfpStep === 3 && rfp && (
                  <>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                      <span className="pill green">✓ RFP parsed</span>
                      <span style={{ fontSize: 12, color: "var(--muted)" }}>
                        {rfp.mandatoryDocs?.length ?? 0} mandatory items ·{" "}
                        {rfp.technicalCriteria?.length ?? 0} eval criteria ·{" "}
                        {rfp.requiredForms?.length ?? 0} required forms
                      </span>
                    </div>
                    <div className="rfp-preview">
                      <div className="rfp-preview-title">Extracted from RFP</div>
                      {[
                        ["Entity",        rfp.entity],
                        ["Tender no.",    rfp.tenderNo],
                        ["Assignment",    rfp.title],
                        ["Deadline",      rfp.deadline],
                        ["Contract type", rfp.contractType],
                        ["Method",        rfp.selectionMethod],
                        ["Scope",         rfp.geographicalScope],
                        ["Duration",      rfp.duration],
                        ["Passing score", rfp.passingScore != null ? `${rfp.passingScore}/100` : null],
                      ].filter(([,v]) => v).map(([k, v]) => (
                        <div className="rfp-row" key={k}>
                          <span className="rfp-row-key">{k}</span>
                          <span className="rfp-row-val">{v}</span>
                        </div>
                      ))}
                    </div>
                    {rfp.technicalCriteria?.length > 0 && (
                      <>
                        <div style={{ marginBottom: 12, fontSize: 13, fontWeight: 600 }}>Technical criteria</div>
                        <table className="criteria-table" style={{ marginBottom: 20 }}>
                          <thead><tr><th>Criterion</th><th>Marks</th></tr></thead>
                          <tbody>
                            {rfp.technicalCriteria.map((c, i) => (
                              <tr key={i}>
                                <td>{c.label}</td>
                                <td><span className="marks-badge">{c.marks}</span></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}
                    <button className="btn btn-primary" style={{ width: "100%" }} onClick={() => setRfpStep(4)}>
                      Continue → select company
                    </button>
                  </>
                )}

                {/* step 4 — company */}
                {rfpStep === 4 && (
                  <>
                    <div style={{ marginBottom: 14, fontSize: 13, fontWeight: 600 }}>Which company is bidding?</div>
                    {companies.length === 0 && (
                      <div style={{ color: "var(--muted)", fontSize: 13, marginBottom: 16 }}>
                        No companies in vault.{" "}
                        <button
                          className="btn btn-outline"
                          style={{ padding: "4px 10px" }}
                          onClick={() => { setView("vault"); openAddCompany(); }}
                        >
                          Add one now
                        </button>
                      </div>
                    )}
                    {companies.map(c => (
                      <div
                        key={c.id}
                        className={`company-card ${activeCompany?.id === c.id ? "selected" : ""}`}
                        onClick={() => selectCompany(c)}
                      >
                        <div className="company-card-name">{c.name}</div>
                        <div className="company-card-meta">Reg: {c.regNo} · KRA: {c.kraPIN}</div>
                        <div className="company-card-meta">
                          {c.staff?.length ?? 0} staff · {c.pastWork?.length ?? 0} past assignments
                        </div>
                        <div className="company-tags">
                          {(c.sectors ?? []).map(s => <span className="tag" key={s}>{s}</span>)}
                        </div>
                      </div>
                    ))}
                    {activeCompany && (
                      <div style={{ marginTop: 16 }}>
                        <div style={{ marginBottom: 10, fontSize: 13, fontWeight: 600 }}>Compliance pre-check</div>
                        {complianceItems.map((item, i) => (
                          <div className="checklist-item" key={i}>
                            <div className={`check-icon ${item.status === "ok" ? "ok" : item.status === "expiring" ? "warn" : "missing"}`}>
                              {item.status === "ok" ? "✓" : "!"}
                            </div>
                            <span style={{ color: item.status === "missing" || item.status === "expired" ? "var(--red)" : item.status === "expiring" ? "var(--amber)" : "inherit" }}>
                              {item.label}
                              {item.status === "expiring" && ` (expires in ${item.daysLeft}d)`}
                            </span>
                          </div>
                        ))}
                        <div style={{ marginTop: 16 }}>
                          <button className="btn btn-primary" style={{ width: "100%" }} onClick={generateAll}>
                            Generate proposal ({compliantCount}/{complianceItems.length} docs ready)
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* WORKSPACE */}
          {view === "workspace" && rfp && (
            <>
              <div className="topbar">
                <div>
                  <div className="topbar-title">{rfp.title}</div>
                  <div className="topbar-meta">{rfp.entity} · {rfp.tenderNo}</div>
                </div>
                <div className="topbar-spacer" />
                {rfp.deadline && <span className="pill blue">Due {rfp.deadline}</span>}
                <span className="pill amber">{approvedCount}/{SECTION_DEFS.length} approved</span>
              </div>

              <div className="tabs">
                {["proposal", "rfp", "team"].map(t => (
                  <div key={t} className={`tab ${activeTab === t ? "active" : ""}`} onClick={() => setActiveTab(t)}>
                    {t === "proposal" ? "Proposal sections" : t === "rfp" ? "RFP summary" : "Team & vault"}
                  </div>
                ))}
              </div>

              <div className="workspace">
                <div className="proposal-area">
                  {/* proposal tab */}
                  {activeTab === "proposal" && SECTION_DEFS.map(sec => {
                    const isOpen      = openSection === sec.id;
                    const status      = sectionStatus[sec.id];
                    const content     = sections[sec.id];
                    const isGenerating = generatingSections.has(sec.id);
                    const error       = sectionErrors[sec.id];
                    const sc          = SOURCE_COLORS[sec.source];
                    const isManual    = sec.source === "manual";
                    return (
                      <div className="section-card" key={sec.id}>
                        <div className="section-header" onClick={() => setOpenSection(isOpen ? null : sec.id)}>
                          <span className="section-label">{sec.label}</span>
                          <span className="section-source" style={{ background: sc.bg, color: sc.text }}>{sc.label}</span>
                          {isGenerating && <span className="section-status" style={{ color: "var(--blue)" }}>Generating…</span>}
                          {!isGenerating && status === "approved" && <span className="section-status status-approved">✓ Approved</span>}
                          {!isGenerating && status === "draft"    && <span className="section-status status-draft">Draft</span>}
                          {!isGenerating && !status && content    && <span className="section-status status-draft">Draft</span>}
                          {!isGenerating && !status && !content   && <span className="section-status status-pending">Pending</span>}
                          <span className={`section-chevron ${isOpen ? "open" : ""}`}>▼</span>
                        </div>
                        {isOpen && (
                          <div className="section-body">
                            {error && <div className="error-banner">{error}</div>}
                            {isGenerating ? (
                              <div className="section-generating">
                                <div className="pulse-dot" style={{ width: 8, height: 8 }} />
                                AI is drafting this section…
                              </div>
                            ) : isManual ? (
                              <>
                                {editingSection === sec.id ? (
                                  <>
                                    <textarea
                                      className="textarea-edit"
                                      value={editContent}
                                      onChange={e => setEditContent(e.target.value)}
                                      placeholder="Enter financial details manually…"
                                    />
                                    <div className="section-actions">
                                      <button className="btn btn-green" onClick={() => saveEdit(sec.id)}>Save &amp; approve</button>
                                      <button className="btn btn-ghost" onClick={() => setEditingSection(null)}>Cancel</button>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <div className="section-content">{content || "(Manual — enter financial details)"}</div>
                                    <div className="section-actions">
                                      {content && status !== "approved" && (
                                        <button className="btn btn-green" onClick={() => approveSection(sec.id)}>✓ Approve</button>
                                      )}
                                      <button className="btn btn-outline" onClick={() => startEdit(sec.id)}>
                                        {content ? "Edit" : "Enter details"}
                                      </button>
                                    </div>
                                  </>
                                )}
                              </>
                            ) : editingSection === sec.id ? (
                              <>
                                <textarea
                                  className="textarea-edit"
                                  value={editContent}
                                  onChange={e => setEditContent(e.target.value)}
                                />
                                <div className="section-actions">
                                  <button className="btn btn-green" onClick={() => saveEdit(sec.id)}>Save &amp; approve</button>
                                  <button className="btn btn-ghost" onClick={() => setEditingSection(null)}>Cancel</button>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="section-content">{content || "(No content yet — click Generate)"}</div>
                                <div className="section-actions">
                                  {content && status !== "approved" && (
                                    <button className="btn btn-green" onClick={() => approveSection(sec.id)}>✓ Approve</button>
                                  )}
                                  {content && (
                                    <button className="btn btn-outline" onClick={() => startEdit(sec.id)}>Edit</button>
                                  )}
                                  {content && (
                                    <button
                                      className="btn btn-ghost"
                                      disabled={isGenerating}
                                      onClick={() => doGenerate(sec.id)}
                                    >
                                      ↺ Regenerate
                                    </button>
                                  )}
                                  {!content && (
                                    <button
                                      className="btn btn-primary"
                                      disabled={isGenerating}
                                      onClick={() => doGenerate(sec.id)}
                                    >
                                      Generate
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* rfp tab */}
                  {activeTab === "rfp" && (
                    <div>
                      <div className="rfp-preview" style={{ marginBottom: 16 }}>
                        <div className="rfp-preview-title">Tender details</div>
                        {[
                          ["Entity",        rfp.entity],
                          ["Tender no.",    rfp.tenderNo],
                          ["Assignment",    rfp.title],
                          ["Deadline",      rfp.deadline],
                          ["Contract",      rfp.contractType],
                          ["Method",        rfp.selectionMethod],
                          ["Scope",         rfp.geographicalScope],
                          ["Duration",      rfp.duration],
                        ].filter(([,v]) => v).map(([k, v]) => (
                          <div className="rfp-row" key={k}>
                            <span className="rfp-row-key">{k}</span>
                            <span className="rfp-row-val">{v}</span>
                          </div>
                        ))}
                      </div>
                      {rfp.specificObjectives?.length > 0 && (
                        <>
                          <div style={{ marginBottom: 10, fontSize: 13, fontWeight: 600 }}>Specific objectives</div>
                          {rfp.specificObjectives.map((o, i) => (
                            <div key={i} style={{ fontSize: 12, padding: "5px 0", borderBottom: "1px solid #F1EFE8", color: "#2E2C2A" }}>
                              {i + 1}. {o}
                            </div>
                          ))}
                        </>
                      )}
                      {rfp.technicalCriteria?.length > 0 && (
                        <>
                          <div style={{ marginTop: 16, marginBottom: 10, fontSize: 13, fontWeight: 600 }}>Evaluation criteria</div>
                          <table className="criteria-table">
                            <thead><tr><th>Criterion</th><th>Marks</th></tr></thead>
                            <tbody>
                              {rfp.technicalCriteria.map((c, i) => (
                                <tr key={i}><td>{c.label}</td><td><span className="marks-badge">{c.marks}</span></td></tr>
                              ))}
                            </tbody>
                          </table>
                        </>
                      )}
                    </div>
                  )}

                  {/* team tab */}
                  {activeTab === "team" && activeCompany && (
                    <div>
                      <div style={{ marginBottom: 12, fontSize: 13, fontWeight: 600 }}>{activeCompany.name}</div>
                      <div className="rfp-preview" style={{ marginBottom: 16 }}>
                        {[
                          ["Registration", activeCompany.regNo],
                          ["KRA PIN",      activeCompany.kraPIN],
                          ["Director",     activeCompany.director],
                          ["Phone",        activeCompany.phone],
                          ["Email",        activeCompany.email],
                        ].filter(([,v]) => v).map(([k, v]) => (
                          <div className="rfp-row" key={k}>
                            <span className="rfp-row-key">{k}</span>
                            <span className="rfp-row-val">{v}</span>
                          </div>
                        ))}
                      </div>
                      {activeCompany.staff?.length > 0 && (
                        <>
                          <div style={{ marginBottom: 10, fontSize: 13, fontWeight: 600 }}>Key staff</div>
                          {activeCompany.staff.map((s, i) => (
                            <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, padding: "12px 14px", marginBottom: 8, fontSize: 12 }}>
                              <div style={{ fontWeight: 600, marginBottom: 3 }}>{s.name} — {s.role}</div>
                              <div style={{ color: "var(--muted)" }}>
                                {s.education?.[0]?.degree} · {s.experience}
                              </div>
                              {s.isoCertified && <span className="pill green" style={{ marginTop: 6 }}>ISO 9001:2015</span>}
                            </div>
                          ))}
                        </>
                      )}
                      {activeCompany.pastWork?.length > 0 && (
                        <>
                          <div style={{ marginTop: 16, marginBottom: 10, fontSize: 13, fontWeight: 600 }}>Past assignments</div>
                          {activeCompany.pastWork.map((p, i) => (
                            <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 14px", marginBottom: 8, fontSize: 12 }}>
                              <div style={{ fontWeight: 500 }}>{p.title}</div>
                              <div style={{ color: "var(--muted)", marginTop: 2 }}>{p.client} · {p.year}</div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* compliance panel */}
                <div className="compliance-panel">
                  <div className="panel-heading">Compliance checklist</div>
                  {complianceItems.length > 0 ? (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                        <span style={{ fontSize: 12, color: "var(--muted)" }}>{compliantCount}/{complianceItems.length} ready</span>
                        <span style={{ fontSize: 13, fontWeight: 600, color: compliancePct === 100 ? "var(--green)" : "var(--amber)" }}>{compliancePct}%</span>
                      </div>
                      <div className="progress-bar-wrap">
                        <div className={`progress-bar-fill ${compliancePct === 100 ? "green" : "amber"}`} style={{ width: `${compliancePct}%` }} />
                      </div>
                      <div style={{ marginTop: 16 }}>
                        {complianceItems.map((item, i) => (
                          <div className="checklist-item" key={i}>
                            <div className={`check-icon ${item.status === "ok" ? "ok" : item.status === "expiring" ? "warn" : "missing"}`}>
                              {item.status === "ok" ? "✓" : item.status === "expiring" ? "!" : "✗"}
                            </div>
                            <span style={{ fontSize: 11, color: item.status === "ok" ? "var(--muted)" : item.status === "expiring" ? "var(--amber)" : "var(--red)", lineHeight: 1.4 }}>
                              {item.label}
                              {item.status === "expiring" && ` (${item.daysLeft}d)`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>No mandatory docs extracted from RFP.</div>
                  )}

                  <div style={{ marginTop: 20 }}>
                    <div className="panel-heading">Section progress</div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                      <span style={{ fontSize: 12, color: "var(--muted)" }}>{approvedCount}/{SECTION_DEFS.length} approved</span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--blue)" }}>
                        {Math.round((approvedCount / SECTION_DEFS.length) * 100)}%
                      </span>
                    </div>
                    <div className="progress-bar-wrap">
                      <div className="progress-bar-fill" style={{ width: `${Math.round((approvedCount / SECTION_DEFS.length) * 100)}%`, background: "var(--blue)" }} />
                    </div>
                    <div style={{ marginTop: 12 }}>
                      {SECTION_DEFS.map(sec => {
                        const st = sectionStatus[sec.id];
                        const generating = generatingSections.has(sec.id);
                        return (
                          <div key={sec.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderBottom: "1px solid #F1EFE8" }}>
                            <div className={`check-icon ${st === "approved" ? "ok" : generating ? "warn" : sections[sec.id] ? "warn" : "missing"}`} style={{ fontSize: 8 }}>
                              {st === "approved" ? "✓" : generating ? "…" : sections[sec.id] ? "~" : "○"}
                            </div>
                            <span style={{ fontSize: 11, color: "var(--muted)", lineHeight: 1.4 }}>
                              {sec.label.split("—")[0].trim()}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ADD / EDIT COMPANY MODAL */}
      {showCompanyModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCompanyModal(false)}>
          <div className="modal">
            <div className="modal-title">{editCompany.id && companies.some(c => c.id === editCompany.id) ? "Edit company" : "Add company"}</div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Company ID *</label>
                <input
                  className="form-input"
                  placeholder="e.g. fisacom"
                  value={editCompany.id}
                  onChange={e => setEditCompany(p => ({ ...p, id: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Company name *</label>
                <input
                  className="form-input"
                  placeholder="Fisacom Capital Ltd"
                  value={editCompany.name}
                  onChange={e => setEditCompany(p => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Registration no.</label>
                <input className="form-input" value={editCompany.regNo ?? ""} onChange={e => setEditCompany(p => ({ ...p, regNo: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">KRA PIN</label>
                <input className="form-input" value={editCompany.kraPIN ?? ""} onChange={e => setEditCompany(p => ({ ...p, kraPIN: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Director</label>
                <input className="form-input" value={editCompany.director ?? ""} onChange={e => setEditCompany(p => ({ ...p, director: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Authorized signatory</label>
                <input className="form-input" value={editCompany.authorizedSignatory ?? ""} onChange={e => setEditCompany(p => ({ ...p, authorizedSignatory: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Signatory title</label>
                <input className="form-input" value={editCompany.signatoryTitle ?? ""} onChange={e => setEditCompany(p => ({ ...p, signatoryTitle: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-input" value={editCompany.phone ?? ""} onChange={e => setEditCompany(p => ({ ...p, phone: e.target.value }))} />
              </div>
              <div className="form-group full">
                <label className="form-label">Email</label>
                <input className="form-input" value={editCompany.email ?? ""} onChange={e => setEditCompany(p => ({ ...p, email: e.target.value }))} />
              </div>
              <div className="form-group full">
                <label className="form-label">Postal address</label>
                <input className="form-input" value={editCompany.postalAddress ?? ""} onChange={e => setEditCompany(p => ({ ...p, postalAddress: e.target.value }))} />
              </div>
              <div className="form-group full">
                <label className="form-label">Sectors (comma-separated)</label>
                <input
                  className="form-input"
                  placeholder="Research, M&E, Surveys"
                  value={(editCompany.sectors ?? []).join(", ")}
                  onChange={e => setEditCompany(p => ({ ...p, sectors: e.target.value.split(",").map(s => s.trim()).filter(Boolean) }))}
                />
              </div>
              <div className="form-group full">
                <label className="form-label">Mission</label>
                <input className="form-input" value={editCompany.mission ?? ""} onChange={e => setEditCompany(p => ({ ...p, mission: e.target.value }))} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setShowCompanyModal(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                disabled={savingCompany || !editCompany.id || !editCompany.name}
                onClick={handleSaveCompany}
              >
                {savingCompany ? "Saving…" : "Save company"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
