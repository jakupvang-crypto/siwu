/**
 * AI COMMAND & PROGRESS DASHBOARD
 * Single-file React app: Tailwind for layout, lucide-react for icons,
 * HTML5 Canvas for the 60fps flow graph (bezier streams, pulses, starfield, particles)
 * and DOM overlays for the crisp, clickable hub / category nodes.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, BarChart3, ChevronRight, Code2, Cpu, CornerDownLeft, Crosshair, FlaskConical,
  Gauge, Grid3x3, Hexagon, Microscope, Orbit, Palette, Pause, Play, RotateCcw, Rocket, Search,
  Terminal, X, Zap,
} from 'lucide-react';

/* ───────────────────────────── constants ───────────────────────────── */

const AMBER = '#F59E0B';
const EMERALD = '#10B981';
const TAU = Math.PI * 2;

const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};

const CATS = [
  { id: 'RESEARCH', color: '#06B6D4', icon: Microscope },
  { id: 'DESIGN', color: '#8B5CF6', icon: Palette },
  { id: 'DEVELOPMENT', color: '#F59E0B', icon: Code2 },
  { id: 'TESTING', color: '#EF4444', icon: FlaskConical },
  { id: 'DEPLOYMENT', color: '#10B981', icon: Rocket },
  { id: 'ANALYTICS', color: '#84CC16', icon: BarChart3 },
].map((c) => ({ ...c, rgb: hexToRgb(c.color) }));
const CAT = Object.fromEntries(CATS.map((c, i) => [c.id, { ...c, index: i }]));

const STATUS = {
  'IN-PROG': { color: AMBER, rate: 0.6, base: 0.8 },
  DONE: { color: EMERALD, rate: 0.05, base: 0.5 },
  QUEUE: { color: '#737373', rate: 0.025, base: 0.28 },
  HOLD: { color: '#EF4444', rate: 0, base: 0.3 },
};
const STATUS_ORDER = ['QUEUE', 'IN-PROG', 'HOLD', 'DONE'];

const TAG_STYLE = {
  SYSTEM: 'text-amber-400',
  AGENT: 'text-cyan-400',
  TASK: 'text-emerald-400',
  WARN: 'text-red-400',
  USER: 'text-violet-400',
};

const AGENTS = ['ORION', 'VEGA', 'ATLAS', 'NOVA', 'KESTREL', 'HALCYON', 'LYRA', 'CASSINI'];
const TABS = ['OVERVIEW', 'PIPELINE', 'NEURAL MAP', 'LOGS', 'SETTINGS'];
const HEAT_COLS = 40;

const rand = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const pad = (n) => String(n).padStart(2, '0');
const fmtTime = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const taskId = (n) => `TASK-${pad(n)}`;

const SEED_TASKS = [
  ['Market landscape scan', 'RESEARCH', '8-K', 'DONE', 100],
  ['Competitor filings parse', 'RESEARCH', '10-Q', 'DONE', 100],
  ['User interview synthesis', 'RESEARCH', 'RFC', 'IN-PROG', 72],
  ['Design token system', 'DESIGN', 'SPEC', 'DONE', 100],
  ['Command palette UX', 'DESIGN', 'FIG', 'IN-PROG', 46],
  ['Agent orchestration core', 'DEVELOPMENT', 'PR', 'IN-PROG', 63],
  ['Vector memory store', 'DEVELOPMENT', 'PR', 'IN-PROG', 38],
  ['Streaming ingest pipeline', 'DEVELOPMENT', 'ETL', 'QUEUE', 12],
  ['E2E regression suite', 'TESTING', 'QA', 'IN-PROG', 21],
  ['Load test 10k agents', 'TESTING', 'QA', 'QUEUE', 0],
  ['Canary rollout us-east', 'DEPLOYMENT', 'OPS', 'QUEUE', 0],
  ['Edge cache warmup', 'DEPLOYMENT', 'OPS', 'HOLD', 5],
  ['KPI telemetry model', 'ANALYTICS', '10-K', 'IN-PROG', 55],
  ['Cohort retention report', 'ANALYTICS', '8-K', 'DONE', 100],
  ['Anomaly detection tuning', 'ANALYTICS', 'ML', 'QUEUE', 0],
];

const makeSeedTasks = () =>
  SEED_TASKS.map(([title, cat, code, status, progress], i) => ({
    id: taskId(i + 1),
    title,
    cat,
    code,
    status,
    progress,
    agent: AGENTS[i % AGENTS.length],
    born: 0,
  }));

const makeSeedLogs = () => {
  const now = Date.now();
  const lines = [
    ['SYSTEM', 'Boot sequence complete • core engine MASTERMIND online'],
    ['AGENT', 'ORION attached to RESEARCH stream • 3 NODES'],
    ['TASK', 'TASK-01 Market landscape scan → DONE • 97% confidence'],
    ['AGENT', 'VEGA synced data pipeline • 6 NODES'],
    ['SYSTEM', 'Milestone 01 verified • 94% confidence'],
    ['TASK', 'TASK-04 Design token system → DONE • 99% confidence'],
    ['AGENT', 'ATLAS picked up TASK-06 Agent orchestration core'],
    ['WARN', 'Edge cache warmup on HOLD • upstream quota exceeded'],
    ['SYSTEM', 'Embedding cache hit ratio 91% • 1.2M vectors'],
    ['TASK', 'TASK-14 Cohort retention report → DONE • 95% confidence'],
    ['AGENT', 'NOVA → ANALYTICS handoff • 4 artifacts'],
    ['SYSTEM', 'Milestone 02 verified • 96% confidence'],
    ['SYSTEM', 'Heartbeat OK • latency 14ms • 99.9% uptime'],
  ];
  return lines.map(([tag, msg], i) => ({ id: `seed-${i}`, ts: now - (lines.length - i) * 41000, tag, msg }));
};

const AMBIENT = [
  () => ['SYSTEM', `Milestone ${pad(rint(3, 24))} verified • ${rint(86, 99)}% confidence`],
  () => ['AGENT', `${pick(AGENTS)} synced data pipeline • ${rint(3, 9)} NODES`],
  () => ['AGENT', `${pick(AGENTS)} checkpoint committed • ${rint(2, 48)}k tokens`],
  () => ['SYSTEM', `Heartbeat OK • latency ${rint(8, 42)}ms • 99.${rint(5, 9)}% uptime`],
  () => ['SYSTEM', `Embedding cache hit ratio ${rint(80, 97)}% • ${rint(1, 4)}.${rint(0, 9)}M vectors`],
  () => ['AGENT', `${pick(AGENTS)} → ${pick(CATS).id} handoff • ${rint(2, 8)} artifacts`],
  () => ['WARN', `Retry on shard ${rint(1, 12)} • backoff ${rint(120, 900)}ms`],
  () => ['AGENT', `${pick(AGENTS)} reranked context window • ${rint(4, 32)} chunks`],
];

/** Guess a category from free text; `#design` style tags win. */
const inferCategory = (text) => {
  const tag = text.match(/#(\w+)/);
  if (tag) {
    const hit = CATS.find((c) => c.id.startsWith(tag[1].toUpperCase().slice(0, 3)));
    if (hit) return hit.id;
  }
  const t = text.toLowerCase();
  if (/(test|qa|verify|regress|bug)/.test(t)) return 'TESTING';
  if (/(design|ui|ux|figma|layout|brand|mock)/.test(t)) return 'DESIGN';
  if (/(deploy|release|ship|rollout|infra|launch)/.test(t)) return 'DEPLOYMENT';
  if (/(research|study|interview|explore|investigat|survey)/.test(t)) return 'RESEARCH';
  if (/(data|metric|analy|report|kpi|dashboard|insight)/.test(t)) return 'ANALYTICS';
  return 'DEVELOPMENT';
};

/** Advance tasks that crossed 100% to DONE and return completion log lines. */
const finalize = (list) => {
  const logs = [];
  const next = list.map((t) => {
    if (t.status !== 'DONE' && t.progress >= 100) {
      logs.push(['TASK', `${t.id} ${t.title} → DONE • ${rint(90, 99)}% confidence`]);
      return { ...t, progress: 100, status: 'DONE' };
    }
    return t;
  });
  return { next, logs };
};

const bez = (p, t) => {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p[0] + b * p[2] + c * p[4] + d * p[6], a * p[1] + b * p[3] + c * p[5] + d * p[7]];
};

const makeSprite = (rgb) => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.14, `rgba(${rgb},1)`);
  gr.addColorStop(0.4, `rgba(${rgb},0.32)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return c;
};

/* ───────────────────────────── small UI atoms ───────────────────────────── */

function Corners({ color = AMBER, size = 7 }) {
  const base = { position: 'absolute', width: size, height: size, borderColor: color, pointerEvents: 'none' };
  return (
    <>
      <span style={{ ...base, top: -1, left: -1, borderTopWidth: 1, borderLeftWidth: 1 }} />
      <span style={{ ...base, top: -1, right: -1, borderTopWidth: 1, borderRightWidth: 1 }} />
      <span style={{ ...base, bottom: -1, left: -1, borderBottomWidth: 1, borderLeftWidth: 1 }} />
      <span style={{ ...base, bottom: -1, right: -1, borderBottomWidth: 1, borderRightWidth: 1 }} />
    </>
  );
}

function StatusChip({ status }) {
  const s = STATUS[status];
  return (
    <span
      className="px-1 py-px text-[9px] leading-none tracking-wider border shrink-0 whitespace-nowrap"
      style={{
        color: s.color,
        borderColor: `${s.color}66`,
        background: `${s.color}14`,
        textShadow: status === 'QUEUE' ? 'none' : `0 0 6px ${s.color}`,
      }}
    >
      {status}
    </span>
  );
}

function PanelHeader({ icon: Icon, title, children, className = '' }) {
  return (
    <div className={`h-9 shrink-0 flex items-center gap-2 px-3 border-b border-[#262626] ${className}`}>
      {Icon && <Icon size={12} className="text-amber-500" />}
      <span className="text-[10px] tracking-[0.2em] text-neutral-400 uppercase">{title}</span>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}

function Clock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const d = new Date(now);
  return (
    <div className="flex flex-col items-end leading-none">
      <span className="text-[15px] text-amber-400 tracking-widest" style={{ textShadow: `0 0 10px ${AMBER}88` }}>
        {fmtTime(now)}
      </span>
      <span className="text-[8px] text-neutral-500 tracking-[0.2em] mt-1">
        {d.toISOString().slice(0, 10)} • UTC{d.getTimezoneOffset() <= 0 ? '+' : '-'}
        {pad(Math.abs(d.getTimezoneOffset() / 60))}
      </span>
    </div>
  );
}

/* ───────────────────────────── top bar ───────────────────────────── */

function TopBar({ tab, setTab, view, setView, search, setSearch, searchRef, onSimulate, bursting }) {
  return (
    <header className="h-12 shrink-0 flex items-stretch border-b border-[#262626] bg-[#050505]/90 relative z-20">
      <div className="flex items-center gap-2 px-3 border-r border-[#262626]">
        <Hexagon size={16} className="text-amber-500" style={{ filter: `drop-shadow(0 0 4px ${AMBER})` }} />
        <div className="leading-none">
          <div className="text-[11px] font-bold tracking-[0.25em] text-neutral-100">MISSION//CTRL</div>
          <div className="text-[8px] text-neutral-500 tracking-[0.2em] mt-0.5">AI COMMAND TERMINAL v4.2</div>
        </div>
      </div>

      <nav className="flex items-stretch">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`relative px-2.5 text-[10px] tracking-[0.18em] transition-colors cursor-pointer ${
              tab === t ? 'text-amber-400' : 'text-neutral-500 hover:text-neutral-200'
            }`}
          >
            {t}
            {tab === t && (
              <span
                className="absolute left-2 right-2 bottom-0 h-[2px] bg-amber-500"
                style={{ boxShadow: `0 0 8px ${AMBER}` }}
              />
            )}
          </button>
        ))}
      </nav>

      <div className="flex items-center px-3">
        <span className="flex items-center gap-1.5 px-2 py-[3px] border border-yellow-400/60 bg-yellow-400/10 text-yellow-300 text-[9px] tracking-[0.2em]">
          <span className="w-1.5 h-1.5 rounded-full bg-yellow-300 anim-blink" style={{ boxShadow: '0 0 6px #fde047' }} />
          LIVE • ACTIVE
        </span>
      </div>

      <div className="flex-1 flex items-center justify-center gap-3 px-3 min-w-0">
        <label className="relative flex items-center w-full max-w-[380px] group">
          <Search size={12} className="absolute left-2.5 text-neutral-500 group-focus-within:text-amber-400" />
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search task, agent, or milestone..."
            className="w-full h-7 bg-[#0b0b0b] border border-[#262626] focus:border-amber-500/70 outline-none pl-7 pr-12 text-[11px] text-neutral-200 placeholder:text-neutral-600"
          />
          {search ? (
            <button onClick={() => setSearch('')} className="absolute right-2 text-neutral-500 hover:text-amber-400 cursor-pointer">
              <X size={12} />
            </button>
          ) : (
            <kbd className="absolute right-2 text-[9px] text-neutral-600 border border-[#262626] px-1">/</kbd>
          )}
        </label>
        <div className="flex border border-[#262626] shrink-0">
          {[
            ['HEATMAP', Grid3x3],
            ['3D GRAPH', Orbit],
          ].map(([v, Icon]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`flex items-center gap-1.5 h-7 px-2.5 text-[9px] tracking-[0.18em] cursor-pointer transition-colors ${
                view === v ? 'bg-amber-500/15 text-amber-400' : 'text-neutral-500 hover:text-neutral-200'
              }`}
            >
              <Icon size={11} />
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4 px-3 border-l border-[#262626]">
        <Clock />
        <button
          onClick={onSimulate}
          className={`flex items-center gap-1.5 h-8 px-3 border text-[10px] tracking-[0.18em] cursor-pointer transition-all ${
            bursting
              ? 'border-amber-400 bg-amber-500 text-black'
              : 'border-amber-500/70 text-amber-400 hover:bg-amber-500/15'
          }`}
          style={{ boxShadow: bursting ? `0 0 22px ${AMBER}` : `0 0 10px ${AMBER}33` }}
        >
          <Zap size={12} className={bursting ? 'anim-blink' : ''} />
          {bursting ? 'SIMULATING…' : 'SIMULATE PROGRESS'}
        </button>
      </div>
    </header>
  );
}

/* ───────────────────────────── sidebar / queue ───────────────────────────── */

function Sidebar({ tasks, visibleTasks, listRef, itemRefs, selected, onSelect, hoverTask, setHoverTask }) {
  const counts = useMemo(() => {
    const c = { DONE: 0, 'IN-PROG': 0, QUEUE: 0, HOLD: 0 };
    tasks.forEach((t) => (c[t.status] += 1));
    return c;
  }, [tasks]);

  return (
    <aside className="w-[290px] shrink-0 flex flex-col border-r border-[#262626] bg-[#050505]/85 relative z-10">
      <PanelHeader icon={Activity} title="Active Queue / Tasks">
        <span className="text-[10px] text-amber-400">{tasks.length}</span>
      </PanelHeader>
      <div className="grid grid-cols-4 border-b border-[#262626] text-center">
        {['DONE', 'IN-PROG', 'QUEUE', 'HOLD'].map((s) => (
          <div key={s} className="py-1.5 border-r last:border-r-0 border-[#262626]">
            <div className="text-[13px] leading-none" style={{ color: STATUS[s].color }}>
              {pad(counts[s])}
            </div>
            <div className="text-[8px] text-neutral-600 tracking-[0.15em] mt-1">{s}</div>
          </div>
        ))}
      </div>
      <ul ref={listRef} className="flex-1 min-h-0 overflow-y-auto scroll-thin">
        {visibleTasks.map((t) => {
          const cat = CAT[t.cat];
          const isSel = selected?.type === 'task' && selected.id === t.id;
          const isHover = hoverTask === t.id;
          const fresh = t.born && Date.now() - t.born < 2500;
          return (
            <li
              key={t.id}
              ref={(el) => (el ? itemRefs.current.set(t.id, el) : itemRefs.current.delete(t.id))}
              onMouseEnter={() => setHoverTask(t.id)}
              onMouseLeave={() => setHoverTask(null)}
              onClick={() => onSelect(isSel ? null : { type: 'task', id: t.id })}
              className={`relative px-3 py-[7px] border-b border-[#161616] cursor-pointer transition-colors ${
                fresh ? 'anim-slide-in' : ''
              } ${isSel ? 'bg-amber-500/[0.08]' : isHover ? 'bg-white/[0.03]' : ''}`}
            >
              {(isSel || isHover) && (
                <span className="absolute left-0 top-0 bottom-0 w-[2px]" style={{ background: isSel ? AMBER : cat.color }} />
              )}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-neutral-500 shrink-0">{t.id}</span>
                <span className={`text-[11px] truncate ${isSel ? 'text-amber-200' : 'text-neutral-200'}`}>{t.title}</span>
                <span className="ml-auto">
                  <StatusChip status={t.status} />
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <span
                  className="text-[8px] px-1 leading-[12px] border shrink-0 w-9 text-center"
                  style={{ color: cat.color, borderColor: `${cat.color}55` }}
                >
                  {t.code}
                </span>
                <div className="flex-1 h-[3px] bg-[#1a1a1a] relative overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 transition-[width] duration-700"
                    style={{ width: `${t.progress}%`, background: cat.color, boxShadow: `0 0 6px ${cat.color}` }}
                  />
                </div>
                <span className="text-[9px] text-neutral-400 w-8 text-right">{Math.floor(t.progress)}%</span>
              </div>
              {/* port where the flow line leaves the queue */}
              <span
                className="absolute -right-[3px] top-1/2 -translate-y-1/2 w-[5px] h-[5px] rotate-45"
                style={{ background: cat.color, boxShadow: `0 0 6px ${cat.color}`, opacity: t.status === 'QUEUE' ? 0.4 : 1 }}
              />
            </li>
          );
        })}
        {visibleTasks.length === 0 && (
          <li className="p-4 text-[10px] text-neutral-600 tracking-widest">NO MATCHES // REFINE QUERY</li>
        )}
      </ul>
    </aside>
  );
}

/* ───────────────────────────── flow graph (centerpiece) ───────────────────────────── */

function FlowGraph({
  tasks, visibleIds, selected, onSelect, hoverTask, hoverCat, setHoverCat, settings, setSettings,
  listRef, itemRefs, engine, completion, throughput, heat, onBoost, onToggleHold,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const hubRef = useRef(null);
  const badgeRefs = useRef([]);
  const S = useRef({});

  const focusTask = hoverTask || (selected?.type === 'task' ? selected.id : null);
  const focusCat = hoverCat || (selected?.type === 'cat' ? selected.id : null);
  S.current = { tasks, visibleIds, focusTask, focusCat, settings, hoverCat };

  const catStats = useMemo(
    () =>
      CATS.map((c) => {
        const ts = tasks.filter((t) => t.cat === c.id);
        return {
          total: ts.length,
          done: ts.filter((t) => t.status === 'DONE').length,
          avg: ts.length ? ts.reduce((a, t) => a + t.progress, 0) / ts.length : 0,
        };
      }),
    [tasks],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas.getContext('2d');
    const sprites = Object.fromEntries(CATS.map((c) => [c.id, makeSprite(c.rgb)]));
    const ambSprite = makeSprite('245,158,11');
    let W = 0, H = 0, dpr = 1, raf = 0;
    let last = performance.now();
    let rot = 0.4, rotVel = 0;
    let geo = null, geoAt = 0, geoDirty = true;
    let hubGlow = 0;
    const catPing = CATS.map(() => 0);

    const stars = Array.from({ length: 150 }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random() * 1.1 + 0.2,
      p: Math.random() * TAU, v: rand(0.002, 0.008),
    }));
    const motes = CATS.map(() =>
      Array.from({ length: 14 }, () => ({
        r: rand(34, 70), a: Math.random() * TAU, y: rand(-18, 18), v: rand(0.15, 0.5) * (Math.random() < 0.5 ? -1 : 1),
        p: Math.random() * TAU, s: rand(0.8, 1.8),
      })),
    );

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      geoDirty = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    const list = listRef.current;
    const onScroll = () => (geoDirty = true);
    list?.addEventListener('scroll', onScroll, { passive: true });

    // All layout reads happen here, batched, never interleaved with style writes.
    const computeGeo = () => {
      const wr = wrap.getBoundingClientRect();
      const lr = list?.getBoundingClientRect();
      const hr = hubRef.current.getBoundingClientRect();
      const anchors = {};
      if (lr) {
        const top = lr.top - wr.top + 3, bot = lr.bottom - wr.top - 3;
        for (const [id, el] of itemRefs.current) {
          const r = el.getBoundingClientRect();
          const y = r.top + r.height / 2 - wr.top;
          anchors[id] = { y: Math.max(top, Math.min(bot, y)), vis: y >= top && y <= bot };
        }
      }
      return {
        anchors,
        hub: { x0: hr.left - wr.left, x1: hr.right - wr.left, y: hr.top + hr.height / 2 - wr.top, h: hr.height },
        bw: badgeRefs.current.map((b) => (b ? b.offsetWidth / 2 : 50)),
      };
    };

    const strokeGlow = (p, rgb, alpha, width, dash, t) => {
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
      ctx.strokeStyle = `rgba(${rgb},${alpha * 0.16})`;
      ctx.lineWidth = width * 5;
      ctx.stroke();
      ctx.strokeStyle = `rgba(${rgb},${alpha})`;
      ctx.lineWidth = width;
      ctx.stroke();
      if (dash) {
        ctx.setLineDash([2, 16]);
        ctx.lineDashOffset = -t * 46;
        ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.55})`;
        ctx.lineWidth = width + 0.6;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const { tasks: ts, visibleIds: vis, focusTask: fT, focusCat: fC, settings: st, hoverCat: hC } = S.current;
      const flow = st.flow;
      const bursting = engine.burstUntil.current > now;

      if (geoDirty || now - geoAt > 220) {
        geo = computeGeo();
        geoAt = now;
        geoDirty = false;
      }
      const { anchors, hub, bw } = geo;

      // ── 3D constellation projection ──
      const targetVel = hC ? 0 : 0.09 * st.rotSpeed * (bursting ? 3.5 : 1);
      rotVel += (targetVel - rotVel) * Math.min(1, dt * 3);
      rot += rotVel * dt;
      const cx = Math.max(hub.x1 + 90, W * 0.775);
      const cy = H * 0.5;
      const R = Math.max(70, Math.min(W * 0.15, H * 0.4, 210, (W - cx) * 0.62));
      const F = 1000;
      const proj = CATS.map((c, i) => {
        const a = rot + (i * TAU) / CATS.length;
        const x = Math.cos(a) * R;
        const z = Math.sin(a) * R;
        const y = Math.sin(a) * R * 0.62 + (i % 2 ? 1 : -1) * R * 0.1;
        const s = F / (F + z);
        return { x: cx + x * s, y: cy + y * s, s, depth: (1 - Math.sin(a)) / 2 };
      });
      // style writes after all reads
      proj.forEach((p, i) => {
        const el = badgeRefs.current[i];
        if (!el) return;
        el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) scale(${p.s.toFixed(3)})`;
        el.style.zIndex = String(10 + Math.round(p.s * 50));
        el.style.opacity = String(0.5 + 0.5 * p.depth);
      });

      // ── pulses: spawn + advance ──
      const pulses = engine.pulses.current;
      if (flow) {
        const k = st.density * (bursting ? 5 : 1);
        for (const task of ts) {
          if (!anchors[task.id]) continue;
          if (Math.random() < STATUS[task.status].rate * k * dt) engine.spawn(task.id);
        }
      }
      const byId = {};
      ts.forEach((x, i) => (byId[x.id] = { task: x, idx: i }));

      // ── geometry for curves ──
      const n = ts.length;
      const sp = Math.min(3.2, (hub.h * 0.7) / Math.max(1, n));
      const taskCurve = {};
      ts.forEach((task, i) => {
        const an = anchors[task.id];
        if (!an) return;
        const ey = hub.y + (i - (n - 1) / 2) * sp;
        const d = hub.x0;
        taskCurve[task.id] = [0, an.y, d * 0.5, an.y, hub.x0 - d * 0.45, ey, hub.x0, ey];
      });
      const catCurve = CATS.map((c, i) => {
        const p = proj[i];
        const sy = hub.y + (i - 2.5) * 7;
        const ex = p.x - bw[i] * p.s - 2;
        const d = Math.max(30, ex - hub.x1);
        return [hub.x1, sy, hub.x1 + d * 0.45, sy, ex - d * 0.45, p.y, ex, p.y];
      });

      // ── draw ──
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (st.stars) {
        for (const s of stars) {
          s.x -= s.v * dt * (bursting ? 6 : 1);
          if (s.x < 0) s.x += 1;
          const a = 0.25 + 0.35 * Math.sin(t * 1.6 + s.p);
          ctx.fillStyle = `rgba(255,255,255,${a})`;
          ctx.fillRect(s.x * W, s.y * H, s.r, s.r);
        }
      }

      // orbit ellipse + constellation links
      ctx.strokeStyle = 'rgba(245,158,11,0.10)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      for (let k = 0; k <= 64; k++) {
        const a = (k / 64) * TAU;
        const x = Math.cos(a) * R, z = Math.sin(a) * R, y = Math.sin(a) * R * 0.62;
        const s = F / (F + z);
        const px = cx + x * s, py = cy + y * s;
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < CATS.length; i++) {
        const a = proj[i], b = proj[(i + 2) % CATS.length];
        ctx.strokeStyle = `rgba(255,255,255,${0.04 + 0.05 * Math.min(a.depth, b.depth)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      ctx.globalCompositeOperation = 'lighter';

      // task → hub streams
      const focusTaskObj = fT ? byId[fT]?.task : null;
      for (const task of ts) {
        const p = taskCurve[task.id];
        if (!p) continue;
        let alpha = STATUS[task.status].base;
        let width = 1;
        if (fT) {
          if (task.id === fT) { alpha = 1; width = 2; } else alpha *= 0.12;
        } else if (fC) {
          if (task.cat === fC) { alpha = Math.max(alpha, 0.85); width = 1.6; } else alpha *= 0.12;
        }
        if (!anchors[task.id].vis) alpha *= 0.25;
        if (vis && !vis.has(task.id)) continue;
        strokeGlow(p, CAT[task.cat].rgb, alpha, width, flow && task.status === 'IN-PROG' && alpha > 0.5, t);
      }

      // hub → category branches
      catCurve.forEach((p, i) => {
        const c = CATS[i];
        let alpha = 0.7;
        const focusC = focusTaskObj ? focusTaskObj.cat : fC;
        if (focusC) alpha = focusC === c.id ? 1 : 0.1;
        const count = ts.filter((x) => x.cat === c.id).length;
        strokeGlow(p, c.rgb, alpha * (0.55 + 0.45 * proj[i].depth), 1 + Math.min(2.4, count * 0.35), flow && alpha > 0.5, t);
      });

      // orbiting micro-dots around each category node
      CATS.forEach((c, i) => {
        const p = proj[i];
        for (const m of motes[i]) {
          m.a += m.v * dt * (bursting ? 3 : 1);
          const x = p.x + Math.cos(m.a) * m.r * p.s;
          const y = p.y + Math.sin(m.a) * m.r * 0.38 * p.s + m.y * p.s;
          const a = (0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + m.p))) * (0.4 + 0.6 * p.depth);
          ctx.fillStyle = `rgba(${c.rgb},${a})`;
          ctx.fillRect(x, y, m.s * p.s, m.s * p.s);
        }
        // arrival ripple
        if (catPing[i] > 0.01) {
          const k = 1 - catPing[i];
          ctx.strokeStyle = `rgba(${c.rgb},${catPing[i] * 0.8})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, (bw[i] + 6 + k * 26) * p.s, (16 + k * 18) * p.s, 0, 0, TAU);
          ctx.stroke();
          catPing[i] = Math.max(0, catPing[i] - dt * 1.6);
        }
      });

      // pulses
      if (!flow) pulses.length = 0;
      for (let k = pulses.length - 1; k >= 0; k--) {
        const pu = pulses[k];
        const info = byId[pu.task];
        const c1 = taskCurve[pu.task];
        if (!info || !c1) { pulses.splice(k, 1); continue; }
        const ci = CAT[info.task.cat].index;
        const c2 = catCurve[ci];
        const prevT = pu.t;
        pu.t += pu.speed * dt * (pu.t < 1 ? 1 : 1.25);
        if (prevT < 1 && pu.t >= 1) hubGlow = Math.min(1.6, hubGlow + 0.12 * pu.size);
        if (pu.t >= 2) {
          catPing[ci] = 1;
          engine.arrivals.current += 1;
          engine.activity.current[info.task.cat] += 1;
          pulses.splice(k, 1);
          continue;
        }
        const dim = (fT && pu.task !== fT) || (fC && info.task.cat !== fC) ? 0.15 : 1;
        if (vis && !vis.has(pu.task)) continue;
        const sprite = pu.amber ? ambSprite : sprites[info.task.cat];
        for (let j = 7; j >= 0; j--) {
          const tt = pu.t - j * 0.016;
          if (tt < 0) continue;
          const [x, y] = tt < 1 ? bez(c1, tt) : bez(c2, tt - 1);
          const r = (j === 0 ? 9 : 6 - j * 0.6) * pu.size;
          ctx.globalAlpha = dim * (j === 0 ? 1 : 0.55 * (1 - j / 8));
          ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
        }
        ctx.globalAlpha = 1;
      }

      // hub shockwave
      if (bursting || hubGlow > 0.3) {
        const k = (t * 0.9) % 1;
        ctx.strokeStyle = `rgba(245,158,11,${(1 - k) * 0.35 * Math.min(1, hubGlow)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc((hub.x0 + hub.x1) / 2, hub.y, 70 + k * 120, 0, TAU);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';

      hubGlow = Math.max(bursting ? 1 : 0, hubGlow - dt * 0.9);
      hubRef.current?.style.setProperty('--g', hubGlow.toFixed(3));
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      list?.removeEventListener('scroll', onScroll);
    };
  }, [engine, itemRefs, listRef]);

  const inFlight = engine.pulses.current.length;
  const selTask = selected?.type === 'task' ? tasks.find((t) => t.id === selected.id) : null;

  return (
    <section className="flex-1 min-h-0 flex flex-col">
      <PanelHeader icon={Cpu} title="Neural Flow // Core Engine">
        <span className="hidden lg:flex items-center gap-1.5 text-[9px] tracking-[0.18em] text-neutral-500">
          <Crosshair size={11} className="text-amber-500/70" /> CLICK A NODE TO INSPECT
        </span>
        <span className="w-px h-4 bg-[#262626]" />
        <button
          onClick={() => setSettings((s) => ({ ...s, flow: !s.flow }))}
          className={`flex items-center gap-1.5 px-2 h-6 border text-[9px] tracking-[0.18em] cursor-pointer ${
            settings.flow ? 'border-emerald-500/50 text-emerald-400 bg-emerald-500/10' : 'border-[#333] text-neutral-500'
          }`}
        >
          {settings.flow ? <Pause size={10} /> : <Play size={10} />}
          TOGGLE FLOW ANIMATION
        </button>
        <span className="w-px h-4 bg-[#262626]" />
        <div className="flex items-center gap-2">
          <span className="text-[9px] tracking-[0.18em] text-neutral-500">COMPLETE</span>
          <div className="w-24 h-[5px] bg-[#1a1a1a] flex gap-px">
            {Array.from({ length: 20 }, (_, i) => (
              <span
                key={i}
                className="flex-1"
                style={{
                  background: i < Math.round(completion / 5) ? EMERALD : '#1f1f1f',
                  boxShadow: i < Math.round(completion / 5) ? `0 0 4px ${EMERALD}` : 'none',
                }}
              />
            ))}
          </div>
          <span className="text-[12px] text-emerald-400 w-12 text-right" style={{ textShadow: `0 0 8px ${EMERALD}` }}>
            {completion.toFixed(1)}%
          </span>
        </div>
      </PanelHeader>

      <div
        ref={wrapRef}
        className="relative flex-1 min-h-0 overflow-hidden dot-grid scanline"
        onClick={() => onSelect(null)}
      >
        <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

        {/* zone labels */}
        <span className="absolute left-3 top-2 text-[8px] tracking-[0.3em] text-neutral-600">INGEST ▸ {tasks.length} STREAMS</span>
        <span className="absolute left-[34%] -translate-x-1/2 top-2 text-[8px] tracking-[0.3em] text-neutral-600">PROGRESS HUB</span>
        <span className="absolute right-3 top-2 text-[8px] tracking-[0.3em] text-neutral-600">CATEGORY NODES ◂ 3D</span>

        {/* central hub */}
        <div
          ref={hubRef}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(selected?.type === 'hub' ? null : { type: 'hub' });
          }}
          className="hub-glow absolute left-[34%] top-1/2 -translate-x-1/2 -translate-y-1/2 w-[170px] h-[150px] border border-amber-500/80 bg-[#080604]/90 cursor-pointer z-20 flex flex-col items-center justify-center"
        >
          <Corners color={AMBER} size={10} />
          <div className="absolute -inset-5 border border-dashed border-amber-500/20 rounded-full anim-spin pointer-events-none" />
          <div className="absolute -inset-9 border border-dotted border-cyan-400/15 rounded-full anim-spin-rev pointer-events-none" />
          <span className="text-[8px] tracking-[0.3em] text-amber-500/70">CORE ENGINE</span>
          <div className="flex items-center gap-1.5 mt-1">
            <Cpu size={14} className="text-amber-400" style={{ filter: `drop-shadow(0 0 4px ${AMBER})` }} />
            <span className="text-[13px] font-bold tracking-[0.2em] text-amber-300">MASTERMIND</span>
          </div>
          <span className="text-[26px] leading-none mt-2 text-neutral-50" style={{ textShadow: `0 0 14px ${AMBER}` }}>
            {completion.toFixed(1)}
            <span className="text-[12px] text-amber-400">%</span>
          </span>
          <div className="flex gap-3 mt-2 text-[8px] tracking-[0.15em] text-neutral-500">
            <span>
              THRU <span className="text-cyan-400">{throughput}</span>/s
            </span>
            <span>
              PKT <span className="text-emerald-400">{inFlight}</span>
            </span>
          </div>
        </div>

        {/* 3D category constellation (positions driven by the canvas loop) */}
        {CATS.map((c, i) => {
          const st = catStats[i];
          const sel = selected?.type === 'cat' && selected.id === c.id;
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              ref={(el) => (badgeRefs.current[i] = el)}
              onMouseEnter={() => setHoverCat(c.id)}
              onMouseLeave={() => setHoverCat(null)}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(sel ? null : { type: 'cat', id: c.id });
              }}
              className="absolute left-0 top-0 flex items-center gap-1.5 px-2 h-7 border bg-[#050505]/90 cursor-pointer will-change-transform whitespace-nowrap"
              style={{
                borderColor: c.color,
                color: c.color,
                boxShadow: `0 0 ${sel ? 22 : 12}px ${c.color}${sel ? 'aa' : '55'}, inset 0 0 10px ${c.color}22`,
              }}
            >
              <Icon size={11} />
              <span className="text-[10px] tracking-[0.15em] font-medium">{c.id}</span>
              <span className="text-[9px] text-neutral-400">
                {st.done}/{st.total}
              </span>
            </button>
          );
        })}

        {/* legend */}
        <div className="absolute left-[34%] -translate-x-1/2 bottom-2 flex items-center gap-3 text-[8px] tracking-[0.2em] text-neutral-500 pointer-events-none">
          {Object.entries(STATUS).map(([k, v]) => (
            <span key={k} className="flex items-center gap-1">
              <span className="w-1.5 h-1.5" style={{ background: v.color, boxShadow: `0 0 4px ${v.color}` }} />
              {k}
            </span>
          ))}
          {!settings.flow && <span className="text-red-400">FLOW PAUSED</span>}
        </div>

        {selected && (
          <Inspector
            selected={selected}
            tasks={tasks}
            task={selTask}
            completion={completion}
            throughput={throughput}
            inFlight={inFlight}
            heat={heat}
            onSelect={onSelect}
            onBoost={onBoost}
            onToggleHold={onToggleHold}
          />
        )}
      </div>
    </section>
  );
}

function Inspector({ selected, tasks, task, completion, throughput, inFlight, heat, onSelect, onBoost, onToggleHold }) {
  let body = null;
  let color = AMBER;
  let title = '';

  if (selected.type === 'task' && task) {
    const cat = CAT[task.cat];
    color = cat.color;
    title = `${task.id} // INSPECT`;
    const eta = task.status === 'DONE' ? '—' : task.status === 'IN-PROG' ? `${Math.ceil((100 - task.progress) / 0.7)}s` : 'PENDING';
    body = (
      <>
        <div className="text-[12px] text-neutral-100 mb-2">{task.title}</div>
        <Row k="STATUS" v={<StatusChip status={task.status} />} />
        <Row k="CATEGORY" v={<span style={{ color: cat.color }}>{task.cat}</span>} />
        <Row k="DOC CODE" v={task.code} />
        <Row k="AGENT" v={<span className="text-cyan-400">{task.agent}</span>} />
        <Row k="ETA" v={eta} />
        <div className="mt-2 h-1 bg-[#1a1a1a]">
          <div className="h-full" style={{ width: `${task.progress}%`, background: cat.color, boxShadow: `0 0 6px ${cat.color}` }} />
        </div>
        <div className="text-[9px] text-neutral-500 mt-2 tracking-wider">
          ROUTE: {task.id} <ChevronRight size={8} className="inline" /> MASTERMIND <ChevronRight size={8} className="inline" />{' '}
          <span style={{ color: cat.color }}>{task.cat}</span>
        </div>
        <div className="flex gap-1.5 mt-3">
          <button
            onClick={() => onBoost(task.id)}
            disabled={task.status === 'DONE'}
            className="flex-1 flex items-center justify-center gap-1 h-6 border border-amber-500/60 text-amber-400 text-[9px] tracking-[0.15em] hover:bg-amber-500/15 disabled:opacity-30 cursor-pointer"
          >
            <Zap size={10} /> BOOST
          </button>
          <button
            onClick={() => onToggleHold(task.id)}
            disabled={task.status === 'DONE'}
            className="flex-1 flex items-center justify-center gap-1 h-6 border border-[#333] text-neutral-300 text-[9px] tracking-[0.15em] hover:border-neutral-400 disabled:opacity-30 cursor-pointer"
          >
            {task.status === 'HOLD' || task.status === 'QUEUE' ? <Play size={10} /> : <Pause size={10} />}
            {task.status === 'HOLD' ? 'RESUME' : task.status === 'QUEUE' ? 'START' : 'HOLD'}
          </button>
        </div>
      </>
    );
  } else if (selected.type === 'cat') {
    const cat = CAT[selected.id];
    color = cat.color;
    title = `${cat.id} // NODE`;
    const ts = tasks.filter((t) => t.cat === cat.id);
    const avg = ts.length ? ts.reduce((a, t) => a + t.progress, 0) / ts.length : 0;
    const recent = heat.slice(-10).reduce((a, h) => a + (h[cat.id] || 0), 0);
    body = (
      <>
        <Row k="TASKS" v={ts.length} />
        <Row k="COMPLETED" v={<span className="text-emerald-400">{ts.filter((t) => t.status === 'DONE').length}</span>} />
        <Row k="AVG PROGRESS" v={`${avg.toFixed(1)}%`} />
        <Row k="PACKETS / 10s" v={<span style={{ color: cat.color }}>{recent}</span>} />
        <div className="mt-2 max-h-[110px] overflow-y-auto scroll-thin">
          {ts.map((t) => (
            <button
              key={t.id}
              onClick={() => onSelect({ type: 'task', id: t.id })}
              className="w-full flex items-center gap-2 py-1 text-left text-[10px] hover:bg-white/5 cursor-pointer"
            >
              <span className="text-neutral-500">{t.id}</span>
              <span className="truncate text-neutral-300">{t.title}</span>
              <span className="ml-auto text-neutral-400">{Math.floor(t.progress)}%</span>
            </button>
          ))}
        </div>
      </>
    );
  } else if (selected.type === 'hub') {
    title = 'MASTERMIND // CORE';
    body = (
      <>
        <Row k="GLOBAL COMPLETION" v={<span className="text-emerald-400">{completion.toFixed(2)}%</span>} />
        <Row k="STREAMS" v={tasks.length} />
        <Row k="PACKETS IN FLIGHT" v={inFlight} />
        <Row k="THROUGHPUT" v={`${throughput} pkt/s`} />
        <Row k="AGENTS ONLINE" v={<span className="text-cyan-400">{AGENTS.length}</span>} />
        <Row k="ACTIVE" v={tasks.filter((t) => t.status === 'IN-PROG').length} />
      </>
    );
  } else return null;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute right-3 bottom-3 w-[264px] border bg-[#070707]/95 p-3 z-[200] anim-log-in"
      style={{ borderColor: `${color}aa`, boxShadow: `0 0 24px ${color}33` }}
    >
      <Corners color={color} />
      <div className="flex items-center mb-2">
        <Gauge size={11} style={{ color }} />
        <span className="ml-1.5 text-[9px] tracking-[0.2em]" style={{ color }}>
          {title}
        </span>
        <button onClick={() => onSelect(null)} className="ml-auto text-neutral-500 hover:text-neutral-200 cursor-pointer">
          <X size={12} />
        </button>
      </div>
      {body}
    </div>
  );
}

function Row({ k, v }) {
  return (
    <div className="flex items-center justify-between py-[3px] border-b border-[#161616] text-[10px]">
      <span className="text-neutral-500 tracking-[0.12em]">{k}</span>
      <span className="text-neutral-200">{v}</span>
    </div>
  );
}

/* ───────────────────────────── heatmap view ───────────────────────────── */

function Heatmap({ heat, tasks, onSelect }) {
  const max = Math.max(1, ...heat.flatMap((h) => CATS.map((c) => h[c.id] || 0)));
  const cols = Array.from({ length: HEAT_COLS }, (_, i) => heat[heat.length - HEAT_COLS + i] || null);
  return (
    <section className="flex-1 min-h-0 flex flex-col">
      <PanelHeader icon={Grid3x3} title="Activity Heatmap // Packets per second">
        <span className="text-[9px] text-neutral-500 tracking-[0.15em]">WINDOW {HEAT_COLS}s • PEAK {max}</span>
      </PanelHeader>
      <div className="flex-1 min-h-0 overflow-y-auto scroll-thin p-4 dot-grid">
        <div className="border border-[#262626] bg-[#050505]/90 p-3 relative">
          <Corners />
          {CATS.map((c) => (
            <div key={c.id} className="flex items-center gap-3 mb-1 last:mb-0">
              <span className="w-24 text-[9px] tracking-[0.18em]" style={{ color: c.color }}>
                {c.id}
              </span>
              <div className="flex-1 grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${HEAT_COLS}, minmax(0,1fr))` }}>
                {cols.map((h, i) => {
                  const v = h ? h[c.id] || 0 : 0;
                  const a = v ? 0.15 + 0.85 * (v / max) : 0.04;
                  return (
                    <span
                      key={i}
                      title={`${v} pkt`}
                      className="h-5 transition-colors duration-500"
                      style={{ background: `rgba(${c.rgb},${a})`, boxShadow: v / max > 0.6 ? `0 0 6px ${c.color}` : 'none' }}
                    />
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex justify-between text-[8px] text-neutral-600 tracking-widest mt-2 pl-[108px]">
            <span>-{HEAT_COLS}s</span>
            <span>-{HEAT_COLS / 2}s</span>
            <span>NOW</span>
          </div>
        </div>

        <div className="text-[9px] tracking-[0.25em] text-neutral-500 mt-5 mb-2">TASK PROGRESS MATRIX</div>
        <div className="grid grid-cols-3 xl:grid-cols-5 gap-[3px]">
          {tasks.map((t) => {
            const c = CAT[t.cat];
            return (
              <button
                key={t.id}
                onClick={() => onSelect({ type: 'task', id: t.id })}
                className="relative h-12 border border-[#1f1f1f] text-left px-2 py-1 overflow-hidden cursor-pointer hover:border-amber-500/60"
                style={{ background: `linear-gradient(90deg, rgba(${c.rgb},0.28) ${t.progress}%, #0a0a0a ${t.progress}%)` }}
              >
                <div className="flex items-center justify-between text-[9px]">
                  <span className="text-neutral-400">{t.id}</span>
                  <span style={{ color: STATUS[t.status].color }}>{Math.floor(t.progress)}%</span>
                </div>
                <div className="text-[10px] text-neutral-200 truncate mt-0.5">{t.title}</div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────── pipeline view ───────────────────────────── */

function Pipeline({ tasks, selected, onSelect, onToggleHold, onBoost }) {
  return (
    <section className="flex-1 min-h-0 flex flex-col">
      <PanelHeader icon={Activity} title="Pipeline // Stage board" />
      <div className="flex-1 min-h-0 grid grid-cols-4 dot-grid">
        {STATUS_ORDER.map((s) => {
          const items = tasks.filter((t) => t.status === s);
          return (
            <div key={s} className="flex flex-col min-h-0 border-r last:border-r-0 border-[#262626]">
              <div className="h-8 shrink-0 flex items-center px-3 gap-2 border-b border-[#262626] bg-[#050505]/90">
                <span className="w-1.5 h-1.5" style={{ background: STATUS[s].color, boxShadow: `0 0 5px ${STATUS[s].color}` }} />
                <span className="text-[10px] tracking-[0.2em]" style={{ color: STATUS[s].color }}>
                  {s}
                </span>
                <span className="ml-auto text-[10px] text-neutral-500">{pad(items.length)}</span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto scroll-thin p-2 space-y-2">
                {items.map((t) => {
                  const c = CAT[t.cat];
                  const sel = selected?.type === 'task' && selected.id === t.id;
                  return (
                    <div
                      key={t.id}
                      onClick={() => onSelect(sel ? null : { type: 'task', id: t.id })}
                      className={`group relative border bg-[#080808]/95 p-2 cursor-pointer ${sel ? 'border-amber-500/70' : 'border-[#222] hover:border-[#3a3a3a]'}`}
                    >
                      <span className="absolute left-0 top-0 bottom-0 w-[2px]" style={{ background: c.color, boxShadow: `0 0 6px ${c.color}` }} />
                      <div className="flex items-center text-[9px] text-neutral-500">
                        {t.id} • {t.code}
                        <span className="ml-auto" style={{ color: c.color }}>
                          {t.cat}
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-200 mt-1 truncate">{t.title}</div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="flex-1 h-[3px] bg-[#1a1a1a]">
                          <div className="h-full transition-[width] duration-700" style={{ width: `${t.progress}%`, background: c.color }} />
                        </div>
                        <span className="text-[9px] text-neutral-400">{Math.floor(t.progress)}%</span>
                      </div>
                      <div className="flex items-center mt-1.5 text-[9px]">
                        <span className="text-cyan-500/80">@{t.agent}</span>
                        {s !== 'DONE' && (
                          <span className="ml-auto hidden group-hover:flex gap-1">
                            <button
                              onClick={(e) => { e.stopPropagation(); onToggleHold(t.id); }}
                              className="px-1.5 border border-[#333] text-neutral-300 hover:border-neutral-400 cursor-pointer"
                            >
                              {s === 'IN-PROG' ? 'HOLD' : s === 'HOLD' ? 'RESUME' : 'START'}
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); onBoost(t.id); }}
                              className="px-1.5 border border-amber-500/50 text-amber-400 hover:bg-amber-500/15 cursor-pointer"
                            >
                              BOOST
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ───────────────────────────── settings view ───────────────────────────── */

function SettingsPanel({ settings, setSettings, onReset }) {
  const toggles = [
    ['flow', 'FLOW ANIMATION', 'Animated light pulses and dashed stream texture'],
    ['autoSim', 'AUTONOMOUS PROGRESS', 'Agents advance tasks and emit log events every second'],
    ['stars', 'STARFIELD', 'Drifting star layer behind the graph'],
  ];
  const sliders = [
    ['rotSpeed', 'CONSTELLATION ROTATION', 0, 3, 0.1],
    ['density', 'PULSE DENSITY', 0, 3, 0.1],
    ['speed', 'PROGRESS RATE', 0.25, 4, 0.25],
  ];
  return (
    <section className="flex-1 min-h-0 flex flex-col">
      <PanelHeader icon={Gauge} title="Settings // Runtime parameters" />
      <div className="flex-1 min-h-0 overflow-y-auto scroll-thin p-5 dot-grid">
        <div className="max-w-[640px] border border-[#262626] bg-[#050505]/95 relative">
          <Corners />
          {toggles.map(([k, label, desc]) => (
            <button
              key={k}
              onClick={() => setSettings((s) => ({ ...s, [k]: !s[k] }))}
              className="w-full flex items-center gap-4 px-4 py-3 border-b border-[#1a1a1a] text-left hover:bg-white/[0.02] cursor-pointer"
            >
              <div>
                <div className="text-[11px] tracking-[0.18em] text-neutral-200">{label}</div>
                <div className="text-[10px] text-neutral-500 mt-0.5">{desc}</div>
              </div>
              <span
                className={`ml-auto w-9 h-4 border relative transition-colors ${settings[k] ? 'border-emerald-500 bg-emerald-500/20' : 'border-[#333]'}`}
              >
                <span
                  className="absolute top-[2px] w-2.5 h-2.5 transition-all"
                  style={{
                    left: settings[k] ? 20 : 2,
                    background: settings[k] ? EMERALD : '#555',
                    boxShadow: settings[k] ? `0 0 6px ${EMERALD}` : 'none',
                  }}
                />
              </span>
            </button>
          ))}
          {sliders.map(([k, label, min, max, step]) => (
            <label key={k} className="flex items-center gap-4 px-4 py-3 border-b border-[#1a1a1a]">
              <span className="text-[11px] tracking-[0.18em] text-neutral-200 w-56">{label}</span>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={settings[k]}
                onChange={(e) => setSettings((s) => ({ ...s, [k]: Number(e.target.value) }))}
                className="flex-1"
              />
              <span className="text-[11px] text-amber-400 w-12 text-right">{settings[k].toFixed(2)}x</span>
            </label>
          ))}
          <div className="px-4 py-3 flex">
            <button
              onClick={onReset}
              className="flex items-center gap-2 h-7 px-3 border border-red-500/60 text-red-400 text-[10px] tracking-[0.18em] hover:bg-red-500/10 cursor-pointer"
            >
              <RotateCcw size={11} /> RESET SIMULATION
            </button>
          </div>
        </div>
        <div className="text-[10px] text-neutral-600 mt-4 tracking-wider leading-5">
          SHORTCUTS: <span className="text-neutral-400">/</span> focus search • <span className="text-neutral-400">ESC</span> clear
          selection • <span className="text-neutral-400">#tag</span> in quick-add routes to a category (e.g. #design, #test, #deploy)
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────── log feed ───────────────────────────── */

function LogFeed({ logs, search, tagFilter }) {
  const ref = useRef(null);
  const stick = useRef(true);
  const q = search.trim().toLowerCase();
  const shown = useMemo(
    () =>
      logs.filter(
        (l) => (!tagFilter || tagFilter === 'ALL' || l.tag === tagFilter) && (!q || `${l.tag} ${l.msg}`.toLowerCase().includes(q)),
      ),
    [logs, q, tagFilter],
  );
  useEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [shown]);

  return (
    <div
      ref={ref}
      onScroll={(e) => {
        const el = e.currentTarget;
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
      }}
      className="flex-1 min-h-0 overflow-y-auto scroll-thin px-3 py-1.5 text-[11px] leading-[18px]"
    >
      {shown.map((l) => {
        const [head, ...rest] = l.msg.split(' • ');
        return (
          <div key={l.id} className="flex gap-2 anim-log-in hover:bg-white/[0.02] whitespace-nowrap">
            <span className="text-neutral-600 shrink-0">{fmtTime(l.ts)}</span>
            <span className={`shrink-0 w-[66px] ${TAG_STYLE[l.tag]}`}>[{l.tag}]</span>
            <span className="text-neutral-300 truncate">
              {head}
              {rest.map((r, i) => (
                <span key={i} className="text-neutral-500">
                  {' '}
                  • <span className="text-amber-200/80">{r}</span>
                </span>
              ))}
            </span>
          </div>
        );
      })}
      <div className="flex gap-2 text-neutral-600">
        <span>{'>'}</span>
        <span className="w-2 h-[14px] mt-[2px] bg-amber-500/80 anim-blink" />
      </div>
    </div>
  );
}

function LogPanel({ logs, search, big, eventRate }) {
  const [tagFilter, setTagFilter] = useState('ALL');
  return (
    <section className={`flex flex-col min-h-0 ${big ? 'flex-1' : 'h-[178px] shrink-0 border-t border-[#262626]'} bg-[#050505]/95`}>
      <PanelHeader icon={Terminal} title="Execution Log">
        <span className="flex items-center gap-1 text-[9px] text-emerald-400 tracking-[0.18em]">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 anim-blink" style={{ boxShadow: `0 0 5px ${EMERALD}` }} />
          STREAMING
        </span>
        <span className="text-[9px] text-neutral-500 tracking-[0.15em]">
          {logs.length} EVT • {eventRate.toFixed(1)}/s
        </span>
        <span className="w-px h-4 bg-[#262626]" />
        {['ALL', 'SYSTEM', 'AGENT', 'TASK', 'WARN', 'USER'].map((t) => (
          <button
            key={t}
            onClick={() => setTagFilter(t)}
            className={`text-[9px] tracking-[0.12em] px-1.5 h-5 border cursor-pointer ${
              tagFilter === t ? 'border-amber-500/70 text-amber-400 bg-amber-500/10' : 'border-transparent text-neutral-600 hover:text-neutral-300'
            }`}
          >
            {t}
          </button>
        ))}
      </PanelHeader>
      <LogFeed logs={logs} search={search} tagFilter={tagFilter} />
    </section>
  );
}

function QuickAdd({ onAdd }) {
  const [text, setText] = useState('');
  const cat = text.trim() ? CAT[inferCategory(text)] : null;
  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAdd(text.trim());
    setText('');
  };
  return (
    <form onSubmit={submit} className="h-10 shrink-0 flex items-center gap-2 px-3 border-t border-amber-500/40 bg-[#070604]">
      <span className="text-amber-500 text-[12px]" style={{ textShadow: `0 0 6px ${AMBER}` }}>
        ❯
      </span>
      <span className="text-[9px] tracking-[0.2em] text-amber-500/80 shrink-0">QUICK-ADD</span>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type a new task or goal and press ENTER — e.g. “Prototype onboarding flow #design”"
        className="flex-1 bg-transparent outline-none text-[12px] text-neutral-100 placeholder:text-neutral-600"
      />
      {cat && (
        <span className="text-[9px] tracking-[0.15em] px-1.5 border" style={{ color: cat.color, borderColor: `${cat.color}66` }}>
          → {cat.id}
        </span>
      )}
      <button
        type="submit"
        className="flex items-center gap-1.5 h-6 px-2.5 border border-amber-500/60 text-amber-400 text-[9px] tracking-[0.18em] hover:bg-amber-500/15 cursor-pointer"
      >
        INJECT <CornerDownLeft size={10} />
      </button>
    </form>
  );
}

/* ───────────────────────────── app (state + simulation engine) ───────────────────────────── */

const DEFAULT_SETTINGS = { flow: true, autoSim: true, stars: true, rotSpeed: 1, density: 1, speed: 1 };

export default function App() {
  const [tasks, setTasks] = useState(makeSeedTasks);
  const [logs, setLogs] = useState(makeSeedLogs);
  const [tab, setTab] = useState('OVERVIEW');
  const [view, setView] = useState('3D GRAPH');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [hoverTask, setHoverTask] = useState(null);
  const [hoverCat, setHoverCat] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [bursting, setBursting] = useState(false);
  const [throughput, setThroughput] = useState(0);
  const [heat, setHeat] = useState([]);
  const [eventRate, setEventRate] = useState(0);

  const tasksRef = useRef(tasks);
  const nextId = useRef(SEED_TASKS.length + 1);
  const listRef = useRef(null);
  const itemRefs = useRef(new Map());
  const searchRef = useRef(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const logCount = useRef(0);

  // Mutable engine shared with the canvas loop (no React re-render per frame).
  const engine = useMemo(() => {
    const e = {
      pulses: { current: [] },
      arrivals: { current: 0 },
      activity: { current: Object.fromEntries(CATS.map((c) => [c.id, 0])) },
      burstUntil: { current: 0 },
    };
    e.spawn = (task, opts = {}) => {
      if (e.pulses.current.length > 420) return;
      e.pulses.current.push({ task, t: 0, speed: opts.speed ?? rand(0.32, 0.5), size: opts.size ?? rand(0.8, 1.1), amber: !!opts.amber });
    };
    return e;
  }, []);

  const commit = useCallback((next) => {
    tasksRef.current = next;
    setTasks(next);
  }, []);

  const addLog = useCallback((tag, msg) => {
    logCount.current += 1;
    setLogs((l) => {
      const n = [...l, { id: `${Date.now()}-${Math.random()}`, ts: Date.now(), tag, msg }];
      return n.length > 400 ? n.slice(-400) : n;
    });
  }, []);
  const addLogs = useCallback((arr) => arr.forEach(([t, m]) => addLog(t, m)), [addLog]);

  // ── 1 Hz simulation tick ──
  useEffect(() => {
    let lastLogCount = 0;
    const id = setInterval(() => {
      const st = settingsRef.current;
      // telemetry snapshots
      const act = engine.activity.current;
      setHeat((h) => {
        const n = [...h, { ...act }];
        return n.length > 120 ? n.slice(-120) : n;
      });
      CATS.forEach((c) => (act[c.id] = 0));
      setThroughput(engine.arrivals.current);
      engine.arrivals.current = 0;
      setEventRate((r) => r * 0.8 + (logCount.current - lastLogCount) * 0.2);
      lastLogCount = logCount.current;

      if (!st.autoSim) return;
      let list = tasksRef.current;
      const logs = [];
      list = list.map((t) => (t.status === 'IN-PROG' ? { ...t, progress: t.progress + rand(0.25, 1.15) * st.speed } : t));

      const running = list.filter((t) => t.status === 'IN-PROG').length;
      if (running < 5 && Math.random() < 0.22) {
        const q = list.find((t) => t.status === 'QUEUE');
        if (q) {
          list = list.map((t) => (t === q ? { ...t, status: 'IN-PROG', progress: Math.max(t.progress, 1) } : t));
          logs.push(['AGENT', `${q.agent} picked up ${q.id} ${q.title} • ${q.cat}`]);
        }
      }
      if (Math.random() < 0.05) {
        const h = list.find((t) => t.status === 'HOLD');
        if (h) {
          list = list.map((t) => (t === h ? { ...t, status: 'IN-PROG' } : t));
          logs.push(['SYSTEM', `${h.id} unblocked • dependency resolved`]);
        }
      } else if (Math.random() < 0.012) {
        const r = list.filter((t) => t.status === 'IN-PROG');
        if (r.length > 2) {
          const h = pick(r);
          list = list.map((t) => (t === h ? { ...t, status: 'HOLD' } : t));
          logs.push(['WARN', `${h.id} placed on HOLD • awaiting upstream review`]);
        }
      }
      const f = finalize(list);
      logs.push(...f.logs);
      if (Math.random() < 0.45) logs.push(pick(AMBIENT)());
      commit(f.next);
      addLogs(logs);
    }, 1000);
    return () => clearInterval(id);
  }, [engine, commit, addLogs]);

  // ── keyboard ──
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSelected(null);
        if (document.activeElement === searchRef.current) {
          setSearch('');
          searchRef.current.blur();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const simulate = useCallback(() => {
    const now = performance.now();
    engine.burstUntil.current = now + 3200;
    setBursting(true);
    setTimeout(() => setBursting(false), 3200);

    const ts = tasksRef.current;
    for (let i = 0; i < 44; i++) {
      setTimeout(() => {
        const live = tasksRef.current.filter((t) => t.status !== 'HOLD');
        const t = pick(live.length ? live : tasksRef.current);
        if (t) engine.spawn(t.id, { speed: rand(0.6, 0.95), size: rand(1, 1.5), amber: Math.random() < 0.25 });
      }, i * 65);
    }

    let list = ts.map((t) => (t.status === 'IN-PROG' ? { ...t, progress: t.progress + rand(6, 18) } : t));
    const promoted = [];
    list = list.map((t) => {
      if ((t.status === 'QUEUE' || t.status === 'HOLD') && promoted.length < 2) {
        promoted.push(t);
        return { ...t, status: 'IN-PROG', progress: Math.max(t.progress, rand(4, 10)) };
      }
      return t;
    });
    const f = finalize(list);
    commit(f.next);
    const avg = f.next.reduce((a, t) => a + t.progress, 0) / f.next.length;
    const seq = [
      ['SYSTEM', `SIMULATION BURST initiated • 44 packets dispatched`],
      ...promoted.map((t) => ['AGENT', `${t.agent} fast-tracked ${t.id} ${t.title} • ${t.cat}`]),
      ['AGENT', `${pick(AGENTS)} synced data pipeline • ${rint(5, 12)} NODES`],
      ...f.logs,
      ['SYSTEM', `Milestone ${pad(rint(4, 24))} verified • ${rint(92, 99)}% confidence`],
      ['SYSTEM', `Global completion ${avg.toFixed(1)}% • burst nominal`],
    ];
    seq.forEach(([t, m], i) => setTimeout(() => addLog(t, m), i * 260));
  }, [engine, commit, addLog]);

  const addTask = useCallback(
    (raw) => {
      const cat = inferCategory(raw);
      const title = raw.replace(/#\w+/g, '').replace(/\s+/g, ' ').trim() || raw;
      const id = taskId(nextId.current++);
      const agent = pick(AGENTS);
      const task = { id, title, cat, code: pick(['8-K', '10-Q', 'RFC', 'SPEC', 'PR', 'OPS']), status: 'QUEUE', progress: 0, agent, born: Date.now() };
      commit([...tasksRef.current, task]);
      setSearch('');
      addLog('USER', `Task injected: "${title}"`);
      setTimeout(() => addLog('SYSTEM', `${id} wired to CORE ENGINE → ${cat} • route 3 hops`), 350);
      requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }));
      setTimeout(() => {
        commit(tasksRef.current.map((t) => (t.id === id ? { ...t, status: 'IN-PROG', progress: 2 } : t)));
        addLog('AGENT', `${agent} assigned to ${id} • ${cat}`);
        for (let i = 0; i < 8; i++) setTimeout(() => engine.spawn(id, { speed: rand(0.55, 0.8), size: 1.3 }), i * 140);
      }, 1100);
    },
    [commit, addLog, engine],
  );

  const boost = useCallback(
    (id) => {
      const t = tasksRef.current.find((x) => x.id === id);
      if (!t || t.status === 'DONE') return;
      const f = finalize(
        tasksRef.current.map((x) => (x.id === id ? { ...x, status: 'IN-PROG', progress: x.progress + rand(10, 20) } : x)),
      );
      commit(f.next);
      for (let i = 0; i < 10; i++) setTimeout(() => engine.spawn(id, { speed: rand(0.7, 1), size: 1.4, amber: i % 3 === 0 }), i * 90);
      addLogs([['USER', `Boost applied to ${id} • +compute`], ...f.logs]);
    },
    [commit, engine, addLogs],
  );

  const toggleHold = useCallback(
    (id) => {
      const t = tasksRef.current.find((x) => x.id === id);
      if (!t || t.status === 'DONE') return;
      const nextStatus = t.status === 'IN-PROG' ? 'HOLD' : 'IN-PROG';
      commit(tasksRef.current.map((x) => (x.id === id ? { ...x, status: nextStatus } : x)));
      addLog(nextStatus === 'HOLD' ? 'WARN' : 'USER', `${id} ${nextStatus === 'HOLD' ? 'placed on HOLD by operator' : 'resumed by operator'}`);
    },
    [commit, addLog],
  );

  const reset = useCallback(() => {
    nextId.current = SEED_TASKS.length + 1;
    engine.pulses.current.length = 0;
    commit(makeSeedTasks());
    setLogs(makeSeedLogs());
    setSettings(DEFAULT_SETTINGS);
    setSelected(null);
    addLog('SYSTEM', 'Simulation reset • state restored to T0');
  }, [engine, commit, addLog]);

  // ── derived ──
  const completion = useMemo(() => (tasks.length ? tasks.reduce((a, t) => a + t.progress, 0) / tasks.length : 0), [tasks]);
  const q = search.trim().toLowerCase();
  const visibleTasks = useMemo(
    () =>
      q
        ? tasks.filter((t) => `${t.id} ${t.title} ${t.cat} ${t.agent} ${t.code} ${t.status}`.toLowerCase().includes(q))
        : tasks,
    [tasks, q],
  );
  const visibleIds = useMemo(() => (q ? new Set(visibleTasks.map((t) => t.id)) : null), [q, visibleTasks]);

  const onTab = (t) => {
    setTab(t);
    setSelected(null);
  };
  const onView = (v) => {
    setView(v);
    if (tab !== 'OVERVIEW' && tab !== 'NEURAL MAP') setTab('OVERVIEW');
  };

  const graphTab = tab === 'OVERVIEW' || tab === 'NEURAL MAP';
  let center;
  if (graphTab && view === '3D GRAPH') {
    center = (
      <FlowGraph
        tasks={tasks}
        visibleIds={visibleIds}
        selected={selected}
        onSelect={setSelected}
        hoverTask={hoverTask}
        hoverCat={hoverCat}
        setHoverCat={setHoverCat}
        settings={settings}
        setSettings={setSettings}
        listRef={listRef}
        itemRefs={itemRefs}
        engine={engine}
        completion={completion}
        throughput={throughput}
        heat={heat}
        onBoost={boost}
        onToggleHold={toggleHold}
      />
    );
  } else if (graphTab) {
    center = <Heatmap heat={heat} tasks={visibleTasks} onSelect={(s) => { setSelected(s); setView('3D GRAPH'); }} />;
  } else if (tab === 'PIPELINE') {
    center = <Pipeline tasks={visibleTasks} selected={selected} onSelect={setSelected} onToggleHold={toggleHold} onBoost={boost} />;
  } else if (tab === 'LOGS') {
    center = <LogPanel logs={logs} search={search} big eventRate={eventRate} />;
  } else {
    center = <SettingsPanel settings={settings} setSettings={setSettings} onReset={reset} />;
  }

  return (
    <div className="h-screen w-screen min-w-[1024px] overflow-hidden bg-[#050505] text-neutral-300 font-mono flex flex-col select-none dot-grid">
      <TopBar
        tab={tab}
        setTab={onTab}
        view={view}
        setView={onView}
        search={search}
        setSearch={setSearch}
        searchRef={searchRef}
        onSimulate={simulate}
        bursting={bursting}
      />
      <div className="flex-1 min-h-0 flex">
        <Sidebar
          tasks={tasks}
          visibleTasks={visibleTasks}
          listRef={listRef}
          itemRefs={itemRefs}
          selected={selected}
          onSelect={setSelected}
          hoverTask={hoverTask}
          setHoverTask={setHoverTask}
        />
        <main className="flex-1 min-w-0 flex flex-col bg-[#050505]/60">{center}</main>
      </div>
      {tab === 'OVERVIEW' && <LogPanel logs={logs} search={search} eventRate={eventRate} />}
      <QuickAdd onAdd={addTask} />
    </div>
  );
}
