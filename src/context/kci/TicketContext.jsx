import { createContext, useContext, useState, useCallback } from "react";

const TicketContext = createContext(null);

function parseTicketText(raw) {
  const get = (patterns, fallback = "-") => {
    for (const pat of patterns) {
      const m = raw.match(pat);
      if (m && m[1]?.trim()) return m[1].trim();
    }
    return fallback;
  };

const getMultiBlock = (label) => {
  const regex = new RegExp(
    `${label}\\s*:\\s*\\n([\\s\\S]*?)(?=\\n[A-Za-z][A-Za-z ]*\\s*:\\s*(?:\\n|$)|\\n=+|$)`,
    "i"
  );

  const match = raw.match(regex);
  if (!match) return [];

  return match[1]
    .split("\n")
    .map((v) => v.trim())
    .filter((v) => v 
      && !v.match(/^=+$/)              // buang baris ====
      && !v.match(/^[A-Za-z][A-Za-z ]*\s*:\s*$/)  // buang pure label
      && !v.match(/^[-*•]?\s*[A-Z][a-z].*\s+SOC\s+/i) // buang baris narasi
    );
};

  const join = (arr) => (arr.length ? arr.join("\n") : "-");

  // Note = hanya field yang TIDAK ada di header record KCI
  const getNoteBlock = (label) => {
    const re = new RegExp(
      `(?:^|\\n)\\s*${label}\\s*:?\\s*([\\s\\S]*?)(?=\\n\\s*(?:={3,}|App\\b|State\\b|Log\\s+Source\\b|File\\s+Path\\b|Request\\s+URI|[A-Za-z][A-Za-z0-9 .()\\/_-]{2,}\\s*:)|$)`,
      "i"
    );
    const m = raw.match(re);
    if (!m) return "-";
    const lines = m[1].split("\n").map((s) => s.trim()).filter(Boolean);
    return lines.length ? lines.join("\n") : "-";
  };
  const noteFields = [
    "App",
    "State",
    "Malicious Activity",
    "File Path",
    "File name",
    "SHA256",
    "SHA 256",
    "SHA 1",
    "MD5",
    "Log Source",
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
  const note = noteFields
    .map((label) => {
      const v = getNoteBlock(label);
      return v === "-" ? "" : `${label} :\n${v}`;
    })
    .filter(Boolean)
    .join("\n\n") || "-";

  // ===== BASIC =====
  const caseId = get([/Case ID\s*:\s*(.+)/i]);
  const securityEvent = get([/Security Event\s*:\s*(.+)/i]);
  const severity = get([/Severity\s*:\s*(.+)/i]);
  const threatCategory = get([/Threat Category\s*:\s*(.+)/i]);
  const statusEvent = get([/Status Event\s*:\s*(.+)/i, /Status\s*:\s*(.+)/i]);
  const waktuDeteksi = get([/Waktu Deteksi\s*:\s*(.+)/i]);
  const stage = get([/Stage\s*:\s*(.+)/i]);
  const tactic = get([/Tactic\s*:\s*(.+)/i]);
  const technique = get([/Technique\s*:\s*(.+)/i]);

  const signatureLines = getMultiBlock("Signature");
const signature = signatureLines.length
  ? signatureLines.join("\n")
  : get([/Signature\s*:\s*(.+)/i]);

  // ===== ACTION (FIXED) =====
  let action = get([/Action\s*:\s*(.+)/i]);
  const lowerAction = action.toLowerCase();

  if (lowerAction.includes("block") && lowerAction.includes("soc")) {
    action = "Block Stellar";
  } else if (lowerAction.includes("menunggu") && lowerAction.includes("konfirmasi")) {
    action = "Menunggu Konfirmasi";
  }

  // ===== SOURCE =====
  const srcIpLines = getMultiBlock("Source IP");
  const srcParsed = srcIpLines.map((line) => {
    const m = line.match(/([\d.]+)\s*\(([^)]+)\)/);
    return {
      ip: m ? m[1] : line,
      country: m ? m[2] : "-",
    };
  });

  const srcHost = join(getMultiBlock("Source Host"));
  const srcPort = join(getMultiBlock("Source Port"));
  const srcReputation = get([/Source Reputation\s*:\s*(.+)/i]);

  // ===== DESTINATION =====
  const dstIpLines = getMultiBlock("Destination IP");
  const dstParsed = dstIpLines.map((line) => {
    const m = line.match(/([\d.]+)\s*\(([^)]+)\)/);
    return {
      ip: m ? m[1] : line,
      country: m ? m[2] : "-",
    };
  });

  const dstHost = join(getMultiBlock("Destination Host"));
  const dstPort = get([/Dst port\s*:\s*(.+)/i, /Destination Port\s*:\s*(.+)/i]);
  const dstReputation = get([/Destination Reputation\s*:\s*(.+)/i]);

  // ===== APP & STATE =====
  const stateRaw = get([/State\s*:\s*(.+)/i]);
  const appRaw = get([/App\s*:\s*(.+)/i]);

  const reason =
    [
      stateRaw !== "-" ? `State : ${stateRaw}` : null,
      appRaw !== "-" ? `App : ${appRaw}` : null,
    ]
      .filter(Boolean)
      .join(" ") || "-";

  // ===== DATE =====
  let eventDate = "-";
  let eventTime = "-";

  if (waktuDeteksi !== "-") {
    const parts = waktuDeteksi.split(" ");
    eventDate = parts[0] || "-";
    eventTime = parts[1] ? parts[1].split(":").slice(0, 2).join(":") : "-";
  }

  return {
    alarmsName: securityEvent,
    exploitSignature: signature,
    createdBy: "-",
    caseId,
    noTiket: get([/No\.?\s*[Tt]iket\s*:\s*(.+)/i]),
    action,

    eventDate,
    eventTime,
    ticketDateTime: waktuDeteksi,

    socResponseTime: "-",
    timeResolution: "-",

    statusTicketing: statusEvent,
    reason,
    note,
    severity,

    ipSource: join(srcParsed.map((x) => x.ip)),
    countryCodeIpSource: join(srcParsed.map((x) => x.country)),
    sourceIpReputations: srcReputation,
    sourcePort: srcPort,
    sourceHost: srcHost,

    stage,
    tactic,
    technique,

    macAddress: "-",
    dnsResolveIp: "-",

    dstHost,
    ipDestination: join(dstParsed.map((x) => x.ip)),
    countryCodeIpDestination: join(dstParsed.map((x) => x.country)),
    destinationPort: dstPort,
    destinationIpReputations: dstReputation,

    threatCategory,

    numberFailed: "-",
    numberSuccessfull: "-",
    actual: "-",
    typical: "-",
    requestUsername: "-",
    requestPassword: "-",
    metadataCVE: "-",
  };
}

const COLUMNS = [
  { key: "alarmsName", label: "Alarms Name" },
  { key: "exploitSignature", label: "Exploit Signature" },
  { key: "createdBy", label: "Created By" },
  { key: "caseId", label: "Case ID" },
  { key: "noTiket", label: "No. tiket" },
  { key: "action", label: "Action" },
  { key: "eventDate", label: "Event Date" },
  { key: "eventTime", label: "Event Time" },
  { key: "eventDate", label: "Event Date" },
  { key: "socResponseTime", label: "SOC Response Time" },

  // ✅ sesuai request: TIDAK DIHAPUS
  { key: "timeResolution", label: "Time Resolution" },
  { key: "timeResolution", label: "Time Resolution" },
  { key: "timeResolution", label: "Time Resolution" },

  { key: "statusTicketing", label: "Status Ticketing" },
  { key: "note", label: "note" },
  { key: "reason", label: "Reason" },
  { key: "severity", label: "Severity" },
  { key: "ipSource", label: "IP Source" },
  { key: "countryCodeIpSource", label: "Country Code IP Source" },
  { key: "sourceIpReputations", label: "Source IP Reputations" },
  { key: "sourcePort", label: "Source Port" },
  { key: "stage", label: "Stage" },
  { key: "tactic", label: "Tactic" },
  { key: "technique", label: "Technique" },
  { key: "macAddress", label: "MAC Address" },
  { key: "dnsResolveIp", label: "DNS & Resolve IP" },
  { key: "sourceHost", label: "Source Host" },
  { key: "dstHost", label: "Dst Host" },
  { key: "ipDestination", label: "IP Destination" },
  { key: "countryCodeIpDestination", label: "Country Code IP Destination" },
  { key: "destinationPort", label: "Destination Port" },
  { key: "destinationIpReputations", label: "Destination IP Reputations" },
  { key: "threatCategory", label: "Threat Category" },
  { key: "numberFailed", label: "Number Failed" },
  { key: "numberSuccessfull", label: "Number Successfull" },
  { key: "actual", label: "Actual" },
  { key: "typical", label: "Typical" },
  { key: "requestUsername", label: "Request Username" },
  { key: "requestPassword", label: "Request Password" },
  { key: "metadataCVE", label: "Metadata CVE" },
];

export function TicketProvider({ children }) {
  const [tickets, setTickets] = useState([]);
  const [rawInput, setRawInput] = useState("");
  const [error, setError] = useState("");

  const addTicket = useCallback((raw) => {
    try {
      const parsed = parseTicketText(raw);
      setTickets((prev) => [...prev, parsed]);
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

  const clearAll = useCallback(() => {
    setTickets([]);
  }, []);

  const exportToCSV = useCallback(() => {
    const header = COLUMNS.map((c) => `"${c.label}"`).join(",");
    const rows = tickets.map((t) =>
      COLUMNS.map((c) =>
        `"${(t[c.key] ?? "-").toString().replace(/"/g, '""')}"`
      ).join(",")
    );

    const csv = [header, ...rows].join("\n");
    const BOM = "\uFEFF";
    const blob = new Blob([BOM + csv], { type: "text/csv;charset=utf-8;" });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "soc_tickets.csv";
    a.click();
    URL.revokeObjectURL(url);
  }, [tickets]);

  return (
    <TicketContext.Provider
      value={{
        tickets,
        rawInput,
        setRawInput,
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
    </TicketContext.Provider>
  );
}

export function useTicket() {
  const ctx = useContext(TicketContext);
  if (!ctx) throw new Error("useTicket must be used inside <TicketProvider>");
  return ctx;
}