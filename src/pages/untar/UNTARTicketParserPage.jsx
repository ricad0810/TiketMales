import { useState, useCallback } from "react";
import { useUNTARTicket } from "../../context/untar/UNTARTicketContext";
import OptionSelect from "../../components/OptionSelect";

const RISK_COLOR = {
  high:     { bg: "bg-red-950/60",     text: "text-red-400",     border: "border-red-500/40"     },
  medium:   { bg: "bg-amber-950/60",   text: "text-amber-400",   border: "border-amber-500/40"   },
  low:      { bg: "bg-emerald-950/60", text: "text-emerald-400", border: "border-emerald-500/40" },
  critical: { bg: "bg-purple-950/60",  text: "text-purple-400",  border: "border-purple-500/40"  },
};

const MULTILINE_KEYS = new Set([
  "signature",
  "ipSource",
  "countryCodeIpSource",
  "hostname",
  "detail",
  "ipDestination",
  "countryCodeIpDestination",
  "destinationPort",
]);

function RiskBadge({ value }) {
  if (!value) return <span className="text-slate-700">-</span>;
  const c = RISK_COLOR[value.toLowerCase()] ?? {
    bg: "bg-slate-800", text: "text-slate-400", border: "border-slate-600",
  };
  return (
    <span className={`inline-block px-2.5 py-px rounded-full text-[10px] font-bold border font-mono whitespace-nowrap ${c.bg} ${c.text} ${c.border}`}>
      {value}
    </span>
  );
}

function StatusBadge({ value }) {
  if (!value) return <span className="text-slate-700">-</span>;
  const isClosed = value.toLowerCase().includes("closed");
  return (
    <span
      className={`inline-block px-2.5 py-px rounded-full text-[10px] font-bold border font-mono whitespace-nowrap ${
        isClosed
          ? "bg-emerald-950/60 text-emerald-400 border-emerald-500/40"
          : "bg-amber-950/60 text-amber-400 border-amber-500/40"
      }`}
    >
      {value}
    </span>
  );
}

export default function UNTARTicketParserPage() {
  const {
    tickets,
    rawInput,
    setRawInput,
    defaultAnalyst,
    setDefaultAnalyst,
    error,
    addTicket,
    removeTicket,
    updateTicket,
    clearAll,
    exportToCSV,
    columns,
  } = useUNTARTicket();

  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedRow, setCopiedRow] = useState(null);

  const formatCellForTSV = useCallback((key, rawVal) => {
    const val = (rawVal ?? "").toString();
    if (!val) return "";
    const escaped = val.replace(/"/g, '""').replace(/\t/g, " ");
    if (MULTILINE_KEYS.has(key) || escaped.includes("\n") || escaped.includes("\r")) {
      return `"${escaped.replace(/\r\n/g, "\n")}"`;
    }
    return escaped;
  }, []);

  const buildTSV = useCallback((rows, includeHeader = true, startColIndex = 0) => {
    const activeCols = columns.slice(startColIndex);
    const header = activeCols.map((c) => c.label).join("\t");
    const body = rows.map((ticket) =>
      activeCols.map((c) => formatCellForTSV(c.key, ticket[c.key])).join("\t")
    );
    return includeHeader ? [header, ...body].join("\n") : body.join("\n");
  }, [columns, formatCellForTSV]);

  const copyAll = useCallback(() => {
    navigator.clipboard.writeText(buildTSV(tickets, true, 0)).then(() => {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2500);
    });
  }, [tickets, buildTSV]);

  const copyRow = useCallback((ticket, idx, startColIndex = 0) => {
    const activeCols = columns.slice(startColIndex);
    const row = activeCols.map((c) => formatCellForTSV(c.key, ticket[c.key])).join("\t");
    const tag = `${idx}-${startColIndex}`;
    navigator.clipboard.writeText(row).then(() => {
      setCopiedRow(tag);
      setTimeout(() => setCopiedRow(null), 2500);
    });
  }, [columns, formatCellForTSV]);

  return (
    <div className="min-h-screen text-slate-300 text-xs font-mono">

      {/* ── Header ── */}
      <div className="gal-panel !rounded-none flex items-center justify-between flex-wrap gap-3 px-7 py-3.5 border-b border-[#3b82f6]/20 !bg-[#050b1c]/85">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-rose-500 to-rose-700 flex items-center justify-center text-lg shrink-0">
            🎓
          </div>
          <div>
            <div className="up-crumb mb-1">SYS <span>/</span> TENANT <span>/</span> PARSER</div>
            <div className="gal-star text-[18px] leading-tight">
              SOC Ticket Parser — UNTAR
            </div>
            <div className="text-xs text-slate-500 font-serif">
              Universitas Tarumanagara
            </div>
          </div>
        </div>

        {tickets.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={copyAll}
              className={`px-4 py-1.5 rounded-md text-[11px] font-bold border transition-all cursor-pointer ${
                copiedAll
                  ? "border-emerald-500/50 bg-emerald-950/60 text-emerald-400"
                  : "border-rose-500/40 bg-rose-950/40 text-rose-300 hover:bg-rose-900/50"
              }`}
            >
              {copiedAll ? "✓ Tersalin!" : "⎘ Copy Semua ke Sheets"}
            </button>
            <button
              onClick={exportToCSV}
              className="px-4 py-1.5 rounded-md text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all cursor-pointer"
            >
              ↓ Export CSV
            </button>
            <button
              onClick={clearAll}
              className="px-4 py-1.5 rounded-md text-[11px] border border-red-500/40 text-red-400 hover:bg-red-950/40 transition-all cursor-pointer"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      <div className="w-full px-5 py-6 box-border">

        {/* ── Hint Banner ── */}
        {tickets.length > 0 && (
          <div className="flex gap-2.5 items-start bg-rose-950/30 border border-rose-500/25 rounded-lg px-4 py-3 mb-5 text-[11px] text-rose-200/90 leading-relaxed">
            <span className="shrink-0">💡</span>
            <span>
              <span className="text-rose-100 font-bold">Cara copy ke Google Sheets UNTAR:</span><br />
              • <span className="text-rose-300 font-bold">⎘ Copy Semua ke Sheets</span> → buka Google Sheets → klik sel <span className="text-rose-300 font-bold">A1</span> → <span className="text-rose-300 font-bold">Ctrl+V</span> (30 kolom A–AD dengan header).<br />
              • <span className="text-rose-300 font-bold">⎘</span> per baris → paste di kolom <span className="text-rose-300 font-bold">A</span>, atau <span className="text-rose-300 font-bold">B→AD</span> untuk paste langsung mulai kolom <span className="text-rose-300 font-bold">Alarms Name</span>.
            </span>
          </div>
        )}

        {/* ── Input ── */}
        <div className="bg-slate-900/70 border border-slate-700/50 rounded-xl p-5 mb-5">
          <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
            <div className="font-bold text-slate-200 text-[13px] font-serif">
              📋 Paste Reportan UNTAR
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="untar-analyst" className="text-[10px] text-slate-400">
                Created By (Default):
              </label>
              <input
                id="untar-analyst"
                type="text"
                value={defaultAnalyst}
                onChange={(e) => setDefaultAnalyst(e.target.value)}
                placeholder="mis. Dhani / Rizky"
                className="bg-[#0d1117]/90 border border-slate-700/60 rounded-md px-2.5 py-1 text-[11px] text-slate-200 outline-none focus:border-rose-500/50 w-40"
              />
            </div>
          </div>

          <textarea
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={
              "Paste teks reportan UNTAR di sini...\n\n" +
              "Ticket Id :  2026/17-12/002\n" +
              "Security Event : Sensitive or Hidden File Request Answered with HTTP 200 and Allowed by WAF\n" +
              "Dashboard : F5 WAF\n" +
              "Severity : Low\n" +
              "Status Event : Inprogress\n" +
              "Waktu Deteksi :Dec 17, 2026 @ 14:19:17.599\n..."
            }
            className="w-full min-h-[210px] bg-[#0d1117]/90 border border-slate-700/60 rounded-lg text-slate-300 text-[11px] font-mono p-3 resize-y outline-none leading-relaxed focus:border-rose-500/50 transition-colors"
          />

          {error && (
            <div className="mt-2 text-red-400 text-[11px] bg-red-950/50 border border-red-500/30 rounded-md px-3 py-2">
              ⚠ {error}
            </div>
          )}

          <div className="mt-3 flex justify-end">
            <button
              onClick={() => rawInput.trim() && addTicket(rawInput)}
              disabled={!rawInput.trim()}
              className={`px-5 py-2 rounded-lg text-[12px] font-bold transition-all ${
                rawInput.trim()
                  ? "bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                  : "bg-slate-800 text-slate-600 cursor-not-allowed"
              }`}
            >
              + Parse Ticket
            </button>
          </div>
        </div>

        {/* ── Stats ── */}
        {tickets.length > 0 && (
          <div className="flex gap-2.5 mb-5 flex-wrap">
            {[
              {
                label: "Total Tickets",
                value: tickets.length,
                color: "text-rose-400",
                top: "border-rose-400",
              },
              {
                label: "High / Critical",
                value: tickets.filter((t) => ["high", "critical"].includes((t.riskCategory || "").toLowerCase())).length,
                color: "text-red-400",
                top: "border-red-400",
              },
              {
                label: "Closed",
                value: tickets.filter((t) => (t.eventStatus || "").toLowerCase().includes("closed")).length,
                color: "text-emerald-400",
                top: "border-emerald-400",
              },
              {
                label: "Inprogress / Open",
                value: tickets.filter((t) => !(t.eventStatus || "").toLowerCase().includes("closed")).length,
                color: "text-amber-400",
                top: "border-amber-400",
              },
            ].map((s) => (
              <div
                key={s.label}
                className={`bg-slate-900/70 border border-slate-700/50 rounded-lg px-4 py-3 min-w-[110px] flex-1 border-t-2 ${s.top}`}
              >
                <div className={`text-xl font-bold font-mono ${s.color}`}>{s.value}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* ── Table ── */}
        {tickets.length > 0 ? (
          <div className="bg-slate-900/70 border border-slate-700/50 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700/50 text-[10px] text-slate-500">
              {tickets.length} ticket(s) — 30 kolom (No → Response by UNTAR)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px] font-mono">
                <thead>
                  <tr className="bg-[#0d1117]/80">
                    <th className="px-3 py-2.5 text-center text-slate-500 font-bold border-b border-slate-700/50 min-w-[130px]">
                      Aksi
                    </th>
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        className="px-3 py-2.5 text-left text-slate-400 font-bold border-b border-slate-700/50 whitespace-nowrap min-w-[100px]"
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket, idx) => (
                    <tr
                      key={idx}
                      className={`border-b border-slate-800/60 ${
                        idx % 2 === 0 ? "bg-slate-900/40" : "bg-slate-800/20"
                      } hover:bg-slate-700/20 transition-colors`}
                    >
                      <td className="px-3 py-2.5 text-center whitespace-nowrap align-top">
                        <button
                          onClick={() => copyRow(ticket, idx, 0)}
                          title="Copy seluruh baris (kolom A–AD)"
                          className={`mr-1 px-2 py-1 rounded border text-[10px] transition-all cursor-pointer ${
                            copiedRow === `${idx}-0`
                              ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-400"
                              : "bg-transparent border-slate-700/60 text-rose-300 hover:border-rose-500/40"
                          }`}
                        >
                          {copiedRow === `${idx}-0` ? "✓" : "⎘"}
                        </button>
                        <button
                          onClick={() => copyRow(ticket, idx, 1)}
                          title="Copy data tanpa kolom No (kolom B–AD)"
                          className={`mr-1 px-2 py-1 rounded border text-[10px] transition-all cursor-pointer ${
                            copiedRow === `${idx}-1`
                              ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-400"
                              : "bg-transparent border-slate-700/60 text-blue-400 hover:border-blue-500/40"
                          }`}
                        >
                          {copiedRow === `${idx}-1` ? "✓" : "B→AD"}
                        </button>
                        <button
                          onClick={() => removeTicket(idx)}
                          title="Hapus baris"
                          className="px-2 py-1 rounded border border-slate-700/60 text-red-400 hover:border-red-500/40 hover:bg-red-950/40 text-[10px] transition-all cursor-pointer"
                        >
                          ×
                        </button>
                      </td>

                      {columns.map((col) => {
                        const val = (ticket[col.key] ?? "").toString();

                        if (col.key === "riskCategory") {
                          return (
                            <td key={col.key} className="px-3 py-2.5 whitespace-nowrap align-top">
                              <OptionSelect columnKey="riskCategory" value={val} onChange={(v) => updateTicket(idx, col.key, v)} ariaLabel="Pilih Risk Category" />
                            </td>
                          );
                        }

                        if (col.key === "eventStatus") {
                          return (
                            <td key={col.key} className="px-3 py-2.5 whitespace-nowrap align-top">
                              <OptionSelect columnKey="eventStatus" value={val} onChange={(v) => updateTicket(idx, col.key, v)} ariaLabel="Pilih Event Status" />
                            </td>
                          );
                        }

                        const isMultiLine = MULTILINE_KEYS.has(col.key);

                        return (
                          <td
                            key={col.key}
                            title={val || "-"}
                            className={`px-3 py-2.5 align-top ${
                              isMultiLine
                                ? "whitespace-pre-line break-words min-w-[220px] max-w-[320px] leading-relaxed"
                                : "whitespace-nowrap max-w-[220px] overflow-hidden text-ellipsis"
                            } ${!val ? "text-slate-700" : "text-slate-300"}`}
                          >
                            {val || "-"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="text-center py-14 bg-slate-900/50 border border-dashed border-slate-700/40 rounded-xl">
            <div className="text-4xl mb-3">🎓</div>
            <div className="text-[13px] font-bold text-slate-500 font-serif mb-1.5">Belum ada ticket UNTAR</div>
            <div className="text-[11px] text-slate-600">Paste reportan UNTAR di atas lalu klik "+ Parse Ticket"</div>
          </div>
        )}

      </div>
    </div>
  );
}
