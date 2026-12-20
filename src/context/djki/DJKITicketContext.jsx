import { createContext, useContext, useState, useCallback } from "react";

const DJKITicketContext = createContext(null);

const escLabel = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Samakan ke ejaan opsi yang dipakai di record Sheets (dropdown manual)
function normStatus(value) {
  const v = (value || "").trim();
  if (!v || v === "-") return "-";
  const k = v.toLowerCase().replace(/[\s_-]+/g, "");
  if (k.includes("progress")) return "Inprogress";
  if (k.includes("closed") || k.includes("close")) return "Closed";
  if (k.includes("pending")) return "Pending";
  if (k.includes("open")) return "Open";
  return v;
}

function normAction(value) {
  const v = (value || "").trim();
  const low = v.toLowerCase();
  if (low.includes("block") && low.includes("stellar")) return "Block Manual Stellar";
  if (low.includes("soar")) return "SOAR Action";
  return v || "-";
}

// Category / Severity & Event Status tinggal pilih dari opsi yang ada di record
const SEVERITY_OPTIONS = ["High", "Medium", "Low", "Critical"];
function normSeverity(value) {
  const v = (value || "").trim();
  if (!v || v === "-") return "-";
  return SEVERITY_OPTIONS.find((opt) => opt.toLowerCase() === v.toLowerCase()) || v;
}

// ── helpers untuk format teks ticket ─────────────────────────────────────────

function get(raw, labels, fallback = "-") {
  const list = Array.isArray(labels) ? labels : [labels];
  for (const label of list) {
    const re = new RegExp(`(?:^|\\n)\\s*${escLabel(label)}\\s*:\\s*([^\\n]+)`, "i");
    const m = raw.match(re);
    if (m && m[1].trim()) return m[1].trim();
  }
  return fallback;
}

// Label + nilai bisa multi-baris. App / Log Source / Request URI sengaja
// jadi boundary walau tanpa ":" supaya tidak tersedot field sebelumnya.
function getBlock(raw, labels, fallback = "-") {
  const list = Array.isArray(labels) ? labels : [labels];
  const boundary = "(?:={3,}|App\\b|Log\\s+Source\\b|File\\s+Path\\b|File\\s+name\\b|SHA\\s*256\\b|Request\\s+URI|[A-Za-z][A-Za-z0-9 .()\\/_-]{2,}\\s*:)";
  for (const label of list) {
    const re = new RegExp(
      `(?:^|\\n)\\s*${escLabel(label)}\\s*:?\\s*([\\s\\S]*?)(?=\\n\\s*${boundary}|$)`,
      "i"
    );
    const m = raw.match(re);
    if (!m) continue;
    const lines = m[1].split("\n").map((s) => s.trim()).filter(Boolean);
    if (lines.length) return lines.join("\n");
  }
  return fallback;
}

function collectIPs(block) {
  const ips = block.match(/\d{1,3}(?:\.\d{1,3}){3}/g);
  return ips && ips.length ? ips.join("\n") : "-";
}

function collectLocs(block) {
  const out = [];
  for (const line of block.split("\n")) {
    const m = line.match(/\(([^)]+)\)/);
    if (m) out.push(m[1].trim());
  }
  return out.length ? out.join("\n") : "-";
}

const TIME_RE = /(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/;

function toClock(v) {
  const m = (v || "").match(TIME_RE);
  if (m) return m[2].split(":").slice(0, 2).join(":");
  const c = (v || "").match(/\b(\d{1,2}:\d{2})\b/);
  return c ? c[1] : "-";
}

function toMs(d, t) {
  const m = `${d} ${t}`.match(TIME_RE);
  if (!m) return null;
  const [hh, mm] = m[2].split(":");
  const dt = new Date(`${m[1]}T${hh.padStart(2, "0")}:${mm.padStart(2, "0")}:00`);
  return isNaN(dt.getTime()) ? null : dt.getTime();
}

function dur(fromMs, untilMs) {
  if (fromMs === null || untilMs === null || untilMs < fromMs) return "-";
  const diff = Math.round((untilMs - fromMs) / 60000);
  return `${Math.floor(diff / 60)} Jam ${diff % 60} Menit`;
}

const NOTE_FIELDS = [
  "App",
  "State",
  "Log Source",
  "URL",
  "Request URI",
  "Response Code",
  "Request Method",
  "Response Content Type",
  "User Agent",
  "Malicious Activity",
  "File Path",
  "File name",
  "SHA256",
  "SHA 256",
  "SHA 1",
  "MD5",
  "Destination Mac",
  "Source Mac",
  "Source Host",
  "Source ASN",
  "File Size",
  "Transfer Direction",
  "File ID",
  "Detection Score",
  "Scan Result",
  "Process Name",
  "Domain List",
  "Source Reputation",
  "Computer Name",
  "Event ID",
  "Logon Type",
  "Event Outcome",
];

function buildNoted(raw) {
  return NOTE_FIELDS
    .map((label) => {
      const v = getBlock(raw, label);
      return v === "-" ? "" : `${label} :\n${v}`;
    })
    .filter(Boolean)
    .join("\n\n") || "-";
}

// ── parser format teks ticket ────────────────────────────────────────────────

function parseNarrative(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();

  // ===== EVENT =====
  const alarmsName = get(raw, ["Sec. Event", "Security Event", "Alarms Name"]);
  const signature  = getBlock(raw, ["Signature", "IDS/IPS Signature", "IDS Signature"]);
  const createdBy  = "-"; // manual di Sheets
  const caseId     = get(raw, ["Case ID", "Ticket ID", "No. Tiket", "Case ID Tiket"]);

  // ===== EVENT TIME =====
  const detection = get(raw, ["Waktu Deteksi", "Detection Time", "Event Datetime"]);
  let eventDate = "-", eventTime = "-";
  const dm = detection.match(TIME_RE);
  if (dm) {
    eventDate = dm[1];
    eventTime = dm[2].split(":").slice(0, 2).join(":");
  }

  // ===== TICKET DATE & TIME =====
  const ticketRaw = get(raw, [
    "Ticket Date & Time", "Ticket DateTime", "Ticket Datetime",
    "Waktu Tiket", "Tanggal Tiket",
  ]);
  let ticketDate = "-", ticketTime = "-";
  const tm = ticketRaw.match(TIME_RE);
  if (tm) {
    ticketDate = tm[1];
    ticketTime = tm[2].split(":").slice(0, 2).join(":");
  }

  // ===== SOC RESPONSE TIME =====
  let socResponseTime = get(raw, ["SOC Response Time"]);
  if (socResponseTime === "-") {
    socResponseTime = dur(toMs(eventDate, eventTime), toMs(ticketDate, ticketTime));
  }

  // ===== TIME RESOLUTION =====
  let timeResolutionTime = toClock(get(raw, ["Time Resolution", "Resolution Time"]));
  let timeResolutionDuration = get(raw, ["Time Resolution Duration", "Resolution Duration"]);
  if (timeResolutionDuration === "-") {
    timeResolutionDuration = dur(
      toMs(ticketDate, ticketTime),
      toMs(ticketDate, timeResolutionTime)
    );
  }

  // ===== SEVERITY / STATUS / ACTION =====
  const severity = normSeverity(get(raw, ["Severity", "Category", "Kategori"]));
  const eventStatus = normStatus(get(raw, ["Status Event", "Event Status", "Status"]));
  const action = normAction(get(raw, ["Action", "Noted"]));

  // ===== NETWORK =====
  const srcBlock = getBlock(raw, "Source IP");
  const dstBlock = getBlock(raw, "Destination IP");
  const ipSource      = collectIPs(srcBlock);
  const ipDestination = collectIPs(dstBlock);

  const srcLoc = collectLocs(srcBlock);
  const dstLoc = collectLocs(dstBlock);
  const countryCodeIpSource =
    srcLoc !== "-" ? srcLoc : getBlock(raw, ["Source Country", "Country Code IP Source"]);
  const countryCodeIpDestination =
    dstLoc !== "-" ? dstLoc : getBlock(raw, ["Destination Country", "Country Code IP Destination"]);

  const destinationPort = getBlock(raw, ["Destination Port", "Dst Port"]);
  const destinationHost = getBlock(raw, "Destination Host");

  // ===== THREAT / KILL CHAIN =====
  const threatCategoryRaw = get(raw, ["Threat Category"]);
  const threatCategory = threatCategoryRaw !== "-" ? threatCategoryRaw : "External";
  const stage     = get(raw, "Stage");
  const tactic    = get(raw, "Tactic");
  const technique = get(raw, "Technique");

  // ===== NOTED (hanya field yang TIDAK ada di header record) =====
  // Action, Destination Host, Signature, dll. adalah header → tidak masuk.
  // Deskripsi Event & Mitigasi juga sengaja tidak masuk.
  const noted = buildNoted(raw);

  return {
    alarmsName, signature, createdBy, caseId,
    eventDate, eventTime, ticketDate, ticketTime,
    socResponseTime, timeResolutionTime, timeResolutionDuration,
    severity, eventStatus, action,
    ipSource, countryCodeIpSource, noted,
    ipDestination, countryCodeIpDestination, destinationPort, destinationHost,
    threatCategory, stage, tactic, technique,
  };
}

// ── parser format record Sheets (TSV/CSV, 25 kolom) ──────────────────────────

function splitDelimited(text, delimiter) {
  const rows = [];
  let row = [], cur = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; }
        else quoted = false;
      } else cur += c;
      continue;
    }
    if (c === '"') { quoted = true; continue; }
    if (c === delimiter) { row.push(cur); cur = ""; continue; }
    if (c === "\n") {
      row.push(cur);
      if (row.some((x) => x.trim())) rows.push(row);
      row = []; cur = "";
      continue;
    }
    cur += c;
  }
  if (cur || row.length) {
    row.push(cur);
    if (row.some((x) => x.trim())) rows.push(row);
  }
  return rows;
}

function normNotedFromRecord(v) {
  let s = (v || "").replace(/\r/g, "").trim();
  if (!s || s === "-") return "-";
  // Samakan dengan format note tenant lain: "Label :" di atas, nilai di bawah
  s = s.replace(/^(App|Log Source)\s*$/gm, "$1 :");
  return s;
}

function parseRecordRows(raw) {
  const first = (raw.split("\n")[0] || "").trim();
  const delimiter = (first.match(/\t/g) || []).length >= 5 ? "\t" : ",";
  const rows = splitDelimited(raw.replace(/\r/g, ""), delimiter)
    .filter((r) => r.length >= 20 && !/^Alarms Name/i.test((r[0] || "").trim()));

  return rows.map((c) => {
    const cell = (i) => (c[i] ?? "").replace(/\r/g, "").trim() || "-";
    const eventDate = cell(4), eventTime = toClock(cell(5));
    const ticketDate = cell(6), ticketTime = toClock(cell(7));
    const timeResolutionTime = toClock(cell(9));

    return {
      alarmsName: cell(0),
      signature: cell(1),
      createdBy: "-", // manual di Sheets, walau record mengisi nama
      caseId: cell(3),
      eventDate,
      eventTime,
      ticketDate,
      ticketTime,
      socResponseTime: cell(8) !== "-" ? cell(8) : dur(toMs(eventDate, eventTime), toMs(ticketDate, ticketTime)),
      timeResolutionTime,
      timeResolutionDuration: cell(10) !== "-" ? cell(10) : dur(toMs(ticketDate, ticketTime), toMs(ticketDate, timeResolutionTime)),
      severity: normSeverity(cell(11)),
      eventStatus: normStatus(cell(12)),
      action: normAction(cell(13)),
      ipSource: cell(14),
      countryCodeIpSource: cell(15),
      noted: normNotedFromRecord(cell(16)),
      ipDestination: cell(17),
      countryCodeIpDestination: cell(18),
      destinationPort: cell(19),
      destinationHost: cell(20),
      threatCategory: cell(21),
      stage: cell(22),
      tactic: cell(23),
      technique: cell(24),
    };
  });
}

function parseTicketDJKI(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();
  const looksLikeRecord = /\t/.test(raw) && /(?:Alarms Name|20\d{6}-\d{3})/.test(raw);
  return looksLikeRecord ? parseRecordRows(raw) : [parseNarrative(raw)];
}

// 25 kolom persis sesuai record DJKI
// (Event Time, Ticket Date & Time, Time Resolution masing-masing 2 sub-kolom)
const COLUMNS = [
  { key: "alarmsName",               label: "Alarms Name" },
  { key: "signature",                label: "Signature" },
  { key: "createdBy",                label: "Created By" },
  { key: "caseId",                   label: "Case ID" },
  { key: "eventDate",                label: "Event Time - Date" },
  { key: "eventTime",                label: "Event Time - Time" },
  { key: "ticketDate",               label: "Ticket Date & Time - Date" },
  { key: "ticketTime",               label: "Ticket Date & Time - Time" },
  { key: "socResponseTime",          label: "SOC Response Time" },
  { key: "timeResolutionTime",       label: "Time Resolution - Time" },
  { key: "timeResolutionDuration",   label: "Time Resolution - Duration" },
  { key: "severity",                 label: "Severity" },
  { key: "eventStatus",              label: "Event Status" },
  { key: "action",                   label: "Action" },
  { key: "ipSource",                 label: "IP Source" },
  { key: "countryCodeIpSource",      label: "Country Code IP Source" },
  { key: "noted",                    label: "Noted" },
  { key: "ipDestination",            label: "IP Destination" },
  { key: "countryCodeIpDestination", label: "Country Code IP Destination" },
  { key: "destinationPort",          label: "Destination Port" },
  { key: "destinationHost",          label: "Destination Host" },
  { key: "threatCategory",           label: "Threat Category" },
  { key: "stage",                    label: "Stage" },
  { key: "tactic",                   label: "Tactic" },
  { key: "technique",                label: "Technique" },
];

export function TicketProvider({ children }) {
  const [tickets, setTickets]   = useState([]);
  const [rawInput, setRawInput] = useState("");
  const [error, setError]       = useState("");

  const addTicket = useCallback((raw) => {
    try {
      const parsed = parseTicketDJKI(raw);
      if (!parsed.length) throw new Error("empty");
      setTickets((prev) => [
        ...prev,
        ...parsed.map((p, i) => ({ ...p, no: prev.length + i + 1 })),
      ]);
      setRawInput("");
      setError("");
    } catch (e) {
      setError("Gagal parse ticket. Pastikan format sudah benar.");
    }
  }, []);

  const removeTicket = useCallback((index) => {
    setTickets((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // Dropdown Severity / Event Status: update value baris tanpa re-parse
  const updateTicket = useCallback((index, key, value) => {
    setTickets((prev) => prev.map((t, i) => (i === index ? { ...t, [key]: value } : t)));
  }, []);

  const clearAll = useCallback(() => { setTickets([]); }, []);

  const exportToCSV = useCallback(() => {
    const header = COLUMNS.map((c) => `"${c.label}"`).join(",");
    const rows = tickets.map((t) =>
      COLUMNS.map((c) => `"${(t[c.key] ?? "-").toString().replace(/\"/g, '""')}"`).join(",")
    );
    const csv = [header, ...rows].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "djki_tickets.csv"; a.click();
    URL.revokeObjectURL(url);
  }, [tickets]);

  return (
    <DJKITicketContext.Provider value={{ tickets, rawInput, setRawInput, error, addTicket, removeTicket, updateTicket, clearAll, exportToCSV, columns: COLUMNS }}>
      {children}
    </DJKITicketContext.Provider>
  );
}

export function useDJKITicket() {
  const ctx = useContext(DJKITicketContext);
  if (!ctx) throw new Error("useDJKITicket must be used inside <TicketProvider>");
  return ctx;
}
