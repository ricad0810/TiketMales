import { createContext, useContext, useState, useCallback } from "react";

const TicketContext = createContext(null);

const escLabel = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Category / Severity & Event Status tinggal pilih dari opsi yang ada di record
const SEVERITY_OPTIONS = ["High", "Medium", "Low", "Critical"];
function normSeverity(value) {
  const v = (value || "").trim();
  if (!v || v === "-") return "-";
  return SEVERITY_OPTIONS.find((opt) => opt.toLowerCase() === v.toLowerCase()) || v;
}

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

function parseTicketText(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();

  // Label + ":" + nilai satu baris
  const get = (labels, fallback = "-") => {
    for (const label of labels) {
      const re = new RegExp(`(?:^|\\n)\\s*${escLabel(label)}\\s*:\\s*([^\\n]+)`, "i");
      const m = raw.match(re);
      if (m && m[1].trim()) return m[1].trim();
    }
    return fallback;
  };

  // Label + nilai bisa multi-baris. "Request URI" sengaja jadi boundary
  // walau tanpa ":" supaya tidak tersedot oleh field URL di atasnya.
  const getBlock = (labels, fallback = "-") => {
    const list = Array.isArray(labels) ? labels : [labels];
    const boundary = "(?:={3,}|App\\b|State\\b|Log\\s+Source\\b|File\\s+Path\\b|Source\\s+Reputation\\b|Malicious\\s+Activity\\b|User\\s+Agent\\b|URL\\b|Request\\s+URI|[A-Za-z][A-Za-z0-9 .()\\/_-]{2,}\\s*:)";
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
  };

  const collectIPs = (block) => {
    const ips = block.match(/\d{1,3}(?:\.\d{1,3}){3}/g);
    return ips && ips.length ? ips.join("\n") : "-";
  };

  const collectLocs = (block) => {
    const out = [];
    for (const line of block.split("\n")) {
      const m = line.match(/\(([^)]+)\)/);
      if (m) out.push(m[1].trim());
    }
    return out.length ? out.join("\n") : "-";
  };

  // ===== EVENT =====
  const alarmsName    = get(["Sec. Event", "Security Event", "Alarms Name"]);
  const idsSignature  = getBlock(["IDS/IPS Signature", "IDS Signature", "Signature"]);
  const stage         = get(["Stage"]);
  const tactic        = get(["Tactic"]);
  const technique     = get(["Technique"]);
  const category      = normSeverity(get(["Category", "Severity", "Risk Category", "Kategori"]));
  const eventStatus   = normStatus(get(["Status Event", "Event Status", "Status", "Status Ticketing"]));
  const logSource     = getBlock(["Log Source"]);

  // ===== DATE / TIME =====
  const detection = get(["Waktu Deteksi", "Detection Time", "Event Datetime"]);
  const ticketDt  = get(["Ticket Datetime", "Waktu Tiket", "Tanggal Tiket"]);

  let eventDate = "-", eventTime = "-", ticketDate = "-", ticketTime = "-";
  const dm = detection.match(TIME_RE);
  if (dm) {
    eventDate = dm[1];
    eventTime = dm[2].split(":").slice(0, 2).join(":");
  }
  const tm = ticketDt.match(TIME_RE);
  if (tm) {
    ticketDate = tm[1];
    ticketTime = tm[2].split(":").slice(0, 2).join(":");
  } else {
    ticketDate = get(["Ticket Date"]);
    ticketTime = get(["Ticket Time"]);
  }

  const toMs = (d, t) => {
    const m = `${d} ${t}`.match(TIME_RE);
    if (!m) return null;
    const [hh, mm] = m[2].split(":");
    const dt = new Date(`${m[1]}T${hh.padStart(2, "0")}:${mm.padStart(2, "0")}:00`);
    return isNaN(dt.getTime()) ? null : dt.getTime();
  };
  const a = toMs(eventDate, eventTime);
  const b = toMs(ticketDate, ticketTime);
  let socResponseTime = get(["SOC Response Time"]);
  if (socResponseTime === "-" && a !== null && b !== null && b >= a) {
    const diff = Math.round((b - a) / 60000);
    socResponseTime = `${Math.floor(diff / 60)} Jam ${diff % 60} Menit`;
  }

  // ===== NETWORK / FILE =====
  const srcBlock = getBlock(["Source IP"]);
  const dstBlock = getBlock(["Destination IP"]);

  const ipSource      = collectIPs(srcBlock);
  const ipDestination = collectIPs(dstBlock);

  const srcLoc = collectLocs(srcBlock);
  const dstLoc = collectLocs(dstBlock);
  const countryCodeIpSource =
    srcLoc !== "-" ? srcLoc : getBlock(["Source Country", "Country Code IP Source"]);
  const countryCodeIpDestination =
    dstLoc !== "-" ? dstLoc : getBlock(["Destination Country", "Country Code IP Destination"]);

  const portDestination = getBlock(["Port Destination", "Destination Port", "Dst Port"]);
  const filePath = get(["File Path"]);
  const fileName = get(["File Name", "File name (Malware)"]);
  const sha256   = get(["SHA 256", "SHA256"]);
  const sha1     = get(["SHA 1", "SHA1"]);
  const md5      = get(["MD5"]);

  // ===== NOTE (hanya field yang TIDAK ada di header record) =====
  // Deskripsi Event & Mitigasi sengaja tidak masuk.
  const noteFields = [
    "Malicious Activity",
    "Source Reputation",
    "State",
    "App",
    "User Agent",
    "URL",
    "Request URI",
    "Source Port",
    "Destination Host",
    "Destination Mac",
    "Source Mac",
    "Source Host",
    "Source ASN",
    "Response Code",
    "Request Method",
    "Response Content Type",
    "File Size",
    "Transfer Direction",
    "File ID",
    "Detection Score",
    "Scan Result",
    "Process Name",
    "Domain List",
    "Computer Name",
    "Event ID",
    "Logon Type",
    "Event Outcome",
  ];
  const noted = noteFields
    .map((label) => {
      const v = getBlock(label);
      return v === "-" ? "" : `${label} :\n${v}`;
    })
    .filter(Boolean)
    .join("\n\n") || "-";

  // Created By sengaja kosong supaya diisi manual di Sheets
  const createdBy = "-";

  return {
    alarmsName,
    idsSignature,
    createdBy,
    eventDate,
    eventTime,
    ticketDate,
    ticketTime,
    socResponseTime,
    stage,
    tactic,
    technique,
    logSource,
    ipSource,
    countryCodeIpSource,
    noted,
    ipDestination,
    countryCodeIpDestination,
    portDestination,
    filePath,
    fileName,
    sha256,
    sha1,
    md5,
    category,
    eventStatus: normStatus(eventStatus),
  };
}

// ── parser format record Sheets (TSV/CSV, 26 kolom) ──────────────────────────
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
  s = s.replace(
    /^(App|Log Source|Source Reputation|Malicious Activity|State|URL|User Agent|Request URI|Source Port)\s*$/gm,
    "$1 :"
  );
  return s;
}

function parseRecordRows(raw) {
  const first = (raw.split("\n")[0] || "").trim();
  const delimiter = (first.match(/\t/g) || []).length >= 5 ? "\t" : ",";
  const rows = splitDelimited(raw.replace(/\r/g, ""), delimiter).filter((r) => {
    const first = (r[0] || "").trim();
    // Buang baris header utama & baris sub-header (SHA 256 / SHA 1 / MD5)
    return r.length >= 25 && first !== "" && !/^(No|Alarms Name|SHA\s*256)$/i.test(first);
  });

  return rows.map((c) => {
    const cell = (i) => (c[i] ?? "").replace(/\r/g, "").trim() || "-";
    const eventDate = cell(4), eventTime = toClock(cell(5));
    const ticketDate = cell(6), ticketTime = toClock(cell(7));
    return {
      alarmsName: cell(1),
      idsSignature: cell(2),
      createdBy: "-", // manual di Sheets, walau record mengisi nama
      eventDate,
      eventTime,
      ticketDate,
      ticketTime,
      socResponseTime: cell(8) !== "-" ? cell(8) : dur(toMs(eventDate, eventTime), toMs(ticketDate, ticketTime)),
      stage: cell(9),
      tactic: cell(10),
      technique: cell(11),
      logSource: cell(12),
      ipSource: cell(13),
      countryCodeIpSource: cell(14),
      noted: normNotedFromRecord(cell(15)),
      ipDestination: cell(16),
      countryCodeIpDestination: cell(17),
      portDestination: cell(18),
      filePath: cell(19),
      fileName: cell(20),
      sha256: cell(21),
      sha1: cell(22),
      md5: cell(23),
      category: normSeverity(cell(24)),
      eventStatus: normStatus(cell(25)),
    };
  });
}

function parseTicketRI(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();
  const looksLikeRecord = /\t/.test(raw) && /(?:Alarms Name|File Hash)/.test(raw);
  return looksLikeRecord ? parseRecordRows(raw) : [parseTicketText(raw)];
}

// 26 kolom persis sesuai header record Pupuk Rekayasa Industri-Kalibata
// ("File Hash" adalah judul grup untuk SHA 256 / SHA 1 / MD5)
const COLUMNS = [
  { key: "no",                       label: "No" },
  { key: "alarmsName",               label: "Alarms Name" },
  { key: "idsSignature",             label: "IDS Signature" },
  { key: "createdBy",                label: "Created By" },
  { key: "eventDate",                label: "Event Date" },
  { key: "eventTime",                label: "Event Time" },
  { key: "ticketDate",               label: "Ticket Date" },
  { key: "ticketTime",               label: "Ticket Time" },
  { key: "socResponseTime",          label: "SOC Response Time" },
  { key: "stage",                    label: "Stage" },
  { key: "tactic",                   label: "Tactic" },
  { key: "technique",                label: "Technique" },
  { key: "logSource",                label: "Log Source" },
  { key: "ipSource",                 label: "IP Source" },
  { key: "countryCodeIpSource",      label: "Country Code IP Source" },
  { key: "noted",                    label: "Noted" },
  { key: "ipDestination",            label: "IP Destination" },
  { key: "countryCodeIpDestination", label: "Country Code IP Destination" },
  { key: "portDestination",          label: "Destination Port" },
  { key: "filePath",                 label: "File Path" },
  { key: "fileName",                 label: "File name (Malware)" },
  { key: "sha256",                   label: "SHA 256" },
  { key: "sha1",                     label: "SHA 1" },
  { key: "md5",                      label: "MD5" },
  { key: "category",                 label: "Category" },
  { key: "eventStatus",              label: "Event Status" },
];

export function TicketProvider({ children }) {
  const [tickets, setTickets] = useState([]);
  const [rawInput, setRawInput] = useState("");
  const [error, setError] = useState("");

  const addTicket = useCallback((raw) => {
    try {
      const parsed = parseTicketRI(raw);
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

  // Dropdown Category / Event Status: update value baris tanpa re-parse
  const updateTicket = useCallback((index, key, value) => {
    setTickets((prev) => prev.map((t, i) => (i === index ? { ...t, [key]: value } : t)));
  }, []);

  const clearAll = useCallback(() => setTickets([]), []);

  const exportToCSV = useCallback(() => {
    const header = COLUMNS.map((c) => `"${c.label.replace(/\n/g, " ")}"`).join(",");
    const rows = tickets.map((t) =>
      COLUMNS.map((c) =>
        `"${(t[c.key] ?? "-").toString().replace(/\n/g, " ").replace(/"/g, '""')}"`
      ).join(",")
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pupuk_rekayasa_industri_kalibata_tickets.csv";
    a.click();
    URL.revokeObjectURL(url);
  }, [tickets]);

  return (
    <TicketContext.Provider
      value={{
        tickets, rawInput, setRawInput, error,
        addTicket, removeTicket, updateTicket, clearAll, exportToCSV,
        columns: COLUMNS,
      }}
    >
      {children}
    </TicketContext.Provider>
  );
}

export function useTicket() {
  const ctx = useContext(TicketContext);
  if (!ctx) throw new Error("useTicket must be used inside <TicketProvider>");
  return ctx;
}
