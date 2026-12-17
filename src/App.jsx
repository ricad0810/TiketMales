import { useState, useEffect, useRef } from "react";
import Sidebar from "./components/Sidebar";
import DashboardPage from "./pages/DashboardPage";
import KCIPage from "./pages/kci/TicketParserPage";
import { TicketProvider } from "./context/kci/TicketContext";
import DJKIPage from "./pages/djki/DJKITicketParserPage";
import { TicketProvider as DJKITicketProvider } from "./context/djki/DJKITicketContext";
import KiTPage from "./pages/kit/KiTTicketParserPage";
import { TicketProvider as KiTTicketProvider } from "./context/kit/KiTTicketContext";
import UNTARPage from "./pages/untar/UNTARTicketParserPage";
import { TicketProvider as UNTARTicketProvider } from "./context/untar/UNTARTicketContext";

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
      hue: Math.random() < 0.12 ? "150,220,255" : "225,236,255",
    }));

    const NEBULAE = [
      { cx: 0.14, cy: 0.20, rr: 0.30, color: [150, 40, 230, 0.16] },
      { cx: 0.82, cy: 0.28, rr: 0.28, color: [0, 130, 255, 0.15] },
      { cx: 0.62, cy: 0.90, rr: 0.26, color: [255, 30, 120, 0.09] },
      { cx: 0.32, cy: 0.72, rr: 0.22, color: [0, 220, 230, 0.08] },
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
        ctx.fillStyle = "rgba(110,230,255,0.012)";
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
          g.addColorStop(1, "rgba(110,230,255,0)");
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

function PlaceholderPage({ title }) {
  return (
    <div className="min-h-screen text-white p-10">
      <h1 className="text-3xl font-bold mb-4">{title}</h1>
      <p className="text-slate-400">Halaman ini sedang dalam pengembangan.</p>
    </div>
  );
}

export default function App() {
  const [selected, setSelected] = useState("Dashboard");

  // Efek "force ring" saat klik + ripple pada tombol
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

  const renderPage = () => {
    switch (selected) {
      case "Dashboard": return <DashboardPage />;
      case "KCI":
        return <TicketProvider><KCIPage /></TicketProvider>;
      case "DJKI":
        return <DJKITicketProvider><DJKIPage /></DJKITicketProvider>;
      case "KiT":
        return <KiTTicketProvider><KiTPage /></KiTTicketProvider>;
      case "UNTAR":
        return <UNTARTicketProvider><UNTARPage /></UNTARTicketProvider>;
      case "Pupuk Indonesia":
        return <PlaceholderPage title="Pupuk Indonesia" />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="relative min-h-screen">
      {/* Lapisan galaksi + canvas bintang */}
      <div className="galaxy-space" />
      <div className="galaxy-planet" />
      <div className="galaxy-moon" />
      <GalaxyCanvas />
      <div className="galaxy-scan" />

      {/* Layout di atas canvas */}
      <div className="relative z-10 flex min-h-screen">
        <Sidebar selected={selected} setSelected={setSelected} />
        <div className="flex-1 min-w-0">{renderPage()}</div>
      </div>
    </div>
  );
}