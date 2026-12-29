import { useEffect, useState } from "react";

const TENANTS = [
  { name: "KCI",             icon: "🚆", color: "text-blue-400  border-blue-400",  accent: "#60a5fa", desc: "Kereta Commuter Indonesia",                   cols: 38, status: "ACTIVE" },
  { name: "DJKI",            icon: "🏛",  color: "text-sky-300   border-sky-300",   accent: "#7dd3fc", desc: "Direktorat Jenderal Kekayaan Intelektual", cols: 25, status: "ACTIVE" },
  { name: "UNTAR",           icon: "🎓", color: "text-rose-400  border-rose-400",  accent: "#f43f5e", desc: "Universitas Tarumanagara",                 cols: 30, status: "ACTIVE" },
  { name: "Pupuk Iskandar Muda", icon: "🌱", color: "text-emerald-400 border-emerald-400", accent: "#34d399", desc: "PT Pupuk Iskandar Muda", cols: 30, status: "ACTIVE" },
  { name: "Pupuk Kujang-Cikampek", icon: "🏭", color: "text-violet-400 border-violet-400", accent: "#a78bfa", desc: "PT Pupuk Kujang-Cikampek", cols: 29, status: "ACTIVE" },
  { name: "Pupuk Kaltim-Kalimantan", icon: "🛢", color: "text-orange-400 border-orange-400", accent: "#fb923c", desc: "PT Pupuk Kalimantan Timur", cols: 27, status: "ACTIVE" },
  { name: "Pupuk Petrokimia-Gresik", icon: "⚗️", color: "text-teal-400 border-teal-400", accent: "#2dd4bf", desc: "PT Petrokimia Gresik", cols: 26, status: "ACTIVE" },
  { name: "Pupuk Rekayasa Industri-Kalibata", icon: "🏭", color: "text-pink-400 border-pink-400", accent: "#f472b6", desc: "PT Pupuk Rekayasa Industri", cols: 26, status: "ACTIVE" },
  { name: "Pupuk Indonesia-Cibitung", icon: "🏭", color: "text-lime-400 border-lime-400", accent: "#a3e635", desc: "PT Pupuk Indonesia (Cibitung)", cols: 29, status: "ACTIVE" },
  { name: "Pupuk Indonesia-Kemanggisan", icon: "🏢", color: "text-fuchsia-400 border-fuchsia-400", accent: "#e879f9", desc: "PT Pupuk Indonesia (Kemanggisan)", cols: 30, status: "ACTIVE" },
  { name: "Pupuk Iskandar Muda-Aceh", icon: "🌿", color: "text-indigo-400 border-indigo-400", accent: "#818cf8", desc: "PT Pupuk Iskandar Muda (Aceh)", cols: 28, status: "ACTIVE" },
];

const STEPS = [
  { n: "01", cls: "text-blue-400",  bar: "bg-blue-400/20",  text: "Pilih tenant di sidebar kiri (KCI / DJKI / UNTAR / dll)" },
  { n: "02", cls: "text-sky-300",   bar: "bg-sky-300/20",   text: "Paste teks ticket SOC lengkap ke textarea" },
  { n: "03", cls: "text-amber-400", bar: "bg-amber-400/20", text: "Klik + Parse Ticket — semua field terisi otomatis" },
  { n: "04", cls: "text-emerald-400", bar: "bg-emerald-400/20", text: "⎘ Copy Semua ke Sheets → Google Sheets → A1 → Ctrl+V" },
  { n: "05", cls: "text-violet-400", bar: "bg-violet-400/20", text: "Isi kolom manual (Created By) di Sheets" },
];

const LOG_LINES = [
  { t: "22:14:03", sev: "HIGH", cls: "text-red-400",     msg: "Public-to-Private exploit attempt detected — 185.220.101.178" },
  { t: "22:14:11", sev: "MED",  cls: "text-amber-400",   msg: "Bad Source Reputation Anomaly — 194.88.98.86 (Germany)" },
  { t: "22:14:29", sev: "LOW",  cls: "text-emerald-400", msg: "Scanner Reputation Anomaly — 47.251.118.34 (United States)" },
  { t: "22:15:01", sev: "HIGH", cls: "text-red-400",     msg: "TOR Known Relay/Router traffic detected — 185.220.101.147" },
  { t: "22:15:44", sev: "INFO", cls: "text-blue-400",    msg: "IP blocked via Stellar — Action logged to ticket" },
  { t: "22:16:08", sev: "MED",  cls: "text-amber-400",   msg: "CINS Poor Reputation group 107 triggered — 34.204.10.19" },
  { t: "22:16:33", sev: "HIGH", cls: "text-red-400",     msg: "Exploit Public-Facing Application (T1190) — Initial Access" },
  { t: "22:17:02", sev: "INFO", cls: "text-blue-400",    msg: "SOC analyst acknowledged — ticket 2026/25-04/108 created" },
];

// ── Radar ─────────────────────────────────────────────────────────────────────
function Radar() {
  return (
    <div className="up-radar-wrap" aria-hidden="true">
      <div className="up-radar">
        <div className="up-radar-cross" />
        <div className="up-sweep" />
        <span className="up-blip b1" />
        <span className="up-blip b2" />
        <span className="up-blip b3" />
        <span className="up-core" />
      </div>
      <div className="up-radar-cap">SCANNING · SEKTOR 7</div>
    </div>
  );
}

// ── Terminal Log ──────────────────────────────────────────────────────────────
function TerminalLog() {
  const [visible, setVisible] = useState(1);
  useEffect(() => {
    const id = setInterval(() => setVisible(v => Math.min(v + 1, LOG_LINES.length)), 950);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="gal-panel rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2 bg-[#0a1733]/80 border-b border-[#3b82f6]/20">
        <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
        <span className="ml-2 font-mono text-[10px] text-slate-500">soc-threat-monitor — live feed</span>
      </div>
      <div className="p-3 min-h-[200px] max-h-[220px] overflow-y-auto space-y-1.5">
        {LOG_LINES.slice(0, visible).map((l, i) => (
          <div key={i} className={`flex gap-2.5 font-mono text-[10px] ${i === visible - 1 ? "opacity-100" : "opacity-60"}`}>
            <span className="text-blue-500 shrink-0">[{l.t}]</span>
            <span className={`${l.cls} shrink-0 w-8`}>{l.sev}</span>
            <span className="text-slate-300">{l.msg}</span>
          </div>
        ))}
        {visible < LOG_LINES.length && (
          <span className="font-mono text-[10px] text-blue-500">█</span>
        )}
      </div>
    </div>
  );
}

// ── Stat Card ─────────────────────────────────────────────────────────────────
function StatCard({ value, label, sublabel, topColor }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (typeof value !== "number") return;
    let v = 0;
    const step = Math.ceil(value / 20);
    const id = setInterval(() => {
      v += step;
      if (v >= value) { setCount(value); clearInterval(id); }
      else setCount(v);
    }, 40);
    return () => clearInterval(id);
  }, [value]);

  const ICONS = { "Active Tenants": "🛰", "Total Columns": "▦", "Standby": "◌", "Parse Mode": "⚡" };
  const SPARKS = {
    "Active Tenants": "0,17 12,15 24,16 36,10 48,12 60,6 72,8 84,3",
    "Total Columns":  "0,19 12,14 24,15 36,9 48,12 60,7 72,9 84,2",
    "Standby":        "0,18 12,18 24,17 36,18 48,16 60,17 72,16 84,16",
    "Parse Mode":     "0,16 12,12 24,14 36,7 48,11 60,5 72,8 84,2",
  };
  return (
    <div
      className="gal-panel gal-hover gal-enter flex-1 min-w-[150px] rounded-lg px-4 py-3.5"
      style={{ borderTop: `2px solid ${topColor}`, color: topColor }}
    >
      <div className="up-stat-top">
        <div className="font-mono text-2xl font-bold tracking-tight" style={{ color: topColor }}>
          {typeof value === "number" ? count : value}
        </div>
        <span className="up-stat-ico">{ICONS[label] || "◆"}</span>
      </div>
      <div className="font-mono text-[10px] text-slate-500 uppercase tracking-widest mt-1">{label}</div>
      {sublabel && <div className="font-mono text-[9px] mt-0.5" style={{ color: topColor + "99" }}>{sublabel}</div>}
      <svg className="up-spark" viewBox="0 0 84 20" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={SPARKS[label] || SPARKS["Parse Mode"]} stroke={topColor} />
      </svg>
    </div>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const [tick, setTick]   = useState(0);
  const [time, setTime]   = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => { setTick(t => t + 1); setTime(new Date()); }, 1000);
    return () => clearInterval(id);
  }, []);

  const timeStr = time.toLocaleTimeString("id-ID", { hour12: false });
  const dateStr = time.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div className="relative min-h-screen text-slate-300 text-xs">
      <div className="relative z-10">

        {/* ── Top Bar ── */}
        <div className="gal-panel !rounded-none flex items-center justify-between px-7 py-2.5 border-b border-[#3b82f6]/20 !bg-[#050b1c]/85">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              <span className="font-mono text-[10px] text-blue-400 uppercase tracking-[.15em]">SYSTEM ONLINE</span>
            </div>
            <span className="text-slate-700">|</span>
            <span className="font-mono text-[10px] text-slate-600">SOC-PARSER-SYS v2.0</span>
          </div>
          <div className="font-mono text-[10px] text-slate-500">
            {dateStr}&nbsp;|&nbsp;<span className="text-blue-400">{timeStr}</span>
          </div>
        </div>

        <div className="max-w-[1400px] mx-auto px-6 py-7">

          {/* ── Hero ── */}
          <div className="up-hero mb-8">
            <div>
              <p className="gal-kicker mb-2">▸ Rebel Operations Center · Sektor 7</p>
              <h1 className="font-serif text-[32px] font-bold text-slate-100 leading-tight tracking-tight">
                SOC Ticket<br />
                <span className="gal-star text-[36px]">Parser System</span>
              </h1>
              <div className="gal-saber">
                <span className="hilt" />
                <span className="blade" />
              </div>
              <p className="mt-2.5 font-mono text-[11px] text-slate-600 max-w-md leading-relaxed">
                Automated ticket parsing → Google Sheets export. <span className="text-[#ff4d5e]">Pilih tenant di sidebar</span> untuk memulai misi.
              </p>
            </div>
            <Radar />
          </div>

          {/* ── Stats ── */}
          <div className="flex gap-2.5 mb-7 flex-wrap">
            <StatCard value={11}   label="Active Tenants" sublabel="KCI · DJKI · UNTAR · PIM · PKC · PKT · PPG · RIK · PIC · PIK · PIA" topColor="#60a5fa" />
            <StatCard value={318}  label="Total Columns"  sublabel="across all tenants"      topColor="#fbbf24" />
            <StatCard value={0}    label="Standby"        sublabel="semua tenant aktif"   topColor="#64748b" />
            <StatCard value="AUTO" label="Parse Mode"     sublabel="regex engine v2"       topColor="#a78bfa" />
          </div>

          {/* ── Main Grid ── */}
          <div className="grid grid-cols-2 gap-5 mb-6">

            {/* Tenant Registry */}
            <div>
              <p className="gal-label text-[10px] mb-3">▸ Tenant Registry</p>
              <div className="flex flex-col gap-2">
                {TENANTS.map((t) => (
                  <div
                    key={t.name}
                    className={`gal-panel gal-hover gal-enter flex items-center gap-3 rounded-lg px-3.5 py-2.5 ${t.status === "STANDBY" ? "opacity-50" : ""}`}
                    style={{ borderLeft: `3px solid ${t.accent}` }}
                  >
                    <div
                      className="w-8 h-8 rounded-md flex items-center justify-center text-sm shrink-0 bg-slate-800/80 border border-slate-700/40"
                    >
                      {t.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`font-mono text-[11px] font-bold ${t.color.split(" ")[0]}`}>{t.name}</span>
                        <span className={`font-mono text-[8px] px-1.5 py-px rounded border ${
                          t.status === "ACTIVE"
                            ? "text-emerald-400 border-emerald-400/30"
                            : "text-slate-600 border-slate-700"
                        }`}>
                          {t.status}
                        </span>
                        {t.cols > 0 && (
                          <span className="font-mono text-[9px] text-slate-600">{t.cols} cols</span>
                        )}
                      </div>
                      <p className="font-mono text-[9px] text-slate-600 truncate">{t.desc}</p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1.5">
                      <div className={`up-sig ${t.status === "ACTIVE" ? "on" : ""}`} aria-hidden="true">
                        <i /><i /><i /><i />
                      </div>
                      {t.status === "ACTIVE" && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" style={{ boxShadow: "0 0 8px #34d399" }} />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Feed */}
            <div>
              <p className="gal-label text-[10px] mb-3">▸ Simulated Threat Feed</p>
              <TerminalLog />
            </div>
          </div>

          {/* ── Procedure ── */}
          <div className="gal-panel rounded-lg px-5 py-4 mb-5">
            <p className="gal-label text-[10px] mb-4">▸ Operational Procedure</p>
            <div className="flex flex-col gap-2.5">
              {STEPS.map((s) => (
                <div key={s.n} className="flex items-start gap-3.5">
                  <span className={`up-proc-n ${s.cls} shrink-0`}>{s.n}</span>
                  <div className={`w-px ${s.bar} self-stretch shrink-0 mt-0.5`} />
                  <span className="font-mono text-[11px] text-slate-300 leading-relaxed">{s.text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Pills ── */}
          <div className="flex gap-2 flex-wrap">
            {[
              { icon: "📋", label: "Paste & Parse",  cls: "text-blue-400  border-blue-400/25"  },
              { icon: "⎘",  label: "Copy ke Sheets", cls: "text-sky-300   border-sky-300/25"   },
              { icon: "↓",  label: "Export CSV",     cls: "text-amber-400 border-amber-400/25" },
              { icon: "🔎", label: "Multi-value",    cls: "text-violet-400 border-violet-400/25"},
              { icon: "🛡", label: "Multi-tenant",   cls: "text-orange-400 border-orange-400/25"},
            ].map((f) => (
              <div key={f.label} className={`gal-hover gal-enter flex items-center gap-1.5 rounded-md border bg-[#08132c]/80 px-3 py-1.5 ${f.cls}`}>
                <span className="text-xs">{f.icon}</span>
                <span className={`font-mono text-[9px] uppercase tracking-wider ${f.cls.split(" ")[0]}`}>{f.label}</span>
              </div>
            ))}
          </div>

          {/* ── System Integrity ── */}
          <div className="gal-panel rounded-lg px-5 py-4 mb-5">
            <div className="flex items-center justify-between mb-3.5">
              <p className="gal-label text-[10px]">▸ System Integrity</p>
              <span className="font-mono text-[10px] text-[#3b82f6] tracking-widest">NOMINAL</span>
            </div>
            <div className="up-integrity">
              {[
                { n: "UPLINK",      v: 98 },
                { n: "PARSER",      v: 96 },
                { n: "SHEETS EXPORT",v: 92 },
                { n: "THREAT FEED", v: 88 },
              ].map((x) => (
                <div key={x.n}>
                  <div className="up-int-head"><span>{x.n}</span><b>{x.v}%</b></div>
                  <div className="up-int-track">
                    <div className="up-int-fill" style={{ width: `${x.v}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Footer ── */}
          <div className="mt-7 pt-3.5 border-t border-slate-800 flex justify-between items-center">
            <span className="font-mono text-[9px] text-slate-700">SOC-PARSER-SYS © 2026 — Richard Elpabyan</span>
            <span className="gal-label text-[9px]">BUILD 2.0.{String(tick).padStart(4, "0")}</span>
          </div>

        </div>
      </div>
    </div>
  );
}