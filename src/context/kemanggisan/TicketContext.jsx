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
    ip: ips && ips.length ? ips.join("\n") : "-",
    loc: locs.length ? locs.join("\n") : "-",
  };
}

// Field ekstra template yang tidak punya kolom di record Kemanggisan → masuk Noted.
// Deskripsi Event, Mitigasi, Action, dan field yang sudah punya kolom tidak termasuk.
const NOTE_LABELS = [
  "Host Name",
  "Method",
  "User Agent",
  "URL",
  "Request URI",
  "CVE",
  "Source Host",
  "Destination Reputation",
  "Source Reputation",
  "State",
  "App",
  "Malicious Activity",
  "Source Port",
  "Destination Mac",
  "Source Mac",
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
  "IP Eksternal",
  "External IP",
  "Process parent",
  "Process Parent",
  "Process arguments",
  "Process Arguments",
  "Process Command",
  "Mitigation Action",
  "Mitigation Status",
  "Agentdetectioninfo Agentosrevision",
  "agentDetectionInfo.agentOsRevision",
  "Agentdetectioninfo Agentosname",
  "agentDetectionInfo.agentOsName",
  "Agentdetectioninfo Agentostype",
  "agentDetectionInfo.agentOsType",
  "Agentdetectioninfo Agentversion",
  "agentDetectionInfo.agentVersion",
  "Threatinfo Maliciousprocessarguments",
  "Threatinfo Confidencelevel",
  "Threatinfo Threatclassification",
  "OS Name",
];

function buildNote(fields) {
  const seen = new Set();
  const out = [];
  for (const label of NOTE_LABELS) {
    const key = normKey(label);
    if (seen.has(key)) continue;
    const lines = cleanLines(fields[key]);
    if (!lines.length) continue;
    seen.add(key);
    out.push(`${label} :\n${lines.join("\n")}`);
  }
  return out.join("\n\n") || "-";
}

function parseTicketText(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();
  const fields = parseFields(raw);
  const g1 = (labels, fb) => getOne(fields, labels, fb);
  const gb = (labels, fb) => getBlock(fields, labels, fb);

  // ===== EVENT =====
  const alarmsName = g1(["Sec. Event", "Security Event", "Alarms Name"]);
  const idsSignature = gb(["IDS/IPS Signature", "IDS Signature", "Signature"]);
  // Created By sengaja kosong supaya diisi manual di Sheets
  const createdBy = "-";
  const ticketCode = g1(["Kode Tiket", "No. Tiket", "No Tiket", "Case ID"]);
  const ticketCodeRef = g1(["Kode Tiket Referensi", "No. Tiket Referensi", "Referensi Tiket", "Reference Ticket"]);
  const updateStatusItsm = g1(["Update Status ITSM", "Update Status", "Status ITSM"]);

  // Template biasanya hanya menulis Category; Severity ikut Category.
  let category = normSeverity(g1(["Category", "Kategori", "Risk Category"]));
  let severity = normSeverity(g1(["Severity"]));
  if (category === "-") category = severity;
  if (severity === "-") severity = category;

  const eventStatus = normStatus(g1(["Status Event", "Event Status", "Status", "Status Ticketing"]));
  const stage = g1(["Stage"]);
  const tactic = g1(["Tactic"]);
  const technique = g1(["Technique"]);
  const logSource = gb(["Log Source"]);

  // ===== DATE / TIME =====
  const detection = g1(["Waktu Deteksi", "Detection Time", "Event Datetime", "Event Time - Date", "Event Time"]);
  let eventDate = "-", eventTime = "-";
  const dm = detection.match(TIME_RE);
  if (dm) {
    eventDate = dm[1];
    eventTime = dm[2].split(":").slice(0, 2).join(":");
  } else if (detection !== "-") {
    eventDate = toDate(detection);
    eventTime = toClock(g1(["Event Time - Time"]));
  }

  const ticketDt = g1(["Ticket Date & Time", "Ticket Datetime", "Waktu Tiket", "Tanggal Tiket", "Ticket Date & Time - Date"]);
  let ticketDate, ticketTime;
  const tm = ticketDt.match(TIME_RE);
  if (tm) {
    ticketDate = tm[1];
    ticketTime = tm[2].split(":").slice(0, 2).join(":");
  } else if (ticketDt !== "-") {
    ticketDate = toDate(ticketDt);
    ticketTime = toClock(g1(["Ticket Date & Time - Time", "Ticket Time"]));
  } else {
    ticketDate = g1(["Ticket Date"]);
    ticketTime = g1(["Ticket Time"]);
  }

  let socResponseTime = g1(["SOC Response Time"]);
  if (socResponseTime === "-") {
    socResponseTime = dur(toMs(eventDate, eventTime), toMs(ticketDate, ticketTime));
  }

  // ===== NETWORK =====
  const src = splitIp(g1(["IP Source", "Host IP", "Source IP", "Host Address"]));
  const ipSource = src.ip;
  let countryCodeIpSource = src.loc;
  if (countryCodeIpSource === "-") {
    countryCodeIpSource = g1(["Country Code IP Source", "Source Country", "Country"]);
  }

  const dst = splitIp(g1(["IP Destination", "Destination IP"]));
  const ipDestination = dst.ip;
  let destinationCountry = dst.loc;
  if (destinationCountry === "-") {
    destinationCountry = g1(["Destination Country", "Country Code IP Destination", "Country"]);
  }
  const destinationHost = g1(["Destination Host", "Destination Hostname", "Hostname"]);
  const destinationPort = gb(["Destination Port", "Port Destination", "Dst Port"]);

  // ===== FILE / HASH =====
  const filePath = g1(["File Path", "File path"]);
  const fileName = g1(["File Name", "File name (Malware)", "File name"]);
  const sha256 = g1(["File Hash Sha256", "SHA 256", "SHA256", "file.hash.sha256"]);
  const sha1 = g1(["file.hash.sha1", "SHA 1", "SHA1", "File Hash Sha1"]);
  const md5 = g1(["MD5", "file.hash.md5", "File Hash Md5"]);

  // ===== NOTED (hanya field yang tidak ada di kolom record) =====
  const noted = buildNote(fields);

  return {
    alarmsName,
    idsSignature,
    createdBy,
    ticketCode,
    ticketCodeRef,
    updateStatusItsm,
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
    destinationCountry,
    destinationHost,
    destinationPort,
    filePath,
    fileName,
    sha256,
    sha1,
    md5,
    category,
    severity,
    eventStatus,
  };
}

// ── parser format record Sheets (TSV/CSV, 30 kolom field; No opsional) ─────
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
  // Baris header utama
  if (/alarms name/.test(joined) && /(ids signature|kode tiket|update status itsm)/.test(joined)) return true;
  // Baris sub-header grup File Hash (SHA 256 / SHA 1 / MD5)
  if (nonEmpty.length <= 8 && nonEmpty.every((v) => /^(file hash|sha\s*256|sha\s*1|sha1|sha256|md5)$/i.test(v))) return true;
  return false;
}

const NOTE_LABEL_BY_KEY = new Map(NOTE_LABELS.map((label) => [normKey(label), label]));

// "Label :" di baris sendiri, nilai di bawahnya
function normNotedFromRecord(v) {
  const s = (v || "").replace(/\r/g, "").trim();
  if (!s || s === "-") return "-";
  return s
    .split("\n")
    .map((rawLine) => {
      const line = rawLine.trim();
      if (!line) return "";
      if (line.endsWith(":")) {
        const label = line.replace(/\s*:\s*$/, "").trim();
        return `${label} :`;
      }
      // Label note yang ditulis tanpa titik dua di record (mis. "Event ID",
      // "Destination Reputation") disamakan ke format "Label :".
      const known = NOTE_LABEL_BY_KEY.get(normKey(line));
      if (known) return `${known} :`;
      return line;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim() || "-";
}

function parseRecordRows(raw, delimiter) {
  const rows = splitDelimited(raw.replace(/\r/g, ""), delimiter).filter((cells) => {
    const nonEmpty = cells.map((c) => (c || "").trim()).filter(Boolean);
    return nonEmpty.length >= 5 && !isRecordHeader(cells);
  });

  return rows.map((cells) => {
    const rawCell = (i) => ((cells[i] ?? "") + "").replace(/\r/g, "").trim();
    // Kolom No opsional di depan (record baru tanpa No; tetap dukung record lama ber-No)
    const off = /^\d+$/.test(rawCell(0)) ? 1 : 0;
    const cell = (i) => rawCell(off + i) || "-";

    const eventDate = toDate(cell(6));
    const eventTime = toClock(cell(7));
    const ticketDate = toDate(cell(8));
    const ticketTime = toClock(cell(9));
    const socResponseTime =
      cell(10) !== "-" ? cell(10) : dur(toMs(eventDate, eventTime), toMs(ticketDate, ticketTime));

    return {
      alarmsName: cell(0),
      idsSignature: cell(1),
      createdBy: "-", // manual di Sheets, walau record mengisi nama
      ticketCode: cell(3),
      ticketCodeRef: cell(4),
      updateStatusItsm: cell(5),
      eventDate,
      eventTime,
      ticketDate,
      ticketTime,
      socResponseTime,
      stage: cell(11),
      tactic: cell(12),
      technique: cell(13),
      logSource: cell(14),
      ipSource: cell(15),
      countryCodeIpSource: cell(16),
      noted: normNotedFromRecord(cell(17)),
      ipDestination: cell(18),
      destinationCountry: cell(19),
      destinationHost: cell(20),
      destinationPort: cell(21),
      filePath: cell(22),
      fileName: cell(23),
      sha256: cell(24),
      sha1: cell(25),
      md5: cell(26),
      category: normSeverity(cell(27)),
      severity: normSeverity(cell(28)),
      eventStatus: normStatus(cell(29)),
    };
  });
}

function parseTicketKemanggisan(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();
  const lines = raw.split(/\r?\n/);
  const firstLine = lines.find((l) => l.trim()) || "";
  const hasHeader =
    /Alarms Name/i.test(firstLine) &&
    /(IDS Signature|Kode Tiket|Update Status ITSM|File Hash)/i.test(firstLine);
  const tabsInFirst = (firstLine.match(/\t/g) || []).length;
  const commasInFirst = (firstLine.match(/,/g) || []).length;
  const hasTabbedRow = lines.some((l) => (l.match(/\t/g) || []).length >= 20);
  const looksLikeRecord = hasHeader || hasTabbedRow;

  if (looksLikeRecord) {
    const delimiter = tabsInFirst >= 5 || (hasTabbedRow && commasInFirst < tabsInFirst) ? "\t" : ",";
    const rows = parseRecordRows(raw, delimiter);
    if (rows.length) return rows;
  }
  return [parseTicketText(raw)];
}

// 30 kolom persis sesuai header record Pupuk Indonesia-Kemanggisan
// ("File Hash" adalah judul grup untuk SHA 256 / SHA 1 / MD5)
const COLUMNS = [
  { key: "alarmsName",                label: "Alarms Name" },
  { key: "idsSignature",              label: "IDS Signature" },
  { key: "createdBy",                 label: "Created By" },
  { key: "ticketCode",                label: "Kode Tiket" },
  { key: "ticketCodeRef",             label: "Kode Tiket Referensi" },
  { key: "updateStatusItsm",          label: "Update Status ITSM" },
  { key: "eventDate",                 label: "Event Time - Date" },
  { key: "eventTime",                 label: "Event Time - Time" },
  { key: "ticketDate",                label: "Ticket Date & Time - Date" },
  { key: "ticketTime",                label: "Ticket Date & Time - Time" },
  { key: "socResponseTime",           label: "SOC Response Time" },
  { key: "stage",                     label: "Stage" },
  { key: "tactic",                    label: "Tactic" },
  { key: "technique",                 label: "Technique" },
  { key: "logSource",                 label: "Log Source" },
  { key: "ipSource",                  label: "IP Source" },
  { key: "countryCodeIpSource",       label: "Country Code IP Source" },
  { key: "noted",                     label: "Noted" },
  { key: "ipDestination",             label: "IP Destination" },
  { key: "destinationCountry",        label: "Destination Country" },
  { key: "destinationHost",           label: "Destination Host" },
  { key: "destinationPort",           label: "Destination Port" },
  { key: "filePath",                  label: "File Path" },
  { key: "fileName",                  label: "File name (Malware)" },
  { key: "sha256",                    label: "SHA 256" },
  { key: "sha1",                      label: "SHA 1" },
  { key: "md5",                       label: "MD5" },
  { key: "category",                  label: "Category" },
  { key: "severity",                  label: "Severity" },
  { key: "eventStatus",               label: "Event Status" },
];

export function TicketProvider({ children }) {
  const [tickets, setTickets] = useState([]);
  const [rawInput, setRawInput] = useState("");
  const [error, setError] = useState("");

  const addTicket = useCallback((raw) => {
    try {
      const parsed = parseTicketKemanggisan(raw);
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
    a.download = "pupuk_indonesia_kemanggisan_tickets.csv";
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
