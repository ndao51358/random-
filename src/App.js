import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, Share2, RotateCcw, Dice5, Copy, Download, Link as LinkIcon, Code2 } from "lucide-react";

// --- helpers ---
const encodeConfig = (items) => {
  try {
    const json = JSON.stringify(items);
    const b64 = typeof window !== 'undefined' ? window.btoa(encodeURIComponent(json)) : '';
    return b64;
  } catch {
    return '';
  }
};
const decodeConfig = (str) => {
  try {
    const json = decodeURIComponent(window.atob(str));
    const items = JSON.parse(json);
    if (Array.isArray(items)) return items.filter(x => x && typeof x.label === 'string');
  } catch {}
  return null;
};

const defaultItems = [
  { label: "A", weight: 1 },
  { label: "B", weight: 1 },
  { label: "C", weight: 1 },
  { label: "D", weight: 1 },
];

function weightedRandomIndex(weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    if (r < weights[i]) return i;
    r -= weights[i];
  }
  return weights.length - 1;
}

function drawWheel(ctx, width, height, items, rotation) {
  const radius = Math.min(width, height) / 2 - 10;
  const centerX = width / 2;
  const centerY = height / 2;
  ctx.clearRect(0, 0, width, height);

  const weights = items.map(i => Math.max(0.0001, Number(i.weight) || 1));
  const total = weights.reduce((a, b) => a + b, 0);

  let startAngle = rotation;
  for (let i = 0; i < items.length; i++) {
    const sliceAngle = (weights[i] / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
    ctx.closePath();

    // color
    const hue = (i * (360 / items.length)) % 360;
    ctx.fillStyle = `hsl(${hue}deg 80% 60%)`;
    ctx.fill();

    // text
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(startAngle + sliceAngle / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = "#111827"; // slate-900
    ctx.font = `600 16px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto`;
    ctx.fillText(items[i].label ?? "", radius - 14, 6);
    ctx.restore();

    startAngle += sliceAngle;
  }

  // pointer (top)
  ctx.beginPath();
  ctx.moveTo(centerX, centerY - radius - 2);
  ctx.lineTo(centerX - 12, centerY - radius - 24);
  ctx.lineTo(centerX + 12, centerY - radius - 24);
  ctx.closePath();
  ctx.fillStyle = "#111827"; // slate-900
  ctx.fill();
}

export default function App() {
  const canvasRef = useRef(null);
  const [items, setItems] = useState(defaultItems);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState(null);
  const [embedOpen, setEmbedOpen] = useState(false);

  // Load from URL hash or localStorage
  useEffect(() => {
    const fromHash = window.location.hash.replace(/^#/, "");
    const decoded = decodeConfig(fromHash);
    if (decoded) {
      setItems(decoded);
      return;
    }
    const ls = window.localStorage.getItem("wheel-items-v1");
    if (ls) {
      try { setItems(JSON.parse(ls)); } catch {}
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("wheel-items-v1", JSON.stringify(items));
  }, [items]);

  const weights = useMemo(() => items.map(i => Math.max(0.0001, Number(i.weight) || 1)), [items]);

  // Draw
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    drawWheel(ctx, rect.width, rect.height, items, rotation);
  }, [items, rotation]);

  const spin = () => {
    if (spinning || items.length === 0) return;
    setSpinning(true);
    setResult(null);

    // Pick a winner by weight
    const winnerIdx = weightedRandomIndex(weights);

    // Compute target angle so that the winner lands at pointer (top)
    const total = weights.reduce((a, b) => a + b, 0);
    let startAngles = [];
    let acc = 0;
    for (let w of weights) {
      const ang = (w / total) * Math.PI * 2;
      startAngles.push(acc);
      acc += ang;
    }

    const winnerStart = startAngles[winnerIdx];
    const winnerSlice = (weights[winnerIdx] / total) * Math.PI * 2;
    const winnerCenter = winnerStart + winnerSlice / 2;

    // We want rotation such that winnerCenter aligns with -Math.PI/2 (top)
    const current = rotation % (Math.PI * 2);
    const targetBase = -Math.PI / 2 - winnerCenter; // relative angle
    const extraTurns = 5 + Math.floor(Math.random() * 4); // 5..8
    const target = rotation + (targetBase - current) + extraTurns * Math.PI * 2;

    const duration = 4500 + Math.random() * 1000; // 4.5-5.5s

    const start = performance.now();
    const animate = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const ease = 1 - Math.pow(1 - t, 3);
      const val = rotation + (target - rotation) * ease;
      setRotation(val);
      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        setSpinning(false);
        setResult(items[winnerIdx]);
      }
    };
    requestAnimationFrame(animate);
  };

  const exportPNG = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'wheel.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const shareLink = () => {
    const cfg = encodeConfig(items.map(({ label, weight }) => ({ label, weight })));
    const url = `${window.location.origin}${window.location.pathname}#${cfg}`;
    navigator.clipboard.writeText(url);
    alert('Đã copy link chia sẻ vào clipboard!');
  };

  const embedCode = () => {
    const cfg = encodeConfig(items.map(({ label, weight }) => ({ label, weight })));
    const url = `${window.location.origin}${window.location.pathname}#${cfg}`;
    return `<iframe src="${url}" style="width: 100%; height: 520px; border: 0; border-radius: 16px; overflow: hidden;"></iframe>`;
  };

  const addItem = () => setItems((prev) => [...prev, { label: `Mục ${prev.length + 1}`, weight: 1 }]);
  const updateItem = (idx, patch) => setItems((prev) => prev.map((it, i) => i === idx ? { ...it, ...patch } : it));
  const removeItem = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));
  const shuffleItems = () => setItems((prev) => [...prev].sort(() => Math.random() - 0.5));
  const reset = () => { setRotation(0); setResult(null); };

  const hasItems = items.length > 0 && items.some(i => (i.label || "").trim() !== "");

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-slate-50 to-white text-slate-900 p-4">
      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-6">
        <header className="md:col-span-2 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">🎡 Vòng Quay Random Online</h1>
            <p className="text-sm text-slate-600">Tuỳ chỉnh, chia sẻ link, nhúng iframe. Hoạt động trên điện thoại & máy tính.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={shareLink} className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl shadow bg-slate-900 text-white hover:opacity-90"><Share2 size={16}/> Chia sẻ</button>
            <button onClick={() => {navigator.clipboard.writeText(embedCode()); setEmbedOpen(true);}} className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl shadow bg-white border hover:bg-slate-50"><Code2 size={16}/> Mã nhúng</button>
            <button onClick={exportPNG} className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl shadow bg-white border hover:bg-slate-50"><Download size={16}/> Ảnh PNG</button>
          </div>
        </header>

        <div className="bg-white rounded-2xl shadow p-3 sm:p-4 flex flex-col gap-3">
          <div className="relative w-full" style={{height: 420}}>
            <canvas ref={canvasRef} className="w-full h-full rounded-2xl border"/>
            <div className="absolute inset-0 flex items-start justify-center pt-2 pointer-events-none">
              <div className="px-3 py-1 rounded-full bg-white/90 border text-xs font-semibold">▲</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={spin} disabled={spinning || !hasItems} className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-emerald-600 text-white shadow disabled:opacity-50"><Dice5 size={18}/> Quay</button>
            <button onClick={reset} className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border shadow-sm"><RotateCcw size={16}/> Reset</button>
            <button onClick={shuffleItems} className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border shadow-sm"><Copy size={16}/> Xáo trộn</button>
          </div>
          {result && (
            <motion.div initial={{opacity:0, y: -8}} animate={{opacity:1, y:0}} className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-sm text-emerald-700">Kết quả</div>
              <div className="text-xl font-bold">{result.label}</div>
            </motion.div>
          )}
        </div>

        <div className="bg-white rounded-2xl shadow p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Danh sách mục</h2>
            <button onClick={addItem} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 text-white"><Plus size={16}/> Thêm</button>
          </div>

          <div className="flex flex-col gap-2 max-h-[360px] overflow-auto pr-1">
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  value={it.label}
                  onChange={(e) => updateItem(idx, { label: e.target.value })}
                  placeholder={`Mục #${idx+1}`}
                  className="col-span-7 px-3 py-2 border rounded-xl focus:outline-none focus:ring w-full"
                />
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={it.weight}
                  onChange={(e) => updateItem(idx, { weight: Number(e.target.value) })}
                  className="col-span-3 px-3 py-2 border rounded-xl focus:outline-none focus:ring w-full"
                />
                <button onClick={() => removeItem(idx)} className="col-span-2 inline-flex items-center justify-center px-3 py-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100">
                  <Trash2 size={16}/>
                </button>
              </div>
            ))}
          </div>

          <div className="text-xs text-slate-600">
            Mẹo: Dùng cột <span className="font-semibold">trọng số</span> để tăng/giảm xác suất trúng mỗi mục.
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 rounded-lg bg-slate-50 border">
              <div className="font-semibold mb-1 flex gap-1 items-center"><LinkIcon size={14}/> Chia sẻ</div>
              <p>Dùng nút <span className="font-semibold">Chia sẻ</span> để copy link. Ai mở link này từ bất cứ đâu sẽ thấy cùng danh sách và quay được.</p>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border">
              <div className="font-semibold mb-1 flex gap-1 items-center"><Code2 size={14}/> Nhúng</div>
              <p>Dùng <span className="font-semibold">Mã nhúng</span> để dán vào web khác (iframe).</p>
            </div>
          </div>
        </div>

        {embedOpen && (
          <div className="md:col-span-2 p-3 rounded-xl bg-indigo-50 border border-indigo-200">
            <div className="text-sm font-semibold mb-1">Mã nhúng iframe</div>
            <textarea readOnly value={embedCode()} className="w-full h-24 p-2 rounded-lg border bg-white font-mono text-xs"/>
            <div className="text-xs text-slate-600 mt-1">Mẹo: thay đổi <span className="font-mono">height</span> theo nhu cầu.</div>
          </div>
        )}

        <footer className="md:col-span-2 text-center text-xs text-slate-500 py-2">
          Tạo bởi bạn và ChatGPT • Lưu tự động • Không cần đăng ký
        </footer>
      </div>
    </div>
  );
}
