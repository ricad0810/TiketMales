import { useState, useEffect, useRef, useCallback } from "react";
import Sidebar from "./components/Sidebar";
import DashboardPage from "./pages/DashboardPage";
import KCIPage from "./pages/kci/TicketParserPage";
import { TicketProvider } from "./context/kci/TicketContext";
import DJKIPage from "./pages/djki/DJKITicketParserPage";
import { TicketProvider as DJKITicketProvider } from "./context/djki/DJKITicketContext";
import UNTARPage from "./pages/untar/UNTARTicketParserPage";
import { TicketProvider as UNTARTicketProvider } from "./context/untar/UNTARTicketContext";
import PupukPage from "./pages/pupuk/TicketParserPage";
import { TicketProvider as PupukTicketProvider } from "./context/pupuk/TicketContext";
import PKCPage from "./pages/pkc/TicketParserPage";
import { TicketProvider as PKCTicketProvider } from "./context/pkc/TicketContext";
import PKTPage from "./pages/pkt/TicketParserPage";
import { TicketProvider as PKTTicketProvider } from "./context/pkt/TicketContext";
import PPGPage from "./pages/ppg/TicketParserPage";
import { TicketProvider as PPGTicketProvider } from "./context/ppg/TicketContext";
import RekayasaPage from "./pages/rekayasa/TicketParserPage";
import { TicketProvider as RekayasaTicketProvider } from "./context/rekayasa/TicketContext";
import CibitungPage from "./pages/cibitung/TicketParserPage";
import { TicketProvider as CibitungTicketProvider } from "./context/cibitung/TicketContext";
import KemanggisanPage from "./pages/kemanggisan/TicketParserPage";
import { TicketProvider as KemanggisanTicketProvider } from "./context/kemanggisan/TicketContext";
import PimAcehPage from "./pages/pimaceh/TicketParserPage";
import { TicketProvider as PimAcehTicketProvider } from "./context/pimaceh/TicketContext";

function GalaxyCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf, shooter = null, t = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width  = window.innerWidth  * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const STARS = Array.from({ length: 320 }, () => ({
      x:  Math.random() * window.innerWidth,
      y:  Math.random() * window.innerHeight,
      r:  Math.random() * 1.5 + 0.25,
      op: Math.random() * 0.65 + 0.22,
      tw: Math.random() * Math.PI * 2,
      ts: Math.random() * 0.5 + 0.15,
      vx: (Math.random() - 0.85) * 0.55,
      vy: (Math.random() - 0.5) * 0.08,
      hue: Math.random() < 0.12 ? "255,120,140" : "225,236,255",
    }));

    const NEBULAE = [
      { cx: 0.14, cy: 0.20, rr: 0.30, color: [239, 68, 68, 0.16] },
      { cx: 0.82, cy: 0.28, rr: 0.28, color: [0, 130, 255, 0.15] },
      { cx: 0.62, cy: 0.90, rr: 0.26, color: [239, 68, 68, 0.09] },
      { cx: 0.32, cy: 0.72, rr: 0.22, color: [59, 130, 246, 0.08] },
    ];

    const draw = () => {
      const W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      NEBULAE.forEach(({ cx, cy, rr, color: [r, g, b, a] }) => {
        const grd = ctx.createRadialGradient(cx*W, cy*H, 0, cx*W, cy*H, rr*W);
        grd.addColorStop(0, `rgba(${r},${g},${b},${a})`);
        grd.addColorStop(1, "transparent");
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, W, H);
      });

      for (let y = 0; y < H; y += 4) {
        ctx.fillStyle = "rgba(59,130,246,0.012)";
        ctx.fillRect(0, y, W, 1);
      }

      t += 0.016;
      STARS.forEach(s => {
        s.x += s.vx; s.y += s.vy;
        if (s.x < 0) s.x = W; if (s.x > W) s.x = 0;
        if (s.y < 0) s.y = H; if (s.y > H) s.y = 0;
        const alpha = Math.max(0, Math.min(1, s.op + Math.sin(t * s.ts + s.tw) * 0.25));
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.hue},${alpha})`; ctx.fill();
        if (s.r > 1.25) {
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 3.5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${s.hue},${alpha * 0.12})`; ctx.fill();
        }
      });

      if (!reduce) {
        if (!shooter && Math.random() < 0.0015) {
          shooter = { x: Math.random()*W*0.8, y: Math.random()*H*0.4,
                      len: 90 + Math.random()*90, life: 1, vx: 6+Math.random()*4, vy: 2.4+Math.random()*2 };
        }
        if (shooter) {
          const g = ctx.createLinearGradient(shooter.x, shooter.y,
                    shooter.x-shooter.len, shooter.y-shooter.len*0.42);
          g.addColorStop(0, `rgba(255,255,255,${shooter.life})`);
          g.addColorStop(1, "rgba(59,130,246,0)");
          ctx.strokeStyle = g; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(shooter.x, shooter.y);
          ctx.lineTo(shooter.x-shooter.len, shooter.y-shooter.len*0.42); ctx.stroke();
          shooter.x += shooter.vx; shooter.y += shooter.vy; shooter.life -= 0.012;
          if (shooter.life <= 0 || shooter.x > W + 100) shooter = null;
        }
        raf = requestAnimationFrame(draw);
      }
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} className="fixed inset-0 w-full h-full" style={{ zIndex: 0 }} />;
}

export default function App() {
  const [selected, setSelected] = useState("Dashboard");
  const [toast, setToast]      = useState(null);

  const go = useCallback((name) => {
    setSelected(name);
    setToast(name === "Dashboard" ? "UPLINK → COMMAND CENTER" : `UPLINK → ${name.toUpperCase()}`);
  }, []);

  // Toast auto-hilang
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1900);
    return () => clearTimeout(id);
  }, [toast]);

  // Klik: ripple tombol + force ring
  useEffect(() => {
    const onDown = (e) => {
      const btn = e.target.closest("button");
      if (btn) {
        const r = btn.getBoundingClientRect();
        const sp = document.createElement("span");
        sp.className = "gal-ripple";
        sp.style.left = (e.clientX - r.left) + "px";
        sp.style.top  = (e.clientY - r.top)  + "px";
        btn.appendChild(sp);
        setTimeout(() => sp.remove(), 650);
      }
      if (e.target.closest("input,textarea,select,a")) return;
      const f = document.createElement("div");
      f.className = "gal-force";
      f.style.left = e.clientX + "px";
      f.style.top  = e.clientY + "px";
      document.body.appendChild(f);
      setTimeout(() => f.remove(), 780);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  // Cahaya lembut mengikuti cursor + parallax (dimatikan di sidebar)
  useEffect(() => {
    // Nyala selama ada mouse, walau PC-nya sekaligus punya layar sentuh
    const canPoint = window.matchMedia("(hover:hover)").matches
      || window.matchMedia("(any-hover:hover)").matches
      || window.matchMedia("(pointer:fine)").matches
      || window.matchMedia("(any-pointer:fine)").matches;
    if (!canPoint) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const light = document.createElement("div");
    light.className = "up-light";
    document.body.appendChild(light);

    let tx = 0, ty = 0, cx = 0, cy = 0;
    let loopRaf = 0, parRaf = 0, started = false, shown = false;

    const loop = () => {
      cx += (tx - cx) * .2;
      cy += (ty - cy) * .2;
      light.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      loopRaf = requestAnimationFrame(loop);
    };

    const onMove = (e) => {
      // sidebar = zona mati
      if (e.target.closest("aside")) {
        light.classList.remove("on");
        shown = false;
        return;
      }

      tx = e.clientX; ty = e.clientY;
      if (!shown) {
        if (!started) { cx = tx; cy = ty; started = true; loopRaf = requestAnimationFrame(loop); }
        light.classList.add("on");
        shown = true;
      }
      if (reduce) return;

      if (!parRaf) {
        parRaf = requestAnimationFrame(() => {
          parRaf = 0;
          const nx = (tx / window.innerWidth  - .5) * 2;
          const ny = (ty / window.innerHeight - .5) * 2;
          document.documentElement.style.setProperty("--px", nx.toFixed(3));
          document.documentElement.style.setProperty("--py", ny.toFixed(3));
          const t = e.target.closest(".gal-panel,.gal-hover");
          if (t) {
            const r = t.getBoundingClientRect();
            t.style.setProperty("--mx", ((tx - r.left) / r.width  * 100).toFixed(1) + "%");
            t.style.setProperty("--my", ((ty - r.top)  / r.height * 100).toFixed(1) + "%");
          }
        });
      }
    };

    const onLeave = () => { light.classList.remove("on"); shown = false; };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);

    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
      cancelAnimationFrame(loopRaf);
      cancelAnimationFrame(parRaf);
      light.remove();
    };
  }, []);

  // Shortcut 1–9 / 0 / - / = ganti tenant (abaikan saat mengetik)
  useEffect(() => {
    const KEYS = { "1": "Dashboard", "2": "KCI", "3": "DJKI", "4": "UNTAR", "5": "Pupuk Iskandar Muda", "6": "Pupuk Kujang-Cikampek", "7": "Pupuk Kaltim-Kalimantan", "8": "Pupuk Petrokimia-Gresik", "9": "Pupuk Rekayasa Industri-Kalibata", "0": "Pupuk Indonesia-Cibitung", "-": "Pupuk Indonesia-Kemanggisan", "=": "Pupuk Iskandar Muda-Aceh" };
    const onKey = (e) => {
      if (e.target.closest("input,textarea,select,[contenteditable='true']")) return;
      const name = KEYS[e.key];
      if (name) { e.preventDefault(); go(name); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const renderPage = () => {
    switch (selected) {
      case "Dashboard": return <DashboardPage />;
      case "KCI":
        return <TicketProvider><KCIPage /></TicketProvider>;
      case "DJKI":
        return <DJKITicketProvider><DJKIPage /></DJKITicketProvider>;
      case "UNTAR":
        return <UNTARTicketProvider><UNTARPage /></UNTARTicketProvider>;
      case "Pupuk Iskandar Muda":
        return <PupukTicketProvider><PupukPage /></PupukTicketProvider>;
      case "Pupuk Kujang-Cikampek":
        return <PKCTicketProvider><PKCPage /></PKCTicketProvider>;
      case "Pupuk Kaltim-Kalimantan":
        return <PKTTicketProvider><PKTPage /></PKTTicketProvider>;
      case "Pupuk Petrokimia-Gresik":
        return <PPGTicketProvider><PPGPage /></PPGTicketProvider>;
      case "Pupuk Rekayasa Industri-Kalibata":
        return <RekayasaTicketProvider><RekayasaPage /></RekayasaTicketProvider>;
      case "Pupuk Indonesia-Cibitung":
        return <CibitungTicketProvider><CibitungPage /></CibitungTicketProvider>;
      case "Pupuk Indonesia-Kemanggisan":
        return <KemanggisanTicketProvider><KemanggisanPage /></KemanggisanTicketProvider>;
      case "Pupuk Iskandar Muda-Aceh":
        return <PimAcehTicketProvider><PimAcehPage /></PimAcehTicketProvider>;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="relative min-h-screen">
      <div className="up-beam" />
      <div className="galaxy-space" />
      <div className="galaxy-planet" />
      <div className="galaxy-moon" />
      <GalaxyCanvas />
      <div className="galaxy-scan" />

      <div className="relative z-10 flex min-h-screen">
        <Sidebar selected={selected} setSelected={go} />
        <div className="flex-1 min-w-0">
          <div className="gal-page" key={selected}>{renderPage()}</div>
        </div>
      </div>

      {toast && <div className="up-toast" key={toast}>{toast}</div>}
    </div>
  );
}
