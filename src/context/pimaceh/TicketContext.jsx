import { createContext, useContext, useState, useCallback } from "react";

const TicketContext = createContext(null);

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

function normAction(value) {
  const v = (value || "").trim();
  if (!v || v === "-") return "-";
  const l = v.toLowerCase();
  if (l.includes("menunggu") && l.includes("konfirmasi")) return "Menunggu Konfirmasi";
  if (l.includes("block") && l.includes("soc")) return "Block Stellar";
  return v;
}

function titleCase(s) {
  const v = (s || "").trim();
  if (!v || v === "-") return "-";
  return v.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const TIME_RE = /(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/;

function toClock(v) {
  const m = (v || "").match(TIME_RE);
  if (m) return m[2].split(":").slice(0, 2).join(":");
  const c = (v || "").match(/\b(\d{1,2}:\d{2})\b/);
  return c ? c[1] : "-";
}

function toDate(v) {
  const m = (v || "").match(/\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : ((v || "").trim() || "-");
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

const normKey = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

// Pecah template naratif menjadi map "Label : nilai" (lanjutan multi-baris ikut labelnya).
function parseFields(raw) {
  const fields = {};
  let cur = null;
  for (const line of raw.replace(/\r/g, "").split("\n")) {
    // Separator section (=====) menutup field sebelumnya supaya narasi di bawahnya
    // tidak ikut tersedot ke nilai field tersebut.
    if (/^[=\-_*~]{3,}$/.test(line.trim())) { cur = null; continue; }
    const m = line.match(/^\s*([A-Za-z][A-Za-z0-9 .()/_#&+-]{1,70}?)\s*:\s*(.*)$/);
    if (m) {
      const key = normKey(m[1]);
      if (key && !/^(https?|ftp)$/.test(key)) {
        cur = key;
        const val = m[2].trim();
        if (!(key in fields)) fields[key] = val;
        else if (val) fields[key] = [fields[key], val].filter(Boolean).join("\n");
        continue;
      }
    }
    if (cur && line.trim()) {
      fields[cur] = fields[cur] ? `${fields[cur]}\n${line.trim()}` : line.trim();
    }
  }
  return fields;
}

function cleanLines(v) {
  return (v || "")
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s && !/^[=\-_*~]{3,}$/.test(s));
}

function getOne(fields, labels, fallback = "-") {
  for (const label of labels) {
    const lines = cleanLines(fields[normKey(label)]);
    if (lines.length) return lines[0];
  }
  return fallback;
}

function getBlock(fields, labels, fallback = "-") {
  for (const label of labels) {
    const lines = cleanLines(fields[normKey(label)]);
    if (lines.length) return lines.join("\n");
  }
  return fallback;
}

function splitIp(value) {
  const v = value || "";
  const ips = v.match(/\d{1,3}(?:\.\d{1,3}){3}/g);
  const locs = [...v.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim()).filter(Boolean);
  return {
    ip: ips && ips.length ? [...new Set(ips)].join("\n") : "-",
    loc: locs.length ? [...new Set(locs)].join("\n") : "-",
  };
}

// Field ekstra yang tidak punya kolom di record Pupuk Iskandar Muda-Aceh → masuk Note.
// Action, Deskripsi Event, Mitigasi, dan semua field header dikecualikan.
const NOTE_LABELS = [
  "Computer Name",
  "Event ID",
  "Logon Type",
  "Event Data Authentication",
  "Task",
  "Event Outcome",
  "Login Result",
  "App",
  "Authentication name",
  "Source Geographical Location",
  "Event Data Service name",
  "State",
  "Malicious Activity",
  "Destination Host",
  "Destination Reputation",
  "Source Reputation",
  "Request URI",
  "URL",
  "Response Code",
  "Request Method",
  "User Agent",
  "CVE",
  "Domain List",
  "SHA 1",
  "Process Name",
  "Process parent",
  "Process arguments",
  "Process Command",
  "Mitigation Action",
  "Mitigation Status",
];

// Label yang sudah punya kolom (atau field non-note) → jangan masuk Note.
const NOTE_EXCLUDE = new Set([
  "Impossible Travel Anomaly",
  "Alarms Name",
  "Sec. Event",
  "IDS Signature",
  "Signature",
  "Created By",
  "Kode Tiket",
  "No. Tiket",
  "Case ID",
  "Event Date",
  "Event Time",
  "Ticket Date",
  "Ticket Time",
  "Ticket Date & Time",
  "SOC Response Time",
  "Waktu Deteksi",
  "Detection Time",
  "Event Datetime",
  "Stage",
  "Tactic",
  "Technique",
  "Severity",
  "Category",
  "Event Status",
  "Status Event",
  "Status",
  "Action",
  "Log Source",
  "IP Source",
  "Source IP",
  "Country Code IP Source",
  "Source Country",
  "IP Destination",
  "Destination IP",
  "Country Code IP Destination",
  "Destination Country",
  "Destination Port",
  "File Path (Malware)",
  "File Path",
  "File name (Malware)",
  "File Name",
  "File Hash (md5/sha256)",
  "File Hash",
  "SHA 256",
  "Source Username (Active Directory)",
  "Source Username",
  "Source User",
  "Target Username (Active Directory)",
  "Target Username",
  "Deskripsi Event",
  "Mitigasi",
  "Tenant",
].map(normKey));

const NOTE_LABEL_BY_KEY = new Map(NOTE_LABELS.map((label) => [normKey(label), label]));

function formatNoteBlocks(blocks) {
  const out = blocks
    .map((b) => {
      const lines = b.lines.map((s) => s.trim()).filter(Boolean);
      return `${b.label} :${lines.length ? `\n${lines.join("\n")}` : ""}`;
    })
    .filter(Boolean);
  return out.join("\n\n") || "-";
}

function buildNote(fields) {
  const seen = new Set();
  const blocks = [];
  for (const label of NOTE_LABELS) {
    const key = normKey(label);
    if (seen.has(key)) continue;
    const lines = cleanLines(fields[key]);
    if (!lines.length) continue;
    seen.add(key);
    blocks.push({ label, lines });
  }
  return formatNoteBlocks(blocks);
}

function parseTicketText(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();
  const fields = parseFields(raw);
  const g1 = (labels, fb) => getOne(fields, labels, fb);
  const gb = (labels, fb) => getBlock(fields, labels, fb);

  // ===== EVENT =====
  const eventName = g1(["Sec. Event", "Security Event", "Event Name", "Alarms Name"]);
  const idsSignature = gb(["IDS Signature", "Signature"]);
  const createdBy = "-";
  const ticketCode = g1(["Kode Tiket", "No. Tiket", "No Tiket", "Case ID"]);

  // Template biasanya hanya menulis Category; Severity ikut Category.
  let category = normSeverity(g1(["Category", "Kategori"]));
  let severity = normSeverity(g1(["Severity"]));
  if (category === "-") category = severity;
  if (severity === "-") severity = category;

  const eventStatus = normStatus(g1(["Status Event", "Event Status", "Status", "Status Ticketing"]));
  const stage = g1(["Stage"]);
  const tactic = g1(["Tactic"]);
  const technique = g1(["Technique"]);
  const action = normAction(g1(["Action", "Tindakan"]));
  const logSource = titleCase(g1(["Log Source", "Sumber Log"]));

  // ===== DATE / TIME =====
  let eventDate = "-", eventTime = "-";
  const detection = g1(["Waktu Deteksi", "Detection Time", "Event Datetime"]);
  const dm = detection.match(TIME_RE);
  if (dm) {
    eventDate = dm[1];
    eventTime = dm[2].split(":").slice(0, 2).join(":");
  } else {
    eventDate = toDate(g1(["Event Date"]));
    eventTime = toClock(g1(["Event Time"]));
  }

  let ticketDate = "-", ticketTime = "-";
  const ticketDt = g1(["Ticket Date & Time", "Ticket Datetime", "Waktu Tiket", "Tanggal Tiket"]);
  const tm = ticketDt.match(TIME_RE);
  if (tm) {
    ticketDate = tm[1];
    ticketTime = tm[2].split(":").slice(0, 2).join(":");
  } else {
    ticketDate = toDate(g1(["Ticket Date"]));
    ticketTime = toClock(g1(["Ticket Time"]));
  }

  let socResponseTime = g1(["SOC Response Time"]);
  if (socResponseTime === "-") {
    socResponseTime = dur(toMs(eventDate, eventTime), toMs(ticketDate, ticketTime));
  }

  // ===== NETWORK =====
  const src = splitIp(gb(["Source IP", "IP Source"]));
  const ipSource = src.ip;
  let countryCodeIpSource = src.loc;
  if (countryCodeIpSource === "-") {
    countryCodeIpSource = g1(["Country Code IP Source", "Source Country", "Country"]);
  }

  const dst = splitIp(gb(["Destination IP", "IP Destination"]));
  const ipDestination = dst.ip;
  let countryCodeIpDestination = dst.loc;
  if (countryCodeIpDestination === "-") {
    countryCodeIpDestination = g1(["Country Code IP Destination", "Destination Country", "Country"]);
  }
  const destinationPort = gb(["Destination Port", "Port Destination", "Dst Port"]);

  // ===== ACTOR =====
  const sourceUsername = g1(["Source User", "Source Username", "Source Username (Active Directory)"]);
  const targetUsername = g1(["Target Username", "Target Username (Active Directory)"]);

  // ===== FILE / HASH =====
  const filePath = g1(["File Path (Malware)", "File Path", "File path"]);
  const fileName = g1(["File name (Malware)", "File Name (Malware)", "File Name", "File name"]);
  const fileHash = g1(["File Hash (md5/sha256)", "File Hash", "SHA 256", "File Hash Sha256"]);

  // ===== NOTE (hanya field yang tidak ada di header) =====
  const note = buildNote(fields);

  return {
    eventName,
    idsSignature,
    createdBy,
    ticketCode,
    eventDate,
    eventTime,
    ticketDate,
    ticketTime,
    socResponseTime,
    stage,
    tactic,
    technique,
    severity,
    action,
    logSource,
    ipSource,
    countryCodeIpSource,
    note,
    ipDestination,
    countryCodeIpDestination,
    destinationPort,
    filePath,
    fileName,
    fileHash,
    sourceUsername,
    targetUsername,
    category,
    eventStatus,
  };
}

// ── parser format record Sheets (TSV/CSV, 28 kolom field; No opsional) ─────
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

function isRecordHeader(cells) {
  const vals = cells.map((c) => (c || "").trim());
  const nonEmpty = vals.filter(Boolean);
  if (!nonEmpty.length) return true;
  const joined = vals.join(" | ").toLowerCase();
  if (/ids signature/.test(joined) && /kode tiket/.test(joined) &&
      /(event status|event date|impossible travel anomaly)/.test(joined)) return true;
  if (nonEmpty.length <= 4 && nonEmpty.every((v) => /^(file hash.*|sha\s*256|sha\s*1|md5.*)$/i.test(v))) return true;
  return false;
}

// "Label :" di baris sendiri, nilai di bawahnya; blok field yang punya kolom dibuang.
function normNoteFromRecord(v) {
  const s = (v || "").replace(/\r/g, "").trim();
  if (!s || s === "-") return "-";
  const blocks = [];
  let cur = null;
  for (const rawLine of s.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    let label = null;
    let firstVal = "";
    const m = line.match(/^([A-Za-z][A-Za-z0-9 .()/_#&+-]{0,69}?)\s*:\s*(.*)$/);
    if (m) {
      const rawLabel = m[1].trim();
      const k = normKey(rawLabel);
      if (!/^(https?|ftp)$/.test(k)) {
        label = rawLabel;
        firstVal = m[2].trim();
      }
    }
    if (label === null) {
      const known = NOTE_LABEL_BY_KEY.get(normKey(line));
      if (known) label = known;
    }
    if (label !== null) {
      const k = normKey(label);
      const canonical = NOTE_LABEL_BY_KEY.get(k) || label;
      if (NOTE_EXCLUDE.has(k) || NOTE_EXCLUDE.has(normKey(canonical))) {
        cur = null;
        continue;
      }
      cur = { key: k, label: canonical, lines: firstVal ? [firstVal] : [] };
      blocks.push(cur);
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  return formatNoteBlocks(blocks);
}

function parseRecordRows(raw, delimiter) {
  const rows = splitDelimited(raw.replace(/\r/g, ""), delimiter).filter((cells) => {
    const nonEmpty = cells.map((c) => (c || "").trim()).filter(Boolean);
    return nonEmpty.length >= 5 && !isRecordHeader(cells);
  });

  return rows.map((cells) => {
    const rawCell = (i) => ((cells[i] ?? "") + "").replace(/\r/g, "").trim();
    // Kolom No opsional di depan (record asli tanpa No; tetap dukung record ber-No)
    const off = /^\d+$/.test(rawCell(0)) ? 1 : 0;
    const cell = (i) => rawCell(off + i) || "-";

    const eventDate = toDate(cell(4));
    const eventTime = toClock(cell(5));
    const ticketDate = toDate(cell(6));
    const ticketTime = toClock(cell(7));
    const socResponseTime =
      cell(8) !== "-" ? cell(8) : dur(toMs(eventDate, eventTime), toMs(ticketDate, ticketTime));

    let severity = normSeverity(cell(12));
    let category = normSeverity(cell(26));
    if (severity === "-") severity = category;
    if (category === "-") category = severity;

    return {
      eventName: cell(0),
      idsSignature: cell(1),
      createdBy: "-", // manual di Sheets, walau record mengisi nama
      ticketCode: cell(3),
      eventDate,
      eventTime,
      ticketDate,
      ticketTime,
      socResponseTime,
      stage: cell(9),
      tactic: cell(10),
      technique: cell(11),
      severity,
      action: normAction(cell(13)),
      logSource: titleCase(cell(14)),
      ipSource: cell(15),
      countryCodeIpSource: cell(16),
      note: normNoteFromRecord(cell(17)),
      ipDestination: cell(18),
      countryCodeIpDestination: cell(19),
      destinationPort: cell(20),
      filePath: cell(21),
      fileName: cell(22),
      fileHash: cell(23),
      sourceUsername: cell(24),
      targetUsername: cell(25),
      category,
      eventStatus: normStatus(cell(27)),
    };
  });
}

function parseTicketPimAceh(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();
  const lines = raw.split(/\r?\n/);
  const firstLine = lines.find((l) => l.trim()) || "";
  const hasHeader =
    /(Impossible Travel Anomaly|Alarms Name)/i.test(firstLine) &&
    /(IDS Signature|Kode Tiket|Event Status)/i.test(firstLine);
  const tabsInFirst = (firstLine.match(/\t/g) || []).length;
  const commasInFirst = (firstLine.match(/,/g) || []).length;
  const hasTabbedRow = lines.some((l) => (l.match(/\t/g) || []).length >= 15);
  const looksLikeRecord = hasHeader || hasTabbedRow;

  if (looksLikeRecord) {
    const delimiter = tabsInFirst >= 5 || (hasTabbedRow && commasInFirst < tabsInFirst) ? "\t" : ",";
    const rows = parseRecordRows(raw, delimiter);
    if (rows.length) return rows;
  }
  return [parseTicketText(raw)];
}

// 28 kolom persis sesuai header record Pupuk Iskandar Muda-Aceh
const COLUMNS = [
  { key: "eventName",                label: "Impossible Travel Anomaly" },
  { key: "idsSignature",             label: "IDS Signature" },
  { key: "createdBy",                label: "Created By" },
  { key: "ticketCode",               label: "Kode Tiket" },
  { key: "eventDate",                label: "Event Date" },
  { key: "eventTime",                label: "Event Time" },
  { key: "ticketDate",               label: "Ticket Date" },
  { key: "ticketTime",               label: "Ticket Time" },
  { key: "socResponseTime",          label: "SOC Response Time" },
  { key: "stage",                    label: "Stage" },
  { key: "tactic",                   label: "Tactic" },
  { key: "technique",                label: "Technique" },
  { key: "severity",                 label: "Severity" },
  { key: "action",                   label: "Action" },
  { key: "logSource",                label: "Log Source" },
  { key: "ipSource",                 label: "IP Source" },
  { key: "countryCodeIpSource",      label: "Country Code IP Source" },
  { key: "note",                     label: "Note" },
  { key: "ipDestination",            label: "IP Destination" },
  { key: "countryCodeIpDestination", label: "Country Code IP Destination" },
  { key: "destinationPort",          label: "Destination Port" },
  { key: "filePath",                 label: "File Path (Malware)" },
  { key: "fileName",                 label: "File name (Malware)" },
  { key: "fileHash",                 label: "File Hash (md5/sha256)" },
  { key: "sourceUsername",           label: "Source Username\n(Active Directory)" },
  { key: "targetUsername",           label: "Target Username (Active Directory)" },
  { key: "category",                 label: "Category" },
  { key: "eventStatus",              label: "Event Status" },
];

export function TicketProvider({ children }) {
  const [tickets, setTickets] = useState([]);
  const [rawInput, setRawInput] = useState("");
  const [error, setError] = useState("");

  const addTicket = useCallback((raw) => {
    try {
      const parsed = parseTicketPimAceh(raw);
      if (!parsed.length) throw new Error("empty");
      setTickets((prev) => [
        ...prev,
        ...parsed.map((p, i) => ({ ...p, no: prev.length + i + 1 })),
      ]);
      setRawInput("");
      setError("");
    } catch {
      setError("Gagal parse ticket. Pastikan format sudah benar.");
    }
  }, []);

  const removeTicket = useCallback((index) => {
    setTickets((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // Dropdown Category / Severity / Event Status: update value baris tanpa re-parse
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
    a.download = "pupuk_iskandar_muda_aceh_tickets.csv";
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
