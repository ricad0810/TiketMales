import { useState, useCallback } from "react";
import { useTicket } from "../../context/pimaceh/TicketContext";
import OptionSelect from "../../components/OptionSelect";

export default function TicketParserPage() {
  const { tickets, rawInput, setRawInput, error, addTicket, removeTicket, updateTicket, clearAll, exportToCSV, columns } = useTicket();
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedRow, setCopiedRow] = useState(null);

  const escapeCell = useCallback((val) => {
    const s = (val ?? "-").toString().replace(/\t|\r/g, " ");
    return s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
  }, []);

  const buildTSV = useCallback((rows, includeHeader = true) => {
    const header = columns.map((c) => escapeCell(c.label)).join("\t");
    const body = rows.map((ticket) => columns.map((c) => escapeCell(ticket[c.key])).join("\t"));
    return includeHeader ? [header, ...body].join("\n") : body.join("\n");
  }, [columns, escapeCell]);

  const copyAll = useCallback(() => {
    navigator.clipboard.writeText(buildTSV(tickets, true)).then(() => {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2500);
    });
  }, [tickets, buildTSV]);

  const copyRow = useCallback((ticket, idx) => {
    const row = columns.map((c) => escapeCell(ticket[c.key])).join("\t");
    navigator.clipboard.writeText(row).then(() => {
      setCopiedRow(idx);
      setTimeout(() => setCopiedRow(null), 2500);
    });
  }, [columns, escapeCell]);

  return (
    <div className="min-h-screen text-slate-300 text-xs font-mono">

      {/* ── Header ── */}
      <div className="gal-panel !rounded-none flex items-center justify-between flex-wrap gap-3 px-7 py-3.5 border-b border-[#6ee6ff]/20 !bg-[#050b1c]/85">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-lg shrink-0">
            🌿
          </div>
          <div>
            <div className="up-crumb mb-1">SYS <span>/</span> TENANT <span>/</span> PARSER</div>
            <div className="gal-star text-[18px] leading-tight">
              SOC Ticket Parser — Pupuk Iskandar Muda-Aceh
            </div>
            <div className="text-xs text-slate-500 font-serif">
              PT Pupuk Iskandar Muda (Aceh)
            </div>
          </div>
        </div>

        {tickets.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={copyAll}
              className={`px-4 py-1.5 rounded-md text-[11px] font-bold border transition-all
                ${copiedAll
                  ? "border-emerald-500/50 bg-emerald-950/60 text-emerald-400"
                  : "border-blue-500/40 bg-blue-950/50 text-blue-400 hover:bg-blue-900/50"}`}
            >
              {copiedAll ? "✓ Tersalin!" : "⎘ Copy Semua ke Sheets"}
            </button>
            <button
              onClick={exportToCSV}
              className="px-4 py-1.5 rounded-md text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all"
            >
              ↓ Export CSV
            </button>
            <button
              onClick={clearAll}
              className="px-4 py-1.5 rounded-md text-[11px] border border-red-500/40 text-red-400 hover:bg-red-950/40 transition-all"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      <div className="w-full px-5 py-6 box-border">

        {/* ── Hint Banner ── */}
        {tickets.length > 0 && (
          <div className="flex gap-2.5 items-start bg-blue-950/40 border border-blue-500/25 rounded-lg px-4 py-3 mb-5 text-[11px] text-blue-300 leading-relaxed">
            <span className="shrink-0">💡</span>
            <span>
              <span className="text-blue-200 font-bold">Cara copy ke Google Sheets:</span><br />
              • <span className="text-blue-400 font-bold">⎘ Copy Semua ke Sheets</span> → buka Google Sheets → klik sel <span className="text-blue-400 font-bold">A1</span> → <span className="text-blue-400 font-bold">Ctrl+V</span> (paste dengan header {columns.length} kolom).<br />
              • <span className="text-blue-400 font-bold">⎘</span> per baris → paste di baris kosong pada sheet yang sudah ada header.<br />
              • Bisa juga paste <span className="text-blue-400 font-bold">baris record TSV/CSV</span> (header + 28 kolom) — semua baris ke-parse sekaligus.<br />
              • <span className="text-blue-400 font-bold">Category</span>, <span className="text-blue-400 font-bold">Severity</span> &amp; <span className="text-blue-400 font-bold">Event Status</span> tinggal pilih dari dropdown di tabel — hasilnya ikut tersalin/ter-export.<br />
              • <span className="text-blue-400 font-bold">Note</span> hanya field yang tidak ada di header (Computer Name, Event ID, Logon Type, App, dll.); field yang punya kolom (termasuk Source/Target Username) tetap di kolomnya.
            </span>
          </div>
        )}

        {/* ── Input ── */}
        <div className="bg-slate-900/70 border border-slate-700/50 rounded-xl p-5 mb-5">
          <div className="font-bold text-slate-200 text-[13px] font-serif mb-3">📋 Paste Ticket SOC — Pupuk Iskandar Muda-Aceh</div>
          <textarea
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={"Paste teks ticket Pupuk Iskandar Muda-Aceh atau baris record TSV/CSV di sini...\n\nSec. Event : User Asset Access Anomaly\nStage: Propagation\nTactic: XDR UBA (XTA0004)\nTechnique: XDR Asset Anomaly (XT4004)\nCategory : Medium\nStatus Event : InProgress\nWaktu Deteksi : 2026-12-18 08:54:04\nAction : menunggu konfirmasi/tindak lanjut\n\nSource IP :\n10.13.1.235\n(Internal)\n\nSource User :\ne05122060\n\nComputer Name :\nPIMAD1\n\nTarget Username :\ne05122060\n\nEvent ID :\n4624\n\nLogon type :\n3\n\nEvent Data Authentication :\nKerberos\n\nApp :\nwindowslogin\n\nLog Source :\nwindows_agent"}
            className="w-full min-h-[200px] bg-[#0d1117]/90 border border-slate-700/60 rounded-lg text-slate-300 text-[11px] font-mono p-3 resize-y outline-none leading-relaxed focus:border-blue-500/50 transition-colors"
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
              className={`px-5 py-2 rounded-lg text-[12px] font-bold transition-all
                ${rawInput.trim()
                  ? "bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
                  : "bg-slate-800 text-slate-600 cursor-not-allowed"}`}
            >
              + Parse Ticket
            </button>
          </div>
        </div>

        {/* ── Stats ── */}
        {tickets.length > 0 && (
          <div className="flex gap-2.5 mb-5 flex-wrap">
            {[
              { label: "Total Tickets", value: tickets.length,                                                                         color: "text-blue-400",    top: "border-blue-400"    },
              { label: "High Risk",     value: tickets.filter(t => ["high"].includes((t.category||"").toLowerCase()) || ["high"].includes((t.severity||"").toLowerCase())).length, color: "text-red-400", top: "border-red-400" },
              { label: "Closed",        value: tickets.filter(t => (t.eventStatus||"").toLowerCase().includes("closed")).length,       color: "text-emerald-400", top: "border-emerald-400" },
              { label: "In Progress",   value: tickets.filter(t => (t.eventStatus||"").toLowerCase().includes("progress")).length,     color: "text-amber-400",   top: "border-amber-400"   },
            ].map((s) => (
              <div key={s.label}
                className={`bg-slate-900/70 border border-slate-700/50 rounded-lg px-4 py-3 min-w-[110px] flex-1 border-t-2 ${s.top}`}>
                <div className={`text-xl font-bold font-mono ${s.color}`}>{s.value}</div>
                <div className="text-[10px] text-slate-600 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* ── Table ── */}
        {tickets.length > 0 ? (
          <div className="bg-slate-900/70 border border-slate-700/50 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700/50 text-[10px] text-slate-500">
              {tickets.length} ticket(s) — {columns.length} kolom — copy per baris atau semua sekaligus
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px] font-mono">
                <thead>
                  <tr className="bg-[#0d1117]/80">
                    <th className="px-3 py-2.5 text-center text-slate-600 font-bold border-b border-slate-700/50 min-w-[80px]">Aksi</th>
                    <th className="px-3 py-2.5 text-left text-slate-600 font-bold border-b border-slate-700/50 whitespace-nowrap">#</th>
                    {columns.map((col) => (
                      <th key={col.key} title={col.label} className="px-3 py-2.5 text-left text-slate-500 font-bold border-b border-slate-700/50 whitespace-nowrap min-w-[110px]">
                        {col.label.replace(/\n/g, " ")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket, idx) => (
                    <tr key={idx}
                      className={`border-b border-slate-800/60 ${idx % 2 === 0 ? "bg-slate-900/40" : "bg-slate-800/20"} hover:bg-slate-700/20 transition-colors`}>
                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        <button
                          onClick={() => copyRow(ticket, idx)}
                          title="Copy baris ini — paste di Google Sheets"
                          className={`mr-1.5 px-2.5 py-1 rounded border text-[10px] transition-all
                            ${copiedRow === idx
                              ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-400"
                              : "bg-transparent border-slate-700/60 text-blue-400 hover:border-blue-500/40"}`}
                        >
                          {copiedRow === idx ? "✓" : "⎘"}
                        </button>
                        <button
                          onClick={() => removeTicket(idx)}
                          title="Hapus baris"
                          className="px-2.5 py-1 rounded border border-slate-700/60 text-red-400 hover:border-red-500/40 hover:bg-red-950/40 text-[10px] transition-all"
                        >
                          ×
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 font-bold">{ticket.no ?? idx + 1}</td>
                      {columns.map((col) => {
                        const val = ticket[col.key] ?? "-";
                        const isMultiLine = [
                          "idsSignature", "tactic", "technique", "note", "filePath", "fileHash",
                          "ipSource", "countryCodeIpSource", "ipDestination", "countryCodeIpDestination",
                          "sourceUsername", "targetUsername",
                        ].includes(col.key);
                        if (col.key === "category") return (
                          <td key={col.key} className="px-3 py-2.5 whitespace-nowrap">
                            <OptionSelect columnKey="category" value={val} onChange={(v) => updateTicket(idx, col.key, v)} ariaLabel="Pilih Category" />
                          </td>
                        );
                        if (col.key === "severity") return (
                          <td key={col.key} className="px-3 py-2.5 whitespace-nowrap">
                            <OptionSelect columnKey="severity" value={val} onChange={(v) => updateTicket(idx, col.key, v)} ariaLabel="Pilih Severity" />
                          </td>
                        );
                        if (col.key === "eventStatus") return (
                          <td key={col.key} className="px-3 py-2.5 whitespace-nowrap">
                            <OptionSelect columnKey="eventStatus" value={val} onChange={(v) => updateTicket(idx, col.key, v)} ariaLabel="Pilih Event Status" />
                          </td>
                        );
                        if (col.key === "note") return (
                          <td key={col.key} title={val}
                            className={`px-3 py-2.5 whitespace-pre-wrap align-top min-w-[240px] max-w-[360px] ${val === "-" ? "text-slate-700" : "text-slate-300"}`}>
                            {val}
                          </td>
                        );
                        return (
                          <td key={col.key} title={val}
                            className={`px-3 py-2.5 align-top ${isMultiLine
                              ? "whitespace-pre-line break-words min-w-[140px] max-w-[260px] leading-relaxed"
                              : "whitespace-nowrap max-w-[180px] overflow-hidden text-ellipsis"} ${val === "-" ? "text-slate-700" : "text-slate-300"}`}>
                            {val}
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
            <div className="text-4xl mb-3">📄</div>
            <div className="text-[13px] font-bold text-slate-500 font-serif mb-1.5">Belum ada ticket</div>
            <div className="text-[11px] text-slate-600">Paste teks ticket Pupuk Iskandar Muda-Aceh di atas lalu klik "Parse Ticket"</div>
          </div>
        )}

      </div>
    </div>
  );
}
