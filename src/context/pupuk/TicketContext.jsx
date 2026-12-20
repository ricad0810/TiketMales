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

function parseTicketText(rawInput) {
  const raw = (rawInput || "").replace(/\u00a0/g, " ").trim();

  const get = (labels, fallback = "-") => {
    for (const label of labels) {
      const re = new RegExp(`(?:^|\\n)\\s*${escLabel(label)}\\s*:\\s*([^\\n]+)`, "i");
      const m = raw.match(re);
      if (m && m[1].trim()) return m[1].trim();
    }
    return fallback;
  };

  const getBlock = (label, fallback = "-") => {
    const re = new RegExp(
      `(?:^|\\n)\\s*${escLabel(label)}\\s*:?\\s*([\\s\\S]*?)(?=\\n\\s*(?:={3,}|App\\b|State\\b|Log\\s+Source\\b|File\\s+Path\\b|Request\\s+URI|[A-Za-z][A-Za-z0-9 .()\\/_-]{2,}\\s*:)|$)`,
      "i"
    );
    const m = raw.match(re);
    if (!m) return fallback;
    const lines = m[1]
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    return lines.length ? lines.join("\n") : fallback;
  };

  const parseIpBlock = (block) => {
    const lines = block.split("\n");
    const ipLine = lines.find((l) => /\d{1,3}(\.\d{1,3}){3}/.test(l)) || "";
    const locLine = lines.find((l) => /\(([^)]+)\)/.test(l)) || "";
    const ipm = ipLine.match(/\d{1,3}(\.\d{1,3}){3}/);
    const locm = locLine.match(/\(([^)]+)\)/);
    return { ip: ipm ? ipm[0] : "-", loc: locm ? locm[1] : "-" };
  };

  const titleCase = (s) =>
    s === "-" ? "-" : s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  // ===== EVENT =====
  const eventName = get(["Sec. Event", "Security Event", "Event Name"]);
  const idsSignature = get(["IDS Signature", "Signature"]);
  const stage = get(["Stage"]);
  const tactic = get(["Tactic"]);
  const technique = get(["Technique"]);
  const category = normSeverity(get(["Category", "Severity", "Kategori"]));
  const severity = normSeverity(get(["Severity", "Category"]));
  const eventStatus = normStatus(get(["Status Event", "Event Status", "Status", "Status Ticketing"]));
  const logSource = titleCase(get(["Log Source"]));

  let action = get(["Action"]);
  const lowerAction = action.toLowerCase();
  if (lowerAction.includes("menunggu") && lowerAction.includes("konfirmasi")) {
    action = "Menunggu Konfirmasi";
  } else if (lowerAction.includes("block") && lowerAction.includes("soc")) {
    action = "Block Stellar";
  }

  // ===== DATE / TIME =====
  const TIME_RE = /(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/;
  const detection = get(["Waktu Deteksi", "Detection Time", "Event Datetime"]);
  const ticketDt = get(["Ticket Datetime", "Waktu Tiket", "Tanggal Tiket"]);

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
  let socResponseTime = "-";
  if (a !== null && b !== null && b >= a) {
    const diff = Math.round((b - a) / 60000);
    socResponseTime = `${Math.floor(diff / 60)} Jam ${diff % 60} Menit`;
  }

  // ===== ACTOR / NETWORK =====
  const src = parseIpBlock(getBlock("Source IP"));
  const dst = parseIpBlock(getBlock("Destination IP"));
  const sourceUsername = getBlock("Source User");
  const targetUsername = getBlock("Target Username");
  const destinationPort = get(["Destination Port", "Dst Port"]);

  // ===== MALWARE =====
  const filePath = get(["File Path (Malware)", "File Path"]);
  const fileName = get(["File name (Malware)", "File Name (Malware)", "File Name"]);
  const fileHash = get(["File Hash (md5/sha256)", "File Hash"]);

  // ===== NOTE (hanya field yang TIDAK ada di header record) =====
  const detailFields = [
    "Computer Name",
    "Event Data Service name",
    "Task",
    "Event Outcome",
    "Event ID",
    "Logon Type",
    "App",
    "State",
    "Malicious Activity",
    "Request URI",
    "URL",
    "Response Code",
    "Request Method",
    "User Agent",
    "SHA 1",
    "Login Result",
    "Authentication name",
    "Source Geographical Location",
  ];
  const note = detailFields
    .map((label) => {
      const v = getBlock(label);
      return v === "-" ? "" : `${label} :\n${v}`;
    })
    .filter(Boolean)
    .join("\n\n") || "-";

  // ===== CREATED BY =====
  // Sengaja dikosongkan supaya diisi manual di Sheets
  const createdBy = "-";

  return {
    eventName,
    idsSignature,
    createdBy,
    ticketCode: get(["Kode Tiket", "No. Tiket", "No Tiket", "Case ID"]),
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
    ipSource: src.ip,
    countryCodeIpSource: src.loc,
    note,
    ipDestination: dst.ip,
    countryCodeIpDestination: dst.loc,
    destinationPort,
    filePath,
    fileName,
    fileHash,
    sourceUsername,
    targetUsername,
    category,
    eventStatus: normStatus(eventStatus),
    responseTeam: "-",
  };
}

const COLUMNS = [
  { key: "no",                       label: "No" },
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
  { key: "responseTeam",             label: "Response tim Pupuk Iskandar Muda" },
];

export function TicketProvider({ children }) {
  const [tickets, setTickets] = useState([]);
  const [rawInput, setRawInput] = useState("");
  const [error, setError] = useState("");

  const addTicket = useCallback((raw) => {
    try {
      const parsed = parseTicketText(raw);
      setTickets((prev) => [...prev, { ...parsed, no: prev.length + 1 }]);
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
    a.download = "pupuk_iskandar_muda_tickets.csv";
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
