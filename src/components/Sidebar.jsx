import { useState, useEffect } from "react";

const MENU_CONFIG = [
  { name: "Dashboard",       code: "SYS", disabled: false },
  { name: "KCI",             code: "KCI", disabled: false },
  { name: "DJKI",            code: "DJK", disabled: false },
  { name: "UNTAR",           code: "UTR", disabled: false },
  { name: "Pupuk Iskandar Muda", code: "PIM", disabled: false },
  { name: "Pupuk Kujang-Cikampek", code: "PKC", disabled: false },
  { name: "Pupuk Kaltim-Kalimantan", code: "PKT", disabled: false },
  { name: "Pupuk Petrokimia-Gresik", code: "PPG", disabled: false },
  { name: "Pupuk Rekayasa Industri-Kalibata", code: "RIK", disabled: false },
  { name: "Pupuk Indonesia-Cibitung", code: "PIC", disabled: false },
  { name: "Pupuk Indonesia-Kemanggisan", code: "PIK", disabled: false },
  { name: "Pupuk Iskandar Muda-Aceh", code: "PIA", disabled: false },
];

// Warna utama (solid) untuk active state & hover text
const TENANT_COLOR = {
  Dashboard:         "#60a5fa",  // blue-400
  KCI:               "#eab308",  // yellow-500
  DJKI:              "#06b6d4",  // cyan-500
  UNTAR:             "#f43f5e",  // rose-500
  "Pupuk Iskandar Muda": "#34d399", // emerald-400
  "Pupuk Kujang-Cikampek": "#a78bfa", // violet-400
  "Pupuk Kaltim-Kalimantan": "#fb923c", // orange-400
  "Pupuk Petrokimia-Gresik": "#2dd4bf", // teal-400
  "Pupuk Rekayasa Industri-Kalibata": "#f472b6", // pink-400
  "Pupuk Indonesia-Cibitung": "#a3e635", // lime-400
  "Pupuk Indonesia-Kemanggisan": "#e879f9", // fuchsia-400
  "Pupuk Iskandar Muda-Aceh": "#818cf8", // indigo-400
};

// Gradient dari-ke untuk hover glow sweep & active background
const TENANT_GRADIENT = {
  Dashboard:         ["#60a5fa", "#3b82f6"],  // blue
  KCI:               ["#eab308", "#a16207"],  // yellow-500 → yellow-700
  DJKI:              ["#06b6d4", "#0e7490"],  // cyan-500  → cyan-700
  UNTAR:             ["#f43f5e", "#be123c"],  // rose-500  → rose-700
  "Pupuk Iskandar Muda": ["#34d399", "#047857"], // emerald
  "Pupuk Kujang-Cikampek": ["#a78bfa", "#6d28d9"], // violet
  "Pupuk Kaltim-Kalimantan": ["#fb923c", "#c2410c"], // orange
  "Pupuk Petrokimia-Gresik": ["#2dd4bf", "#0f766e"], // teal
  "Pupuk Rekayasa Industri-Kalibata": ["#f472b6", "#be185d"], // pink
  "Pupuk Indonesia-Cibitung": ["#a3e635", "#4d7c0f"], // lime
  "Pupuk Indonesia-Kemanggisan": ["#e879f9", "#a21caf"], // fuchsia
  "Pupuk Iskandar Muda-Aceh": ["#818cf8", "#4338ca"], // indigo
};

export default function Sidebar({ selected, setSelected }) {
  const [isOpen,    setIsOpen]    = useState(false);
  const [timeStr,   setTimeStr]   = useState("--:--:--");
  const [tick,      setTick]      = useState(0);
  const [hovered,   setHovered]   = useState(null);

  useEffect(() => {
    const update = () => {
      setTimeStr(new Date().toLocaleTimeString("id-ID", { hour12: false }));
      setTick((t) => t + 1);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      {/* ── Hamburger (mobile) ── */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed top-3 left-3 z-50 font-mono text-sm text-blue-400 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
      >
        {isOpen ? "✕" : "☰"}
      </button>

      {/* ── Overlay (mobile) ── */}
      {isOpen && (
        <div
          className="md:hidden fixed inset-0 z-30 bg-black/70"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <aside
        className={`
          fixed md:static z-40
          transition-transform duration-300
          ${isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
          w-[220px] min-h-screen flex flex-col shrink-0
          bg-[#0d1117]/50 border-r border-slate-700/30 backdrop-blur-[2px]
        `}
      >
        {/* ── Logo ── */}
        <div className="px-4 pt-5 pb-3.5 border-b border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#3b82f6] animate-pulse" style={{ boxShadow: "0 0 10px #3b82f6" }} />
              <span className="gal-label text-[9px]">Uplink Online</span>
            </div>
            <svg className="gal-emblem w-7 h-7" viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="3.5"/>
              <path d="M50 11 L56.5 43 L85 29 L60.5 50 L85 71 L56.5 57 L50 89 L43.5 57 L15 71 L39.5 50 L15 29 L43.5 43 Z" fill="currentColor"/>
              <circle cx="50" cy="50" r="5" fill="#050a18"/>
            </svg>
          </div>
          <div className="gal-star text-[17px] leading-tight mb-0.5">SOC PARSER</div>
          <div className="gal-saber" style={{ margin: "10px 0 8px" }}>
            <span className="hilt" />
            <span className="blade" />
          </div>
          <div className="font-mono text-[9px] text-slate-600">
            Ticket → Google Sheets
          </div>
          <div className="mt-3 inline-block font-mono text-[10px] text-blue-400 bg-slate-800/80 border border-slate-700/60 rounded px-2 py-0.5">
            {timeStr}
          </div>
        </div>

        {/* ── Section Label ── */}
        <div className="px-4 pt-3 pb-1.5 gal-label text-[9px]">
          ▸ Tenant Node · Sektor 7
        </div>

        {/* ── Nav ── */}
        <nav className="flex-1 px-2.5 pb-2">
          {MENU_CONFIG.map((menu) => {
            const isActive   = selected === menu.name;
            const isDisabled = menu.disabled;
            const isHovered  = hovered === menu.name;
            const color      = TENANT_COLOR[menu.name]    || "#60a5fa";
            const [c1, c2]   = TENANT_GRADIENT[menu.name] || ["#60a5fa", "#3b82f6"];

            return (
              <button
                key={menu.name}
                onClick={() => {
                  if (!isDisabled) {
                    setSelected(menu.name);
                    setIsOpen(false);
                  }
                }}
                onMouseEnter={() => !isDisabled && setHovered(menu.name)}
                onMouseLeave={() => setHovered(null)}
                disabled={isDisabled}
                className={`
                  w-full text-left flex items-center gap-2.5
                  rounded-md px-2.5 py-2 mb-1 relative overflow-hidden
                  transition-all duration-200
                  ${isDisabled ? "opacity-35 cursor-not-allowed" : "cursor-pointer"}
                `}
                style={{
                  transform:  isHovered && !isActive ? "translateX(2px)" : "translateX(0)",
                  background: isActive
                    ? `linear-gradient(90deg, ${c1}18, ${c2}08)`
                    : isHovered
                    ? `linear-gradient(90deg, ${c1}12, transparent 80%)`
                    : "transparent",
                  border:     isActive || isHovered
                    ? `1px solid ${c1}35`
                    : "1px solid transparent",
                  borderLeft: isActive
                    ? `3px solid ${c1}`
                    : isHovered
                    ? `3px solid ${c1}80`
                    : "3px solid transparent",
                  boxShadow:  isHovered && !isActive
                    ? `2px 0 14px -5px ${c1}`
                    : "none",
                }}
              >
                {/* Hover sweep shimmer */}
                {isHovered && !isActive && (
                  <span
                    className="pointer-events-none absolute inset-0 rounded-md"
                    style={{
                      background: `linear-gradient(90deg, ${c1}08, transparent 60%)`,
                    }}
                  />
                )}

                {/* Code badge */}
                <span
                  className="font-mono text-[9px] rounded px-1.5 py-px min-w-[28px] text-center tracking-wide shrink-0 transition-all duration-200 relative z-10"
                  style={{
                    color:      isActive || isHovered ? c1       : "#334155",
                    background: isActive || isHovered ? `${c1}18` : "#161b22",
                    border:     `1px solid ${isActive || isHovered ? c1 + "40" : "#21262d"}`,
                  }}
                >
                  {menu.code}
                </span>

                {/* Name */}
                <span
                  className="font-mono text-[11px] flex-1 transition-all duration-200 relative z-10"
                  style={{
                    color:      isActive || isHovered ? c1 : "#64748b",
                    fontWeight: isActive ? 700 : 400,
                  }}
                >
                  {menu.name}
                </span>

                {/* Active dot */}
                {isActive && (
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0 relative z-10"
                    style={{
                      background: `radial-gradient(circle, ${c1}, ${c2})`,
                      boxShadow:  `0 0 6px ${c1}`,
                    }}
                  />
                )}

                {/* Coming soon badge */}
                {isDisabled && (
                  <span className="font-mono text-[8px] text-slate-600 border border-slate-700/50 rounded px-1 py-px relative z-10">
                    SOON
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* ── Footer ── */}
       {/* ── Footer ── */}
<div className="px-4 py-3.5 border-t border-slate-800">
  {/* Threat level bar */}
  <div className="mb-3">
    <div className="font-mono text-[9px] text-slate-700 uppercase tracking-widest mb-1.5">
      Threat Level
    </div>
    <div className="h-0.5 bg-slate-800 rounded-full overflow-hidden">
      <div
        className="h-full rounded-full"
        style={{ width: "62%", background: "linear-gradient(90deg, #3b82f6, #ff4d5e 55%, #ff4d5e)", boxShadow: "0 0 12px rgba(255,77,94,.5)" }}
      />
    </div>
    <div className="font-mono text-[9px] text-amber-400 mt-1">ELEVATED</div>
  </div>

  <div className="up-keyhint">TEKAN <b>1–9 / 0 / - / =</b> UNTUK GANTI TENANT</div>

  {/* SOCIAL LINKS */}
  <div className="flex flex-col gap-1">
    <div className="font-mono text-[8px] text-slate-700 uppercase tracking-widest text-center mb-0.5">
      Richard Elpabyan
    </div>
    <div className="flex items-center justify-center gap-1.5">
      {/* Instagram */}
      <a
        href="https://www.instagram.com/richard_elpabyan/"
        target="_blank"
        rel="noopener noreferrer"
        title="Instagram — richard_elpabyan"
        aria-label="Instagram"
        className="gal-hover flex items-center gap-1 font-mono text-[9px] text-slate-500 hover:text-[#ff4d5e] transition rounded px-2 py-1"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" fill="currentColor" viewBox="0 0 24 24">
          <path d="M7.75 2C4.678 2 2 4.678 2 7.75v8.5C2 19.322 4.678 22 7.75 22h8.5C19.322 22 22 19.322 22 16.25v-8.5C22 4.678 19.322 2 16.25 2h-8.5zM12 7a5 5 0 110 10 5 5 0 010-10zm6.5-.75a1.25 1.25 0 11-2.5 0 1.25 1.25 0 012.5 0zM12 9a3 3 0 100 6 3 3 0 000-6z"/>
        </svg>
        <span>IG</span>
      </a>

      {/* GitHub */}
      <a
        href="https://github.com/ricad0810/TiketMales"
        target="_blank"
        rel="noopener noreferrer"
        title="GitHub — ricad0810/TiketMales"
        aria-label="GitHub"
        className="gal-hover flex items-center gap-1 font-mono text-[9px] text-slate-500 hover:text-[#3b82f6] transition rounded px-2 py-1"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
        </svg>
        <span>GH</span>
      </a>

      {/* LinkedIn */}
      <a
        href="https://www.linkedin.com/in/richardel/"
        target="_blank"
        rel="noopener noreferrer"
        title="LinkedIn — richardel"
        aria-label="LinkedIn"
        className="gal-hover flex items-center gap-1 font-mono text-[9px] text-slate-500 hover:text-[#a78bfa] transition rounded px-2 py-1"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" fill="currentColor" viewBox="0 0 24 24">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
        </svg>
        <span>IN</span>
      </a>
    </div>
  </div>
</div>
      </aside>
    </>
  );
}