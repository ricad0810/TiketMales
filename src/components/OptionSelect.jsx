// Opsi dropdown diambil dari ejaan yang dipakai di record Sheets.
export const SEVERITY_OPTIONS = ["High", "Medium", "Low", "Critical"];
export const STATUS_OPTIONS = ["Inprogress", "Closed", "Open", "Pending"];

const OPTIONS_BY_KEY = {
  severity: SEVERITY_OPTIONS,
  category: SEVERITY_OPTIONS,
  riskCategory: SEVERITY_OPTIONS,
  eventStatus: STATUS_OPTIONS,
  statusTicketing: STATUS_OPTIONS,
};

const COLOR_BY_VALUE = {
  high: "text-red-400",
  medium: "text-amber-400",
  low: "text-emerald-400",
  critical: "text-purple-400",
  inprogress: "text-amber-400",
  progress: "text-amber-400",
  closed: "text-emerald-400",
  open: "text-blue-400",
  pending: "text-slate-400",
};

// Kalau parser bawa nilai di luar opsi (atau belum diisi), tetap tampilkan
// sebagai pilihan supaya tidak hilang — user tinggal ganti lewat dropdown.
export function optionsFor(columnKey, value) {
  const base = OPTIONS_BY_KEY[columnKey] || [];
  const v = (value ?? "").toString().trim() || "-";
  const options = [...base];
  if (!options.some((opt) => opt.toLowerCase() === v.toLowerCase())) {
    options.unshift(v);
  }
  return options;
}

export default function OptionSelect({ columnKey, value, onChange, ariaLabel }) {
  const v = (value ?? "").toString().trim() || "-";

  return (
    <select
      aria-label={ariaLabel || columnKey}
      value={v}
      onChange={(e) => onChange(e.target.value)}
      style={{ colorScheme: "dark" }}
      className={`bg-[#0d1117] border border-slate-700/70 rounded px-2 py-1 text-[10px] font-bold font-mono outline-none cursor-pointer hover:border-blue-500/40 focus:border-blue-500/60 ${COLOR_BY_VALUE[v.toLowerCase()] || "text-slate-300"}`}
    >
      {optionsFor(columnKey, v).map((opt) => (
        <option key={opt} value={opt} className="bg-slate-900 text-slate-200">
          {opt}
        </option>
      ))}
    </select>
  );
}
