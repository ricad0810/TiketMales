import { createContext, useContext, useState, useCallback } from "react";

const TicketContext = createContext(null);

const SEVERITY_OPTIONS = ["High", "Medium", "Low", "Critical"];
function normSeverity(value) {
  const v = (value || "").trim();
  if (!v || v === "-") return "-";
  return SEVERITY_OPTIONS.find((opt) => opt.toLowerCase() === v.toLowerCase()) || v;
}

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
  const low = v.toLowerCase();
  if (low.includes("block") && (low.includes("stellar") || low.includes("soc"))) return "Block Stellar";
  if (low.includes("menunggu") && low.includes("konfirmasi")) return "Menunggu Konfirmasi";
  return v;
}

const TIME_RE = /(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/;

function toDate(v) {
  const m = (v || "").match(/\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : ((v || "").trim() || "-");
}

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

function durFromClock(fromClock, toClockValue) {
  const parse = (v) => {
    const m = (v || "").match(/^(\d{1,2}):(\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const a = parse(fromClock), b = parse(toClockValue);
  if (a === null || b === null || b < a) return "-";
  const diff = b - a;
  return `${Math.floor(diff / 60)} Jam ${diff % 60} Menit`;
}

const normKey = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

// ===== parser template teks ticket =====

// Pecah teks ticket menjadi map "Label : nilai" (lanjutan multi-baris ikut labelnya).
function parseFields(raw) {
  const fields = {};
  const labels = {};
  let cur = null;
  for (const line of raw.replace(/\r/g, "").split("\n")) {
    if (/^[=\-_*~]{3,}$/.test(line.trim())) { cur = null; continue; }
    const m = line.match(/^\s*([A-Za-z][A-Za-z0-9 .()/_#&+-]{1,70}?)\s*:\s*(.*)$/);
    if (m) {
      const rawLabel = m[1].trim();
      const key = normKey(rawLabel);
      if (key && !/^(https?|ftp)$/.test(key)) {
        cur = key;
        if (!(key in labels)) labels[key] = rawLabel;
        const val = m[2].trim();
        if (!(key in fields)) fields[key] = val;
        else if (val) fields[key] = [fields[key], val].filter(Boolean).join("\n");
        continue;
      }
    }
    const bare = normKey(line);
    if (bare && BARE_LABEL_KEYS.has(bare)) {
      cur = bare;
      if (!(cur in labels)) labels[cur] = line.trim();
      if (!(cur in fields)) fields[cur] = "";
      continue;
    }
    if (cur && line.trim()) {
      fields[cur] = fields[cur] ? `${fields[cur]}\n${line.trim()}` : line.trim();
    }
  }
  return { fields, labels };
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

const IPV4_RE = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g;

function parseIpBlock(block) {
  const ips = [];
  const locs = [];
  for (const rawLine of (block || "").split("\n")) {
    const line = rawLine.trim();
    if (!line || line === "-") continue;
    const ipMatches = line.match(IPV4_RE);
    if (ipMatches) {
      ips.push(...ipMatches);
      const locMatches = [...line.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim()).filter(Boolean);
      if (locMatches.length) {
        locs.push(...locMatches);
      } else {
        // Template report kadang menulis "211.236.7.131 South Korea" (IP + negara nyambung)
        const clean = line
          .replace(IPV4_RE, " ")
          .replace(/\s+/g, " ")
          .replace(/^[\s,;|\-–—]+|[\s,;|\-–—]+$/g, "");
        if (clean && !/^\d+$/.test(clean)) locs.push(clean);
      }
    } else if (!line.includes(":") && line.length <= 60) {
      // Negara ditulis di baris terpisah di bawah IP
      locs.push(line);
    }
  }
  return { ips, locs };
}

// Field ekstra yang tidak punya kolom di record KCI → masuk Keterangan (khusus KCI).
const NOTE_LABELS = [
  "Malicious Activity",
  "File Path",
  "File name",
  "SHA256",
  "SHA 256",
  "SHA 1",
  "MD5",
  "Request URI",
  "URL",
  "Response Code",
  "Request Method",
  "Response Content Type",
  "User Agent",
  "Source ASN",
  "Source Mac",
  "Destination Mac",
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

const NOTE_LABEL_BY_KEY = new Map(NOTE_LABELS.map((label) => [normKey(label), label]));

// Semua label yang sudah punya kolom di record KCI (termasuk alias template)
const HEADER_KEY_SET = new Set([
  "Alarms Name", "Security Event", "Sec. Event", "Event Name",
  "Exploit Signature", "Signature", "IDS Signature", "Created By",
  "Case ID", "Ticket ID", "Case ID Tiket",
  "No.tiket", "No. Tiket", "No Tiket", "Nomor Tiket",
  "Action", "Action Type", "Tindakan",
  "Event Date", "Event Time", "Waktu Deteksi", "Detection Time", "Event Datetime", "Event Date & Time",
  "Ticket Date & Time", "Ticket Datetime", "Ticket DateTime", "Waktu Tiket", "Tanggal Tiket",
  "Ticket Date", "Ticket Time",
  "SOC Response Time", "Time Resolution", "Resolution Time", "Waktu Resolusi",
  "Time Resolution Duration", "Resolution Duration", "Durasi Resolusi",
  "Status Ticketing", "Status Event", "Event Status", "Status",
  "Log Source", "Sumber Log", "Note", "Keterangan",
  "Severity", "Category", "Kategori",
  "IP Source", "Source IP", "Country Code IP Source", "Source Country", "Country",
  "Source IP Reputations", "Source Reputation", "Source Reputations",
  "Source Port", "Source Host", "Stage", "Tactic", "Technique", "MAC Address",
  "Domain & Resolve IP", "DNS & Resolve IP", "Domain Resolve IP",
  "Destination IP", "IP Destination", "Country Code IP Destination", "Destination Country",
  "Destination Port", "Dst port", "Dst Port",
  "Destination IP Reputations", "Destination Reputation", "Destination Reputations",
  "Destination Host", "Threat Category",
  "Number Failed", "Number Successfull", "Number Successful", "Actual", "Typical",
].map(normKey));

// Bagian naratif yang bukan field report → jangan masuk Keterangan
const SECTION_EXCLUDE = new Set([
  "Deskripsi Event", "Deskripsi", "Description", "Mitigasi", "Mitigation",
  "Rekomendasi", "Recommendation", "Narasi", "Narrative",
].map(normKey));

const KETERANGAN_GROUPS = [
  { label: "State", aliases: ["State", "Session State"] },
  { label: "App", aliases: ["App"] },
  ...NOTE_LABELS.map((label) => ({ label, aliases: [label] })),
];

// Label field lain yang bisa muncul tanpa ":" di template
const BARE_LABEL_KEYS = new Set([
  ...NOTE_LABELS,
  "App", "State", "Session State", "Log Source", "Signature", "Exploit Signature",
  "Source IP", "Destination IP", "Source Port", "Destination Port",
  "Source Host", "Destination Host",
].map(normKey));

function formatNoteBlocks(blocks) {
  const out = blocks
    .map((b) => {
      const lines = b.lines.map((s) => s.trim()).filter(Boolean);
      return `${b.label} :${lines.length ? `\n${lines.join("\n")}` : ""}`;
    })
    .filter(Boolean);
  return out.join("\n\n") || "-";
}

// Template bisa menulis Actual/Typical nyambung: "Actual/Typical : 304 / 3"
// atau sebaris: "Actual : 304 Typical : 3" → pisah ke kolom Actual & Typical.
function normalizeInlinePairLabels(raw) {
  return raw.replace(/[ \t]*(?:\||;|\/)?[ \t]+(?=(?:Actual|Typical)\s*:)/gi, "\n");
}

function splitCombinedActualTypical(fields, labels) {
  for (const key of Object.keys(fields)) {
    if (key === "actual" || key === "typical") continue;
    if (!key.includes("actual") || !key.includes("typical")) continue;
    const lines = cleanLines(fields[key]);
    let actual = "";
    let typical = "";
    if (lines.length >= 2) {
      [actual, typical] = [lines[0], lines[1]];
    } else if (lines.length === 1) {
      const parts = lines[0].split(/\s*[\/|;,]\s*|\s+-\s+|\s+/).filter(Boolean);
      if (parts.length >= 2) [actual, typical] = [parts[0], parts[1]];
    }
    if (!actual && !typical) continue;
    if (!cleanLines(fields.actual).length && actual) {
      fields.actual = actual;
      labels.actual = "Actual";
    }
    if (!cleanLines(fields.typical).length && typical) {
      fields.typical = typical;
      labels.typical = "Typical";
    }
    delete fields[key];
    delete labels[key];
  }
}

function buildKeterangan(fields, labels) {
  const seen = new Set();
  const blocks = [];
  const add = (key, label) => {
    if (seen.has(key) || HEADER_KEY_SET.has(key) || SECTION_EXCLUDE.has(key)) return false;
    const lines = cleanLines(fields[key]);
    if (!lines.length) return false;
    seen.add(key);
    blocks.push({ label, lines });
    return true;
  };

  // State/App + field report yang dikenal (Session State → State)
  for (const { label, aliases } of KETERANGAN_GROUPS) {
    const display = NOTE_LABEL_BY_KEY.get(normKey(label)) || label;
    for (const alias of aliases) {
      if (add(normKey(alias), display)) break;
    }
  }
  // Field lain yang tidak punya kolom header record → tetap masuk Keterangan
  for (const [key, val] of Object.entries(fields)) {
    if (seen.has(key) || HEADER_KEY_SET.has(key) || SECTION_EXCLUDE.has(key)) continue;
    const lines = cleanLines(val);
    if (!lines.length) continue;
    seen.add(key);
    blocks.push({ label: labels[key] || key, lines });
  }
  return formatNoteBlocks(blocks);
}

function parseNarrative(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();
  const prepared = normalizeInlinePairLabels(raw);
  const { fields, labels } = parseFields(prepared);
  splitCombinedActualTypical(fields, labels);
  const g1 = (lbls, fb) => getOne(fields, lbls, fb);
  const gb = (lbls, fb) => getBlock(fields, lbls, fb);

  // ===== BASIC =====
  const alarmsName = g1(["Security Event", "Alarms Name", "Sec. Event", "Event Name"]);
  const exploitSignature = gb(["Signature", "Exploit Signature", "IDS Signature"]);
  const createdBy = "-"; // manual di Sheets
  const caseId = g1(["Case ID", "Ticket ID", "Case ID Tiket"]);
  const noTiket = g1(["No.tiket", "No. Tiket", "No Tiket", "Nomor Tiket"]);
  const action = normAction(g1(["Action", "Action Type", "Tindakan"]));

  // ===== DATE / TIME =====
  let eventDate = "-", eventTime = "-";
  const detection = g1(["Waktu Deteksi", "Detection Time", "Event Datetime", "Event Date & Time"]);
  const dm = detection.match(TIME_RE);
  if (dm) {
    eventDate = dm[1];
    eventTime = dm[2].split(":").slice(0, 2).join(":");
  } else {
    eventDate = toDate(g1(["Event Date"]));
    eventTime = toClock(g1(["Event Time"]));
  }

  let ticketDate = "-", ticketTime = "-";
  const ticketRaw = g1(["Ticket Date & Time", "Ticket Datetime", "Ticket DateTime", "Waktu Tiket", "Tanggal Tiket"]);
  const tm = ticketRaw.match(TIME_RE);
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

  let timeResolutionTime = "-";
  let timeResolutionDuration = g1(["Time Resolution Duration", "Resolution Duration", "Durasi Resolusi"]);
  const timeResolutionRaw = g1(["Time Resolution", "Resolution Time", "Waktu Resolusi"]);
  if (timeResolutionRaw !== "-") {
    if (/(jam|menit)/i.test(timeResolutionRaw)) {
      if (timeResolutionDuration === "-") timeResolutionDuration = timeResolutionRaw;
    } else {
      timeResolutionTime = toClock(timeResolutionRaw);
    }
  }
  if (timeResolutionDuration === "-" && timeResolutionTime !== "-") {
    const resDateTime = ticketDate !== "-" ? ticketDate : eventDate;
    timeResolutionDuration = durFromClock(ticketTime !== "-" ? ticketTime : eventTime, timeResolutionTime);
    if (timeResolutionDuration === "-" && resDateTime !== "-") {
      timeResolutionDuration = dur(toMs(resDateTime, ticketTime !== "-" ? ticketTime : eventTime), toMs(resDateTime, timeResolutionTime));
    }
  }

  // ===== SEVERITY / STATUS =====
  const severity = normSeverity(g1(["Severity", "Category", "Kategori"]));
  const statusTicketing = normStatus(g1(["Status Event", "Status Ticketing", "Event Status", "Status"]));

  // ===== NETWORK =====
  const srcBlock = gb(["Source IP", "IP Source"]);
  const srcParsed = parseIpBlock(srcBlock);
  const ipSource = srcParsed.ips.length ? srcParsed.ips.join("\n") : "-";
  let countryCodeIpSource = srcParsed.locs.length ? srcParsed.locs.join("\n") : "-";
  if (countryCodeIpSource === "-") {
    countryCodeIpSource = gb(["Country Code IP Source", "Source Country", "Country"]);
  }
  const sourceIpReputations = g1(["Source IP Reputations", "Source Reputation", "Source Reputations"]);
  const sourcePort = gb(["Source Port"]);
  const sourceHost = gb(["Source Host"]);

  const dstBlock = gb(["Destination IP", "IP Destination"]);
  const dstParsed = parseIpBlock(dstBlock);
  const ipDestination = dstParsed.ips.length ? dstParsed.ips.join("\n") : "-";
  let countryCodeIpDestination = dstParsed.locs.length ? dstParsed.locs.join("\n") : "-";
  if (countryCodeIpDestination === "-") {
    countryCodeIpDestination = gb(["Country Code IP Destination", "Destination Country"]);
  }
  const destinationPort = gb(["Destination Port", "Dst port", "Dst Port"]);
  const destinationIpReputations = g1(["Destination IP Reputations", "Destination Reputation", "Destination Reputations"]);
  const destinationHost = gb(["Destination Host"]);

  // ===== THREAT / KILL CHAIN =====
  const threatCategory = g1(["Threat Category"]);
  const stage = g1(["Stage"]);
  const tactic = g1(["Tactic"]);
  const technique = g1(["Technique"]);
  const macAddress = g1(["MAC Address"]);
  const dnsResolveIp = gb(["Domain & Resolve IP", "DNS & Resolve IP", "Domain Resolve IP"]);

  const logSource = g1(["Log Source", "Sumber Log"]);

  // ===== KETERANGAN (khusus KCI: semua field template yang tidak ada di header) =====
  const explicitKeterangan = gb(["Keterangan"]);
  const keterangan = explicitKeterangan !== "-"
    ? explicitKeterangan
    : buildKeterangan(fields, labels);

  // Note hanya dari field Note eksplisit (kolom Note ada di header record)
  const note = gb(["Note"]);

  const numberFailed = gb(["Number Failed"]);
  const numberSuccessfull = gb(["Number Successfull", "Number Successful"]);
  const actual = gb(["Actual"]);
  const typical = gb(["Typical"]);

  return {
    alarmsName,
    exploitSignature,
    createdBy,
    caseId,
    noTiket,
    action,
    eventDate,
    eventTime,
    ticketDate,
    ticketTime,
    socResponseTime,
    timeResolutionTime,
    timeResolutionDuration,
    statusTicketing,
    logSource,
    note,
    keterangan,
    severity,
    ipSource,
    countryCodeIpSource,
    sourceIpReputations,
    sourcePort,
    stage,
    tactic,
    technique,
    macAddress,
    dnsResolveIp,
    sourceHost,
    destinationHost,
    ipDestination,
    countryCodeIpDestination,
    destinationPort,
    destinationIpReputations,
    threatCategory,
    numberFailed,
    numberSuccessfull,
    actual,
    typical,
  };
}

// ── parser format record Sheets (TSV/CSV, 38 kolom) ─────────────────────────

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
  if (/alarms\s*name/.test(joined) && /(case\s*id|no\.?\s*tiket)/.test(joined) &&
      /(severity|status\s*ticketing|typical)/.test(joined)) return true;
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
        label = NOTE_LABEL_BY_KEY.get(k) || rawLabel;
        firstVal = m[2].trim();
      }
    }
    if (label === null) {
      const known = NOTE_LABEL_BY_KEY.get(normKey(line));
      if (known) label = known;
    }
    if (label !== null) {
      const k = normKey(label);
      if (HEADER_KEY_SET.has(k) || SECTION_EXCLUDE.has(k)) {
        cur = null;
        continue;
      }
      cur = { label, lines: firstVal ? [firstVal] : [] };
      blocks.push(cur);
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  if (!blocks.length) return s;
  return formatNoteBlocks(blocks);
}

function parseRecordRows(raw, delimiter) {
  const rows = splitDelimited(raw.replace(/\r/g, ""), delimiter)
    .filter((cells) => {
      const nonEmpty = cells.map((c) => (c || "").trim()).filter(Boolean);
      return nonEmpty.length >= 5 && !isRecordHeader(cells);
    });

  return rows.map((cells) => {
    const cell = (i) => {
      const v = ((cells[i] ?? "") + "").replace(/\r/g, "").trim();
      return v || "-";
    };
    const eventDate = cell(6);
    const eventTime = cell(7);
    const ticketDate = cell(8);
    const ticketTime = cell(9);
    const timeResolutionTime = cell(11);

    let timeResolutionDuration = cell(12);
    if (timeResolutionDuration === "-") {
      timeResolutionDuration = durFromClock(ticketTime, timeResolutionTime);
    }

    return {
      alarmsName: cell(0),
      exploitSignature: cell(1),
      createdBy: "-", // manual di Sheets, walau record mengisi nama
      caseId: cell(3),
      noTiket: cell(4),
      action: normAction(cell(5)),
      eventDate,
      eventTime,
      ticketDate,
      ticketTime,
      socResponseTime: cell(10),
      timeResolutionTime,
      timeResolutionDuration,
      statusTicketing: normStatus(cell(13)),
      logSource: cell(14),
      note: normNoteFromRecord(cell(15)),
      keterangan: cell(16),
      severity: normSeverity(cell(17)),
      ipSource: cell(18),
      countryCodeIpSource: cell(19),
      sourceIpReputations: cell(20),
      sourcePort: cell(21),
      stage: cell(22),
      tactic: cell(23),
      technique: cell(24),
      macAddress: cell(25),
      dnsResolveIp: cell(26),
      sourceHost: cell(27),
      destinationHost: cell(28),
      ipDestination: cell(29),
      countryCodeIpDestination: cell(30),
      destinationPort: cell(31),
      destinationIpReputations: cell(32),
      threatCategory: cell(33),
      numberFailed: cell(34),
      numberSuccessfull: cell(35),
      actual: cell(36),
      typical: cell(37),
    };
  });
}

function parseTicketKCI(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();
  if (!raw) return [];
  const lines = raw.split(/\r?\n/);
  const firstLine = lines.find((l) => l.trim()) || "";
  const hasHeader =
    /alarms\s*name/i.test(firstLine) &&
    /(case\s*id|no\.?\s*tiket|severity|status\s*ticketing)/i.test(firstLine);
  const hasTabbedRow = lines.some((l) => (l.match(/\t/g) || []).length >= 20);
  const hasCsvRow = lines.some((l) => (l.match(/,/g) || []).length >= 25);
  const looksLikeRecord = hasHeader || hasTabbedRow || hasCsvRow;

  if (looksLikeRecord) {
    const tabsInFirst = (firstLine.match(/\t/g) || []).length;
    const delimiter = hasTabbedRow || tabsInFirst >= 10 ? "\t" : ",";
    const rows = parseRecordRows(raw, delimiter);
    return rows;
  }
  return [parseNarrative(raw)];
}

// 38 kolom persis sesuai header record KCI
const COLUMNS = [
  { key: "alarmsName",               label: "Alarms Name" },
  { key: "exploitSignature",         label: "Exploit Signature" },
  { key: "createdBy",                label: "Created By" },
  { key: "caseId",                   label: "Case ID" },
  { key: "noTiket",                  label: "No.tiket" },
  { key: "action",                   label: "Action" },
  { key: "eventDate",                label: "Event Date" },
  { key: "eventTime",                label: "Event Time" },
  { key: "ticketDate",               label: "Ticket Date & Time - Date" },
  { key: "ticketTime",               label: "Ticket Date & Time - Time" },
  { key: "socResponseTime",          label: "SOC Response Time" },
  { key: "timeResolutionTime",       label: "Time Resolution - Time" },
  { key: "timeResolutionDuration",   label: "Time Resolution - Duration" },
  { key: "statusTicketing",          label: "Status Ticketing" },
  { key: "logSource",                label: "Log Source" },
  { key: "note",                     label: "Note" },
  { key: "keterangan",               label: "Keterangan" },
  { key: "severity",                 label: "Severity" },
  { key: "ipSource",                 label: "IP Source" },
  { key: "countryCodeIpSource",      label: "Country Code IP Source" },
  { key: "sourceIpReputations",      label: "Source IP Reputations" },
  { key: "sourcePort",               label: "Source Port" },
  { key: "stage",                    label: "Stage" },
  { key: "tactic",                   label: "Tactic" },
  { key: "technique",                label: "Technique" },
  { key: "macAddress",               label: "MAC Address" },
  { key: "dnsResolveIp",             label: "Domain & Resolve IP" },
  { key: "sourceHost",               label: "Source Host" },
  { key: "destinationHost",          label: "Destination Host" },
  { key: "ipDestination",            label: "IP Destination" },
  { key: "countryCodeIpDestination", label: "Country Code IP Destination" },
  { key: "destinationPort",          label: "Destination Port" },
  { key: "destinationIpReputations", label: "Destination IP Reputations" },
  { key: "threatCategory",           label: "Threat Category" },
  { key: "numberFailed",             label: "Number Failed" },
  { key: "numberSuccessfull",        label: "Number Successfull" },
  { key: "actual",                   label: "Actual" },
  { key: "typical",                  label: "Typical" },
];

export function TicketProvider({ children }) {
  const [tickets, setTickets] = useState([]);
  const [rawInput, setRawInput] = useState("");
  const [error, setError] = useState("");

  const addTicket = useCallback((raw) => {
    try {
      const parsed = parseTicketKCI(raw);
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

  // Dropdown Severity / Status Ticketing: update value baris tanpa re-parse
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
    a.download = "kci_tickets.csv";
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
