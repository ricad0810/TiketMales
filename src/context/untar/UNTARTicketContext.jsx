import { createContext, useContext, useState, useCallback } from "react";

const UNTARTicketContext = createContext(null);

// ─── helpers ─────────────────────────────────────────────────────────────────

function extractBlock(raw, labelPattern) {
  const m = raw.match(labelPattern);
  if (!m) return [];

  const after = raw.slice(m.index + m[0].length);
  const lines = after.split("\n");
  const results = [];

  // Ambil nilai inline di baris yang sama jika ada
  const firstLineEnd = after.indexOf("\n");
  const inlinePart = (firstLineEnd === -1 ? after : after.slice(0, firstLineEnd)).trim();
  if (inlinePart && !/^={3,}/.test(inlinePart)) {
    results.push(inlinePart);
    return results;
  }

  for (const line of lines.slice(1)) {
    const t = line.trim();
    if (!t) {
      if (results.length > 0) break;
      continue;
    }
    if (/^={3,}/.test(t)) break;
    if (/^(?!https?:)[A-Za-z][\w &.()-]*\s*:(?:\s|$)/.test(t)) break;
    results.push(t);
  }
  return results.filter(Boolean);
}

function extractFirst(raw, labelPattern, fallback = "") {
  const lines = extractBlock(raw, labelPattern);
  return lines.length > 0 ? lines[0] : fallback;
}

function getMultiBlock(raw, labelPattern, mapFn = (l) => l, fallback = "") {
  const lines = extractBlock(raw, labelPattern);
  const results = lines.map(mapFn).filter(Boolean);
  return results.length > 0 ? results.join("\n") : fallback;
}

const MONTH_MAP = {
  jan: "01", january: "01", januari: "01",
  feb: "02", february: "02", februari: "02",
  mar: "03", march: "03", maret: "03",
  apr: "04", april: "04",
  may: "05", mei: "05",
  jun: "06", june: "06", juni: "06",
  jul: "07", july: "07", juli: "07",
  aug: "08", august: "08", agustus: "08", agu: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10", oktober: "10", okt: "10",
  nov: "11", november: "11",
  dec: "12", december: "12", desember: "12", des: "12",
};

function parseWaktuDeteksi(rawStr) {
  if (!rawStr) return { date: "", time: "" };

  // Format 1: "Dec 17, 2026 @ 14:19:17.599"
  const mAt = rawStr.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})\s*@\s*(\d{1,2}):(\d{2})/);
  if (mAt) {
    const mon = MONTH_MAP[mAt[1].toLowerCase()];
    const dd  = mAt[2].padStart(2, "0");
    const yyyy = mAt[3];
    const hh  = String(Number(mAt[4])); // Google Sheets style: "9:29" / "14:19"
    const mm  = mAt[5];
    return {
      date: mon ? `${yyyy}-${mon}-${dd}` : `${yyyy}-${mAt[1]}-${dd}`,
      time: `${hh}:${mm}`,
    };
  }

  // Format 2: "2026-12-17 14:19:17" or "17/12/2026 14:19"
  const mIso = rawStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+|T)(\d{1,2}):(\d{2})/);
  if (mIso) {
    return {
      date: `${mIso[1]}-${mIso[2].padStart(2, "0")}-${mIso[3].padStart(2, "0")}`,
      time: `${String(Number(mIso[4]))}:${mIso[5]}`,
    };
  }

  const mDmy = rawStr.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})\s+(\d{1,2}):(\d{2})/);
  if (mDmy) {
    return {
      date: `${mDmy[3]}-${mDmy[2].padStart(2, "0")}-${mDmy[1].padStart(2, "0")}`,
      time: `${String(Number(mDmy[4]))}:${mDmy[5]}`,
    };
  }

  return { date: rawStr, time: "" };
}

function isPrivateIP(ip) {
  if (!ip) return false;
  const firstIp = ip.split("\n")[0].trim();
  if (/^10\./.test(firstIp)) return true;
  if (/^192\.168\./.test(firstIp)) return true;
  if (/^127\./.test(firstIp)) return true;
  const m172 = firstIp.match(/^172\.(\d+)\./);
  if (m172) {
    const oct = Number(m172[1]);
    if (oct >= 16 && oct <= 31) return true;
  }
  return false;
}

function capitalizeWord(val) {
  if (!val) return "";
  const trimmed = val.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

// ─── main parser ─────────────────────────────────────────────────────────────

function parseTicketUNTAR(raw, defaultCreatedBy = "") {
  const alarmsName =
    extractFirst(raw, /(?:^|\n)\s*Security\s*Event\s*:/i) ||
    extractFirst(raw, /(?:^|\n)\s*Sec\.?\s*Event\s*:/i);

  const signature = getMultiBlock(raw, /(?:^|\n)\s*Signature\s*:/i);

  // Created By dikosongkan supaya diisi manual di Sheets
  const createdBy = "-";

  const dashboardConsole =
    extractFirst(raw, /(?:^|\n)\s*Dashboard(?:\s*\/?\s*Console)?\s*:/i) ||
    extractFirst(raw, /(?:^|\n)\s*Detection\s*Source\s*:/i);

  const kodeTiket =
    extractFirst(raw, /(?:^|\n)\s*Ticket\s*Id\s*:/i) ||
    extractFirst(raw, /(?:^|\n)\s*No\.?\s*Tiket\s*:/i) ||
    extractFirst(raw, /(?:^|\n)\s*Case\s*ID\s*:/i);

  let action = extractFirst(raw, /(?:^|\n)\s*Action\s*:/i);
  if (!action) {
    action = extractFirst(raw, /(?:^|\n)\s*Noted\s*:/i);
  }

  const waktuDeteksi =
    extractFirst(raw, /(?:^|\n)\s*Waktu\s*Deteksi\s*:/i) ||
    extractFirst(raw, /(?:^|\n)\s*Timestamp\s*:/i);
  const { date: eventDate, time: eventTime } = parseWaktuDeteksi(waktuDeteksi);

  const ticketDate = extractFirst(raw, /(?:^|\n)\s*Ticket\s*Date(?:\s*\(WIB\))?\s*:/i);
  const ticketTime = extractFirst(raw, /(?:^|\n)\s*Ticket\s*Time(?:\s*\(WIB\))?\s*:/i);
  const socResponseTime = extractFirst(raw, /(?:^|\n)\s*SOC\s*Response\s*Time\s*:/i);
  const timeResolution1 = "";
  const timeResolution2 = "";

  const logSource = extractFirst(raw, /(?:^|\n)\s*Log\s*Source\s*:/i);

  // Source IP & Country
  const ipSource = getMultiBlock(raw, /(?:^|\n)\s*Source\s*IP\s*:/i, (l) => {
    const m = l.match(/([\d.]+)/);
    return m ? m[1] : l;
  });

  let countryCodeIpSource = getMultiBlock(raw, /(?:^|\n)\s*Source\s*Country\s*:/i);
  if (!countryCodeIpSource) {
    countryCodeIpSource = getMultiBlock(raw, /(?:^|\n)\s*Source\s*IP\s*:/i, (l) => {
      const m = l.match(/\(([^)]+)\)/);
      return m ? m[1].trim() : null;
    });
  }

  const hostname =
    getMultiBlock(raw, /(?:^|\n)\s*Source\s*Host(?:name)?\s*:/i) ||
    getMultiBlock(raw, /(?:^|\n)\s*Hostname\s*:/i);

  // Detail block: hanya field yang TIDAK ada di header record UNTAR
  const dstHost      = getMultiBlock(raw, /(?:^|\n)\s*Destination\s*Host\s*:/i);
  const urlVal       = getMultiBlock(raw, /(?:^|\n)\s*URL\s*:/i);
  const uriVal       = getMultiBlock(raw, /(?:^|\n)\s*(?:Request\s+URI|URI)\s*:?/i);
  const methodVal    = getMultiBlock(raw, /(?:^|\n)\s*(?:Request\s+Method|Method)\s*:/i);
  const respCodeVal  = getMultiBlock(raw, /(?:^|\n)\s*Response\s*Code\s*:/i);
  const userAgentVal = getMultiBlock(raw, /(?:^|\n)\s*User\s*Agent\s*:/i);
  const payloadVal   = getMultiBlock(raw, /(?:^|\n)\s*Payload\s*:/i);
  const maliciousVal = getMultiBlock(raw, /(?:^|\n)\s*Malicious\s*Activity\s*:/i);
  const appVal       = getMultiBlock(raw, /(?:^|\n)\s*App\s*:?/i);
  const stateVal     = getMultiBlock(raw, /(?:^|\n)\s*State\s*:/i);

  const detailParts = [];
  if (dstHost)      detailParts.push(`Destination Host :\n${dstHost}`);
  if (urlVal)       detailParts.push(`URL :\n${urlVal}`);
  if (methodVal)    detailParts.push(`Request Method :\n${methodVal}`);
  if (uriVal)       detailParts.push(`Request URI :\n${uriVal}`);
  if (respCodeVal)  detailParts.push(`Response Code :\n${respCodeVal}`);
  if (userAgentVal) detailParts.push(`User Agent :\n${userAgentVal}`);
  if (payloadVal)   detailParts.push(`Payload :\n${payloadVal}`);
  if (maliciousVal) detailParts.push(`Malicious Activity :\n${maliciousVal}`);
  if (appVal)       detailParts.push(`App :\n${appVal}`);
  if (stateVal)     detailParts.push(`State :\n${stateVal}`);
  const detail = detailParts.join("\n\n") || "-";

  // Destination IP & Country
  const ipDestination = getMultiBlock(raw, /(?:^|\n)\s*Destination\s*IP\s*:/i, (l) => {
    const m = l.match(/([\d.]+)/);
    return m ? m[1] : l;
  });

  let countryCodeIpDestination = getMultiBlock(raw, /(?:^|\n)\s*Destination\s*Country\s*:/i);
  if (!countryCodeIpDestination) {
    countryCodeIpDestination = getMultiBlock(raw, /(?:^|\n)\s*Destination\s*IP\s*:/i, (l) => {
      const m = l.match(/\(([^)]+)\)/);
      return m ? m[1].trim() : null;
    });
  }
  if (!countryCodeIpDestination && isPrivateIP(ipDestination)) {
    countryCodeIpDestination = "Internal";
  }

  const destinationPort = getMultiBlock(raw, /(?:^|\n)\s*Destination\s*Port\s*:/i);

  const filePath = getMultiBlock(raw, /(?:^|\n)\s*File\s*Path\s*:/i);
  const fileName = getMultiBlock(raw, /(?:^|\n)\s*File\s*Name(?:\s*\(Malware\))?\s*:/i);
  const md5Crc   = extractFirst(raw, /(?:^|\n)\s*MD5(?:\/CRC)?\s*:/i);
  const sha1     = extractFirst(raw, /(?:^|\n)\s*SHA-?1\s*:/i);
  const sha2     = extractFirst(raw, /(?:^|\n)\s*SHA-?2(?:56)?\s*:/i);

  const severityRaw =
    extractFirst(raw, /(?:^|\n)\s*Severity\s*:/i) ||
    extractFirst(raw, /(?:^|\n)\s*Risk\s*Category\s*:/i);
  const riskCategory = capitalizeWord(severityRaw);

  const statusRaw =
    extractFirst(raw, /(?:^|\n)\s*Status\s*Event\s*:/i) ||
    extractFirst(raw, /(?:^|\n)\s*Event\s*Status\s*:/i) ||
    extractFirst(raw, /(?:^|\n)\s*Status\s*:/i);
  const eventStatus = statusRaw ? capitalizeWord(statusRaw) : "";

  const responseByUntar = extractFirst(raw, /(?:^|\n)\s*Response\s*by\s*UNTAR\s*:/i);

  return {
    alarmsName,
    signature,
    createdBy,
    dashboardConsole,
    kodeTiket,
    action,
    eventDate,
    eventTime,
    ticketDate,
    ticketTime,
    socResponseTime,
    timeResolution1,
    timeResolution2,
    logSource,
    ipSource,
    countryCodeIpSource,
    hostname,
    detail,
    ipDestination,
    countryCodeIpDestination,
    destinationPort,
    filePath,
    fileName,
    md5Crc,
    sha1,
    sha2,
    riskCategory,
    eventStatus,
    responseByUntar,
  };
}

// ─── column definition (30 kolom A..AD sesuai Google Sheets UNTAR) ───────────

const COLUMNS = [
  { key: "no",                       label: "No" },
  { key: "alarmsName",               label: "Alarms Name" },
  { key: "signature",                label: "Signature" },
  { key: "createdBy",                label: "Created By" },
  { key: "dashboardConsole",         label: "Dashboard Console" },
  { key: "kodeTiket",                label: "Kode Tiket" },
  { key: "action",                   label: "Action" },
  { key: "eventDate",                label: "Event Date (WIB)" },
  { key: "eventTime",                label: "Event Time (WIB)" },
  { key: "ticketDate",               label: "Ticket Date (WIB)" },
  { key: "ticketTime",               label: "Ticket Time (WIB)" },
  { key: "socResponseTime",          label: "SOC Response Time" },
  { key: "timeResolution1",          label: "Time Resolution" },
  { key: "timeResolution2",          label: "Time Resolution" },
  { key: "logSource",                label: "Log Source" },
  { key: "ipSource",                 label: "IP Source" },
  { key: "countryCodeIpSource",      label: "Country Code IP Source" },
  { key: "hostname",                 label: "Hostname" },
  { key: "detail",                   label: "Detail" },
  { key: "ipDestination",            label: "IP Destination" },
  { key: "countryCodeIpDestination", label: "Country Code IP Destination" },
  { key: "destinationPort",          label: "Destination Port" },
  { key: "filePath",                 label: "File Path" },
  { key: "fileName",                 label: "File name (Malware)" },
  { key: "md5Crc",                   label: "MD5/CRC" },
  { key: "sha1",                     label: "SHA-1" },
  { key: "sha2",                     label: "SHA2" },
  { key: "riskCategory",             label: "Risk Category" },
  { key: "eventStatus",              label: "Event Status" },
  { key: "responseByUntar",          label: "Response by UNTAR" },
];

// ─── provider ─────────────────────────────────────────────────────────────────

export function TicketProvider({ children }) {
  const [tickets, setTickets] = useState([]);
  const [rawInput, setRawInput] = useState("");
  const [defaultAnalyst, setDefaultAnalyst] = useState(() => {
    try {
      return localStorage.getItem("untar_default_analyst") || "";
    } catch {
      return "";
    }
  });
  const [error, setError] = useState("");

  const updateDefaultAnalyst = useCallback((val) => {
    setDefaultAnalyst(val);
    try {
      localStorage.setItem("untar_default_analyst", val);
    } catch {
      // ignore storage errors
    }
  }, []);

  const addTicket = useCallback((raw) => {
    try {
      const parsed = parseTicketUNTAR(raw, defaultAnalyst);
      setTickets((prev) => [...prev, { ...parsed, no: String(prev.length + 1) }]);
      setRawInput("");
      setError("");
    } catch {
      setError("Gagal parse ticket UNTAR. Pastikan format sudah benar.");
    }
  }, [defaultAnalyst]);

  const removeTicket = useCallback((index) => {
    setTickets((prev) =>
      prev
        .filter((_, i) => i !== index)
        .map((t, i) => ({ ...t, no: String(i + 1) }))
    );
  }, []);

  // Dropdown Risk Category / Event Status: update value baris tanpa re-parse
  const updateTicket = useCallback((index, key, value) => {
    setTickets((prev) => prev.map((t, i) => (i === index ? { ...t, [key]: value } : t)));
  }, []);

  const clearAll = useCallback(() => {
    setTickets([]);
  }, []);

  const exportToCSV = useCallback(() => {
    const header = COLUMNS.map((c) => `"${c.label}"`).join(",");
    const rows = tickets.map((t) =>
      COLUMNS.map((c) => `"${(t[c.key] ?? "").toString().replace(/"/g, '""')}"`).join(",")
    );
    const csv = [header, ...rows].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "untar_tickets.csv";
    a.click();
    URL.revokeObjectURL(url);
  }, [tickets]);

  return (
    <UNTARTicketContext.Provider
      value={{
        tickets,
        rawInput,
        setRawInput,
        defaultAnalyst,
        setDefaultAnalyst: updateDefaultAnalyst,
        error,
        addTicket,
        removeTicket,
        updateTicket,
        clearAll,
        exportToCSV,
        columns: COLUMNS,
      }}
    >
      {children}
    </UNTARTicketContext.Provider>
  );
}

export function useUNTARTicket() {
  const ctx = useContext(UNTARTicketContext);
  if (!ctx) throw new Error("useUNTARTicket must be used inside <TicketProvider>");
  return ctx;
}
