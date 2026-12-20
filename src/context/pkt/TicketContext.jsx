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

  // ===== EVENT =====
  const alarmsName = get(["Sec. Event", "Security Event", "Alarms Name"]);
  const idsSignature = get(["IDS Signature", "IDS/IPS Signature", "Signature"]);
  const stage = get(["Stage"]);
  const tactic = get(["Tactic"]);
  const technique = get(["Technique"]);
  const riskCategory = normSeverity(get(["Risk Category", "Category", "Severity", "Kategori"]));
  const eventStatus = normStatus(get(["Status Event", "Event Status", "Status", "Status Ticketing"]));
  const logSource = get(["Log Source"]);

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
    ticketDate = get(["Ticket Date", "Ticket Date (WIB)"]);
    ticketTime = get(["Ticket Time", "Ticket Time (WIB)"]);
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

  // ===== NETWORK / FILE =====
  const src = parseIpBlock(getBlock("Source IP"));
  const dst = parseIpBlock(getBlock("Destination IP"));
  const countryCodeIpSource =
    src.loc !== "-" ? src.loc : get(["Source Country", "Country Code IP Source"]);
  const countryCodeIpDestination =
    dst.loc !== "-" ? dst.loc : get(["Destination Country", "Country Code IP Destination"]);
  const destinationPort = get(["Destination Port", "Dst Port"]);

  const filePath = get(["File Path"]);
  const fileName = get(["File Name", "File name (Malware)", "File Name (Malware)"]);
  const sha256 = get(["SHA256"]);
  const sha1 = get(["SHA 1", "SHA1"]);
  const md5 = get(["MD5"]);

  // ===== NOTED (hanya field yang TIDAK ada di header record) =====
  const notedFields = [
    "State",
    "Request URI",
    "User Agent",
    "Destination Host",
    "Destination Mac",
    "Source Mac",
    "Source Host",
    "Source ASN",
    "Malicious Activity",
    "File Size",
    "Transfer Direction",
    "File ID",
    "Detection Score",
    "Scan Result",
    "URL",
    "Process Name",
    "App",
    "Domain List",
    "Source Reputation",
    "Ids Payload Details Http Url",
    "Metadata Request Forward Addr",
    "Request Method",
    "Response Code",
    "Response Content Type",
    "Computer Name",
    "Event ID",
    "Logon Type",
    "Event Outcome",
  ];
  const noted = notedFields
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
    ticketCode: get(["Kode Tiket", "No. Tiket", "No Tiket", "Case ID"]),
    eventDate,
    eventTime,
    ticketDate,
    ticketTime,
    socResponseTime,
    stage,
    tactic,
    technique,
    logSource,
    ipSource: src.ip,
    countryCodeIpSource,
    noted,
    ipDestination: dst.ip,
    countryCodeIpDestination,
    destinationPort,
    filePath,
    fileName,
    sha256,
    sha1,
    md5,
    riskCategory,
    eventStatus: normStatus(eventStatus),
  };
}

const COLUMNS = [
  { key: "no",                       label: "No" },
  { key: "alarmsName",               label: "Alarms Name" },
  { key: "idsSignature",             label: "IDS Signature" },
  { key: "createdBy",                label: "Created By" },
  { key: "ticketCode",               label: "Kode Tiket" },
  { key: "eventDate",                label: "Event Date (WIB)" },
  { key: "eventTime",                label: "Event Time (WIB)" },
  { key: "ticketDate",               label: "Ticket Date (WIB)" },
  { key: "ticketTime",               label: "Ticket Time (WIB)" },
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
  { key: "destinationPort",          label: "Destination Port" },
  { key: "filePath",                 label: "File Path" },
  { key: "fileName",                 label: "File name (Malware)" },
  { key: "sha256",                   label: "SHA256" },
  { key: "sha1",                     label: "SHA 1" },
  { key: "md5",                      label: "MD5" },
  { key: "riskCategory",             label: "Risk Category" },
  { key: "eventStatus",              label: "Event Status" },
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
    a.download = "pupuk_kaltim_kalimantan_tickets.csv";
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
