/**
 * AI COMMAND & PROGRESS DASHBOARD
 * Single-file React app: Tailwind for layout, lucide-react for icons,
 * HTML5 Canvas for the 60fps flow graph (bezier streams, pulses, starfield, particles)
 * and DOM overlays for the crisp, clickable hub / category nodes.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, BarChart3, ChevronRight, Code2, CornerDownLeft, FlaskConical,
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
  { id: 'RESEARCH', code: 'RSCH', color: '#06B6D4', icon: Microscope },
  { id: 'DESIGN', code: 'DSGN', color: '#8B5CF6', icon: Palette },
  { id: 'DEVELOPMENT', code: 'DEVL', color: '#F59E0B', icon: Code2 },
  { id: 'TESTING', code: 'TEST', color: '#EF4444', icon: FlaskConical },
  { id: 'DEPLOYMENT', code: 'DPLY', color: '#10B981', icon: Rocket },
  { id: 'ANALYTICS', code: 'ANLT', color: '#84CC16', icon: BarChart3 },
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
const makeTicker = (title) => {
  const words = title.toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  const t = words.length > 1 ? words.slice(0, 4).map((w) => w[0]).join('') + (words[0][1] || '') : (words[0] || 'NEW').replace(/[AEIOU]/g, '');
  return (t + 'XXXX').slice(0, 4);
};

const SEED_TASKS = [
  ['Market landscape scan', 'RESEARCH', '8-K', 'DONE', 100, 'MKTS'],
  ['Competitor filings parse', 'RESEARCH', '10-Q', 'DONE', 100, 'CMPF'],
  ['User interview synthesis', 'RESEARCH', 'RFC', 'IN-PROG', 72, 'UXIN'],
  ['Design token system', 'DESIGN', 'SPEC', 'DONE', 100, 'DTKN'],
  ['Command palette UX', 'DESIGN', 'FIG', 'IN-PROG', 46, 'CMDP'],
  ['Agent orchestration core', 'DEVELOPMENT', 'PR', 'IN-PROG', 63, 'ORCH'],
  ['Vector memory store', 'DEVELOPMENT', 'PR', 'IN-PROG', 38, 'VMEM'],
  ['Streaming ingest pipeline', 'DEVELOPMENT', 'ETL', 'QUEUE', 12, 'SING'],
  ['E2E regression suite', 'TESTING', 'QA', 'IN-PROG', 21, 'E2ER'],
  ['Load test 10k agents', 'TESTING', 'QA', 'QUEUE', 0, 'LD10'],
  ['Canary rollout us-east', 'DEPLOYMENT', 'OPS', 'QUEUE', 0, 'CNRY'],
  ['Edge cache warmup', 'DEPLOYMENT', 'OPS', 'HOLD', 5, 'EDGE'],
  ['KPI telemetry model', 'ANALYTICS', '10-K', 'IN-PROG', 55, 'KPIT'],
  ['Cohort retention report', 'ANALYTICS', '8-K', 'DONE', 100, 'COHR'],
  ['Anomaly detection tuning', 'ANALYTICS', 'ML', 'QUEUE', 0, 'ANOM'],
];

const makeSeedTasks = () =>
  SEED_TASKS.map(([title, cat, code, status, progress, ticker], i) => ({
    id: taskId(i + 1),
    ticker,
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
  const tz = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value || 'LCL';
    } catch {
      return 'LCL';
    }
  }, []);
  return (
    <span className="text-[14px] font-bold tracking-wider text-amber-400" style={{ textShadow: `0 0 10px ${AMBER}88` }}>
      {fmtTime(now)} <span className="text-amber-500/80">{tz}</span>
    </span>
  );
}

/* ───────────────────────────── top bar (two-row terminal chrome) ───────────────────────────── */

function TopBar({ tab, setTab, onBack, canBack, view, setView, search, setSearch, searchRef, onSimulate, onReplay, bursting, taskCount }) {
  return (
    <header className="shrink-0 relative z-20 bg-[#050505]">
      {/* row 1: back + tabs + live + clock */}
      <div className="h-8 flex items-stretch border-b border-[#262626]">
        <button
          onClick={onBack}
          disabled={!canBack}
          className="flex items-center gap-1 px-3 border-r border-[#262626] text-[10px] font-bold tracking-[0.15em] text-neutral-200 hover:text-amber-400 disabled:text-neutral-600 cursor-pointer"
        >
          ◂ BACK
        </button>
        <nav className="flex items-stretch">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`relative px-3 text-[10px] font-bold tracking-[0.15em] cursor-pointer border-r border-[#1a1a1a] ${
                tab === t ? 'text-amber-400 bg-amber-500/[0.06]' : 'text-neutral-300 hover:text-white'
              }`}
            >
              {t}
              {tab === t && <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-amber-400" style={{ boxShadow: `0 0 8px ${AMBER}` }} />}
            </button>
          ))}
        </nav>
        <div className="flex items-center px-3">
          <span className="flex items-center gap-1.5 px-2 py-[2px] border border-yellow-400/70 bg-yellow-400/10 text-yellow-300 text-[9px] font-bold tracking-[0.2em]">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-300 anim-blink" style={{ boxShadow: '0 0 6px #fde047' }} />
            LIVE • ACTIVE
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2 px-3">
          <Hexagon size={12} className="text-amber-500" />
          <span className="text-[9px] tracking-[0.25em] text-neutral-500">MISSION//CTRL</span>
          <span className="w-px h-4 bg-[#262626] mx-1" />
          <Clock />
        </div>
      </div>

      {/* row 2: <GO> + view toggles + count + search + actions */}
      <div className="h-9 flex items-stretch border-b border-[#262626]">
        <span className="flex items-center px-3 text-[10px] font-bold text-amber-500 border-r border-[#262626]">&lt;GO&gt;</span>
        {[
          ['HEAT', 'MAP', 'HEATMAP', Grid3x3],
          ['3D', 'GRAPH', '3D GRAPH', Orbit],
        ].map(([a, b, v]) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`flex flex-col justify-center px-3 text-left text-[9px] leading-[11px] font-bold tracking-[0.12em] border-r border-[#262626] cursor-pointer ${
              view === v ? 'text-amber-400 bg-amber-500/10' : 'text-neutral-300 hover:text-white'
            }`}
          >
            <span>{a}</span>
            <span>{b}</span>
          </button>
        ))}
        <span className="flex items-center px-3 text-[11px] font-bold text-amber-400 tracking-[0.1em] border-r border-[#262626] whitespace-nowrap">
          {taskCount} TASKS<span className="anim-blink">_</span>
        </span>
        <label className="flex-1 flex items-center px-2 min-w-0">
          <div className="relative flex items-center w-full max-w-[460px] group">
            <Search size={12} className="absolute left-2.5 text-neutral-500 group-focus-within:text-amber-400" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task, agent, or milestone..."
              className="w-full h-6 bg-[#090909] border border-neutral-500/60 focus:border-amber-400 outline-none pl-7 pr-10 text-[11px] text-neutral-100 placeholder:text-neutral-500"
            />
            {search ? (
              <button onClick={() => setSearch('')} className="absolute right-2 text-neutral-500 hover:text-amber-400 cursor-pointer">
                <X size={12} />
              </button>
            ) : (
              <kbd className="absolute right-2 text-[9px] text-neutral-600 border border-[#333] px-1">/</kbd>
            )}
          </div>
        </label>
        <button
          onClick={onReplay}
          className="flex items-center gap-1.5 px-3 my-1 mr-2 border border-neutral-300/70 text-neutral-100 text-[10px] font-bold tracking-[0.15em] hover:border-amber-400 hover:text-amber-400 cursor-pointer"
        >
          <RotateCcw size={11} /> REPLAY
        </button>
        <button
          onClick={onSimulate}
          className={`flex items-center gap-1.5 px-3 my-1 mr-3 border text-[10px] font-bold tracking-[0.15em] cursor-pointer transition-all ${
            bursting ? 'border-amber-300 bg-amber-400 text-black' : 'border-amber-500/80 text-amber-400 hover:bg-amber-500/15'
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
    <aside className="w-[300px] shrink-0 flex flex-col relative z-10">
      <div className="h-7 shrink-0 flex items-center gap-2 px-3">
        <span className="text-[10px] font-bold tracking-[0.1em] text-amber-400 whitespace-nowrap">ACTIVE QUEUE / TASKS</span>
        <span className="ml-auto flex gap-1.5 text-[8px] font-bold whitespace-nowrap">
          <span style={{ color: EMERALD }}>{pad(counts.DONE)} DONE</span>
          <span style={{ color: AMBER }}>{pad(counts['IN-PROG'])} RUN</span>
          <span className="text-neutral-500">{pad(counts.QUEUE)} QUE</span>
          <span style={{ color: '#EF4444' }}>{pad(counts.HOLD)} HLD</span>
        </span>
      </div>
      <ul ref={listRef} className="flex-1 min-h-0 overflow-y-auto scroll-thin">
        {visibleTasks.map((t, i) => {
          const cat = CAT[t.cat];
          const s = STATUS[t.status];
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
              title={`${t.id} • ${t.title} • ${t.status} ${Math.floor(t.progress)}%`}
              className={`relative h-[30px] flex items-center gap-2 pl-3 pr-4 cursor-pointer ${fresh ? 'anim-slide-in' : ''} ${
                isSel ? 'bg-amber-500/[0.12]' : isHover ? 'bg-white/[0.04]' : ''
              }`}
            >
              <span className="text-[10px] text-neutral-600 w-4 text-right shrink-0">{i + 1}</span>
              <span
                className="text-[12px] font-bold tracking-wide w-[46px] shrink-0"
                style={{ color: isSel ? '#fff' : '#FBBF24', textShadow: `0 0 6px ${AMBER}55` }}
              >
                {t.ticker}
              </span>
              <span className="text-[11px] font-bold w-[34px] shrink-0" style={{ color: s.color, textShadow: t.status === 'QUEUE' ? 'none' : `0 0 7px ${s.color}` }}>
                {t.code}
              </span>
              <span className={`text-[10px] truncate flex-1 ${isSel || isHover ? 'text-neutral-200' : 'text-neutral-500'}`}>{t.title}</span>
              <span className="text-[8px] font-bold tracking-wider shrink-0 w-[42px] text-right" style={{ color: s.color }}>
                {t.status === 'IN-PROG' ? `${Math.floor(t.progress)}%` : t.status}
              </span>
              {/* progress hairline */}
              <span className="absolute left-3 right-4 bottom-0 h-px bg-[#151515]">
                <span className="block h-full transition-[width] duration-700" style={{ width: `${t.progress}%`, background: `${cat.color}88` }} />
              </span>
            </li>
          );
        })}
        {visibleTasks.length === 0 && <li className="p-4 text-[10px] text-neutral-600 tracking-widest">NO MATCHES // REFINE QUERY</li>}
      </ul>
    </aside>
  );
}

/* ───────────────────────────── flow graph (centerpiece) ───────────────────────────── */

const HUB_X = 0.27; // hub position as a fraction of graph width
const CAT_POS = [
  [-0.14, -0.8, 0.25],
  [0.4, -0.44, -0.3],
  [-0.34, -0.1, 0.38],
  [0.44, 0.12, 0.08],
  [-0.08, 0.5, -0.36],
  [0.3, 0.82, 0.22],
];
const gauss = () => Math.random() + Math.random() + Math.random() - 1.5;

function FlowGraph({
  tasks, visibleIds, selected, onSelect, hoverTask, hoverCat, setHoverCat, settings, setSettings,
  listRef, itemRefs, engine, completion, throughput, heat, onBoost, onToggleHold,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const badgeRefs = useRef([]);
  const S = useRef({});

  const focusTask = hoverTask || (selected?.type === 'task' ? selected.id : null);
  const focusCat = hoverCat || (selected?.type === 'cat' ? selected.id : null);
  S.current = { tasks, visibleIds, focusTask, focusCat, settings, hoverCat, onSelect, selected };

  const catStats = useMemo(
    () =>
      CATS.map((c) => {
        const ts = tasks.filter((t) => t.cat === c.id);
        return { total: ts.length, done: ts.filter((t) => t.status === 'DONE').length };
      }),
    [tasks],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas.getContext('2d');
    const sprites = Object.fromEntries(CATS.map((c) => [c.id, makeSprite(c.rgb)]));
    const ambSprite = makeSprite('255,214,102');
    let W = 0, H = 0, dpr = 1, raf = 0;
    let last = performance.now();
    let geo = null, geoAt = 0, geoDirty = true;
    let hubGlow = 0;
    const catPing = CATS.map(() => 0);
    const view = { yaw: 0.35, pitch: -0.12, zoom: 1, drag: null };
    let proj = [];

    const stars = Array.from({ length: 260 }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random() < 0.85 ? 1 : 1.6, p: Math.random() * TAU, v: rand(0.002, 0.007),
    }));
    // dense multi-hue dot clusters (one nebula per category) + tangled intra-cluster links
    const clusters = CATS.map((c, ci) => {
      const alt = CATS[(ci + 1) % CATS.length].rgb, alt2 = CATS[(ci + 3) % CATS.length].rgb;
      const parts = Array.from({ length: 120 }, () => {
        const r = Math.random();
        return {
          o: [gauss() * 0.3, gauss() * 0.17, gauss() * 0.3],
          rgb: r < 0.62 ? c.rgb : r < 0.84 ? alt : alt2,
          s: Math.random() < 0.75 ? 1.6 : 2.8,
          p: Math.random() * TAU,
        };
      });
      const links = [];
      for (let i = 0; i < parts.length; i++) {
        links.push([i, rint(0, parts.length - 1)]);
        if (Math.random() < 0.5) links.push([i, rint(0, parts.length - 1)]);
      }
      const fibers = Array.from({ length: 14 }, () => ({ pi: rint(0, parts.length - 1), j1: rand(-1, 1), j2: rand(-1, 1) }));
      return { parts, links, fibers };
    });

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

    // ── drag to turn / scroll to zoom / click a node ──
    const onDown = (e) => {
      if (e.button !== 0) return;
      view.drag = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch, moved: false };
      wrap.setPointerCapture(e.pointerId);
      wrap.style.cursor = 'grabbing';
    };
    const onMove = (e) => {
      const d = view.drag;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
      view.yaw = d.yaw + dx * 0.006;
      view.pitch = Math.max(-1.1, Math.min(1.1, d.pitch + dy * 0.005));
    };
    const onUp = (e) => {
      const d = view.drag;
      view.drag = null;
      wrap.style.cursor = 'grab';
      if (!d || d.moved) return;
      const r = wrap.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = Infinity;
      proj.forEach((p, i) => {
        const dd = Math.hypot(p.x - x, p.y - y);
        if (dd < 70 * p.s && dd < bd) { bd = dd; best = i; }
      });
      const hubX = W * HUB_X, hubY = H * 0.5;
      const sel = S.current.selected;
      if (best !== null) S.current.onSelect(sel?.type === 'cat' && sel.id === CATS[best].id ? null : { type: 'cat', id: CATS[best].id });
      else if (Math.hypot(x - hubX, y - hubY) < 36) S.current.onSelect({ type: 'hub' });
      else S.current.onSelect(null);
    };
    const onWheel = (e) => {
      e.preventDefault();
      view.zoom = Math.max(0.55, Math.min(2.4, view.zoom * Math.exp(-e.deltaY * 0.0012)));
    };
    wrap.addEventListener('pointerdown', onDown);
    wrap.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerup', onUp);
    wrap.addEventListener('wheel', onWheel, { passive: false });

    const computeGeo = () => {
      const wr = wrap.getBoundingClientRect();
      const lr = list?.getBoundingClientRect();
      const anchors = {};
      if (lr) {
        const top = lr.top - wr.top + 3, bot = lr.bottom - wr.top - 3;
        for (const [id, el] of itemRefs.current) {
          const r = el.getBoundingClientRect();
          const y = r.top + r.height / 2 - wr.top;
          anchors[id] = { y: Math.max(top, Math.min(bot, y)), vis: y >= top && y <= bot };
        }
      }
      return { anchors };
    };

    const stroke = (p, rgb, alpha, width, dash, t) => {
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
      if (width > 1.2) {
        ctx.strokeStyle = `rgba(${rgb},${alpha * 0.14})`;
        ctx.lineWidth = width * 4;
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(${rgb},${alpha})`;
      ctx.lineWidth = width;
      ctx.stroke();
      if (dash) {
        ctx.setLineDash([2, 18]);
        ctx.lineDashOffset = -t * 50;
        ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.7})`;
        ctx.lineWidth = width + 0.8;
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
      const { anchors } = geo;

      // ── 3D camera ──
      if (!view.drag && !hC) view.yaw += 0.07 * st.rotSpeed * (bursting ? 4 : 1) * dt;
      const hubX = W * HUB_X, hubY = H * 0.5;
      const span = W - hubX;
      const U = Math.min(span * 0.4, H * 0.44) * view.zoom;
      const cx = hubX + span * 0.58, cy = H * 0.5;
      const cyw = Math.cos(view.yaw), syw = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
      const P = (x, y, z) => {
        const x1 = x * cyw + z * syw;
        const z1 = -x * syw + z * cyw;
        const y1 = y * cp - z1 * sp;
        const z2 = y * sp + z1 * cp;
        const s = 3 / (3 + z2);
        return [cx + x1 * U * s, cy + y1 * U * s, s, z2];
      };
      proj = CAT_POS.map(([x, y, z]) => {
        const [px, py, s, z2] = P(x, y, z);
        return { x: px, y: py, s, depth: Math.max(0, Math.min(1, (1 - z2) / 2)) };
      });
      // project every cluster particle once
      const pp = clusters.map((cl, ci) => {
        const [bx, by, bz] = CAT_POS[ci];
        return cl.parts.map((p) => P(bx + p.o[0], by + p.o[1], bz + p.o[2]));
      });
      // badge writes (after all layout reads)
      proj.forEach((p, i) => {
        const el = badgeRefs.current[i];
        if (!el) return;
        const s = Math.max(0.75, Math.min(1.25, p.s));
        el.style.transform = `translate(${(p.x - 36 * s).toFixed(1)}px,${(p.y - 30 * s).toFixed(1)}px) scale(${s.toFixed(3)})`;
        el.style.zIndex = String(10 + Math.round(p.s * 50));
        el.style.opacity = String(0.55 + 0.45 * p.depth);
      });

      // ── spawn pulses ──
      const pulses = engine.pulses.current;
      if (flow) {
        const k = st.density * (bursting ? 5 : 1);
        for (const task of ts) {
          if (!anchors[task.id]) continue;
          if (Math.random() < STATUS[task.status].rate * k * dt) engine.spawn(task.id);
        }
      }
      const byId = {};
      ts.forEach((x) => (byId[x.id] = x));
      const catCount = CATS.map((c) => ts.filter((x) => x.cat === c.id).length);
      const nFib = catCount.map((n) => Math.min(14, 4 + n * 3));

      // ── curves ──
      const taskCurve = {};
      for (const task of ts) {
        const an = anchors[task.id];
        if (!an) continue;
        taskCurve[task.id] = [0, an.y, hubX * 0.42, an.y, hubX * 0.62, hubY + (an.y - hubY) * 0.04, hubX, hubY];
      }
      const fiberCurves = clusters.map((cl, ci) =>
        cl.fibers.slice(0, nFib[ci]).map((f) => {
          const [ex, ey] = pp[ci][f.pi];
          const d = Math.max(40, ex - hubX);
          return [hubX, hubY, hubX + d * 0.38, hubY + f.j1 * 26, ex - d * 0.4, ey + f.j2 * 30, ex, ey];
        }),
      );

      // ── draw ──
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (st.stars) {
        for (const s of stars) {
          s.x -= s.v * dt * (bursting ? 6 : 1);
          if (s.x < 0) s.x += 1;
          ctx.fillStyle = `rgba(255,255,255,${0.22 + 0.3 * Math.sin(t * 1.4 + s.p) ** 2})`;
          ctx.fillRect(s.x * W, s.y * H, s.r, s.r);
        }
      }

      ctx.globalCompositeOperation = 'lighter';
      const focusTaskObj = fT ? byId[fT] : null;
      const focusC = focusTaskObj ? focusTaskObj.cat : fC;

      // tangled links inside each cluster
      ctx.lineWidth = 0.6;
      clusters.forEach((cl, ci) => {
        const dim = focusC && focusC !== CATS[ci].id ? 0.25 : 1;
        const a = (0.14 + 0.16 * proj[ci].depth + catPing[ci] * 0.35) * dim;
        ctx.strokeStyle = `rgba(${CATS[ci].rgb},${a})`;
        ctx.beginPath();
        for (const [i, j] of cl.links) {
          ctx.moveTo(pp[ci][i][0], pp[ci][i][1]);
          ctx.lineTo(pp[ci][j][0], pp[ci][j][1]);
        }
        ctx.stroke();
      });

      // task → hub fan
      for (const task of ts) {
        const p = taskCurve[task.id];
        if (!p || (vis && !vis.has(task.id))) continue;
        let alpha = STATUS[task.status].base;
        let width = 1;
        if (fT) {
          if (task.id === fT) { alpha = 1; width = 2.2; } else alpha *= 0.12;
        } else if (fC) {
          if (task.cat === fC) { alpha = Math.max(alpha, 0.9); width = 1.6; } else alpha *= 0.12;
        }
        if (!anchors[task.id].vis) alpha *= 0.25;
        stroke(p, CAT[task.cat].rgb, alpha, width, flow && task.status === 'IN-PROG' && alpha > 0.5, t);
      }

      // hub → category fiber bundles
      fiberCurves.forEach((fs, ci) => {
        const c = CATS[ci];
        const alpha = (focusC ? (focusC === c.id ? 0.95 : 0.06) : 0.42) * (0.5 + 0.5 * proj[ci].depth);
        fs.forEach((p, k) => stroke(p, c.rgb, alpha, focusC === c.id ? 1.2 : 0.9, flow && k === 0 && alpha > 0.3, t));
      });

      // particles
      clusters.forEach((cl, ci) => {
        const dim = focusC && focusC !== CATS[ci].id ? 0.3 : 1;
        cl.parts.forEach((p, k) => {
          const [x, y, s, z2] = pp[ci][k];
          const d = Math.max(0, Math.min(1, (1 - z2) / 2));
          const a = (0.5 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2 + p.p)) + catPing[ci] * 0.5) * (0.35 + 0.65 * d) * dim;
          ctx.fillStyle = `rgba(${p.rgb},${Math.min(1, a)})`;
          const r = p.s * s;
          ctx.fillRect(x - r / 2, y - r / 2, r, r);
        });
        catPing[ci] = Math.max(0, catPing[ci] - dt * 1.4);
      });

      // pulses
      if (!flow) pulses.length = 0;
      for (let k = pulses.length - 1; k >= 0; k--) {
        const pu = pulses[k];
        const task = byId[pu.task];
        const c1 = taskCurve[pu.task];
        if (!task || !c1) { pulses.splice(k, 1); continue; }
        const ci = CAT[task.cat].index;
        const fs = fiberCurves[ci];
        const c2 = fs[(pu.fiber || 0) % fs.length];
        const prevT = pu.t;
        pu.t += pu.speed * dt * (pu.t < 1 ? 1 : 1.2);
        if (prevT < 1 && pu.t >= 1) hubGlow = Math.min(1.8, hubGlow + 0.12 * pu.size);
        if (pu.t >= 2) {
          catPing[ci] = 1;
          engine.arrivals.current += 1;
          engine.activity.current[task.cat] += 1;
          pulses.splice(k, 1);
          continue;
        }
        if (vis && !vis.has(pu.task)) continue;
        const dim = (fT && pu.task !== fT) || (fC && task.cat !== fC) ? 0.15 : 1;
        const sprite = pu.amber ? ambSprite : sprites[task.cat];
        for (let j = 7; j >= 0; j--) {
          const tt = pu.t - j * 0.016;
          if (tt < 0) continue;
          const [x, y] = tt < 1 ? bez(c1, tt) : bez(c2, tt - 1);
          const r = (j === 0 ? 8 : 5.5 - j * 0.55) * pu.size;
          ctx.globalAlpha = dim * (j === 0 ? 1 : 0.55 * (1 - j / 8));
          ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
        }
        ctx.globalAlpha = 1;
      }

      // the core: a glowing orb where every stream converges
      const breathe = 0.5 + 0.5 * Math.sin(t * 2.4);
      const R = 34 + hubGlow * 26 + breathe * 5;
      const g = ctx.createRadialGradient(hubX, hubY, 0, hubX, hubY, R);
      g.addColorStop(0, 'rgba(255,255,240,1)');
      g.addColorStop(0.12, 'rgba(255,220,120,0.95)');
      g.addColorStop(0.35, `rgba(245,158,11,${0.45 + hubGlow * 0.2})`);
      g.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hubX, hubY, R, 0, TAU);
      ctx.fill();
      if (bursting || hubGlow > 0.4) {
        const k = (t * 0.9) % 1;
        ctx.strokeStyle = `rgba(245,158,11,${(1 - k) * 0.4 * Math.min(1, hubGlow)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(hubX, hubY, 30 + k * 140, 0, TAU);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      hubGlow = Math.max(bursting ? 1 : 0, hubGlow - dt * 0.9);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      list?.removeEventListener('scroll', onScroll);
      wrap.removeEventListener('pointerdown', onDown);
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerup', onUp);
      wrap.removeEventListener('wheel', onWheel);
    };
  }, [engine, itemRefs, listRef]);

  const inFlight = engine.pulses.current.length;
  const selTask = selected?.type === 'task' ? tasks.find((t) => t.id === selected.id) : null;
  const stop = (e) => e.stopPropagation();

  return (
    <section ref={wrapRef} className="relative flex-1 min-h-0 overflow-hidden" style={{ cursor: 'grab', touchAction: 'none' }}>
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      {/* hint + controls */}
      <div className="absolute right-3 top-2 flex flex-col items-end gap-1.5 z-[150]" onPointerDown={stop}>
        <span className="text-[10px] font-bold tracking-[0.12em] text-neutral-200">
          DRAG TO TURN · SCROLL TO ZOOM · CLICK A NODE TO INSPECT
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSettings((s) => ({ ...s, flow: !s.flow }))}
            className={`flex items-center gap-1.5 px-2 h-6 border text-[9px] font-bold tracking-[0.15em] cursor-pointer bg-[#050505]/80 ${
              settings.flow ? 'border-emerald-500/60 text-emerald-400' : 'border-[#444] text-neutral-500'
            }`}
          >
            {settings.flow ? <Pause size={10} /> : <Play size={10} />}
            TOGGLE FLOW ANIMATION
          </button>
          <span className="flex items-center gap-2 h-6 px-2 border border-[#333] bg-[#050505]/80">
            <span className="text-[9px] font-bold tracking-[0.15em] text-neutral-400">COMPLETE</span>
            <span className="text-[12px] font-bold text-emerald-400" style={{ textShadow: `0 0 8px ${EMERALD}` }}>
              {completion.toFixed(1)}%
            </span>
          </span>
        </div>
      </div>

      {/* hub label (the orb itself is drawn on the canvas) */}
      <button
        onPointerDown={stop}
        onClick={() => onSelect(selected?.type === 'hub' ? null : { type: 'hub' })}
        className="absolute -translate-x-1/2 flex flex-col items-center cursor-pointer z-[120]"
        style={{ left: `${HUB_X * 100}%`, top: 'calc(50% + 34px)' }}
      >
        <span className="px-2 py-[2px] border border-amber-400 bg-[#050505]/90 text-[11px] font-bold tracking-[0.12em] text-amber-400" style={{ boxShadow: `0 0 10px ${AMBER}55` }}>
          MASTERMIND
        </span>
        <span className="mt-1 text-[9px] font-bold tracking-[0.12em] text-neutral-400">
          {completion.toFixed(1)}% · {throughput}/s · {inFlight} PKT
        </span>
      </button>

      {/* category badges ride on top of their 3D clusters (positioned by the canvas loop) */}
      {CATS.map((c, i) => {
        const st = catStats[i];
        const sel = selected?.type === 'cat' && selected.id === c.id;
        return (
          <button
            key={c.id}
            ref={(el) => (badgeRefs.current[i] = el)}
            onPointerDown={stop}
            onMouseEnter={() => setHoverCat(c.id)}
            onMouseLeave={() => setHoverCat(null)}
            onClick={() => onSelect(sel ? null : { type: 'cat', id: c.id })}
            className="absolute left-0 top-0 origin-top-left flex items-stretch border-2 bg-[#050505]/85 cursor-pointer will-change-transform whitespace-nowrap"
            style={{ borderColor: c.color, boxShadow: `0 0 ${sel ? 20 : 10}px ${c.color}${sel ? 'cc' : '55'}` }}
          >
            <span className="px-1 text-[10px] font-bold leading-[18px] text-black" style={{ background: c.color }}>
              {c.code}
            </span>
            <span className="px-1.5 text-[11px] font-bold leading-[18px] tracking-[0.06em]" style={{ color: c.color, textShadow: `0 0 6px ${c.color}88` }}>
              {c.id}
            </span>
            <span className="pr-1.5 text-[9px] leading-[18px] text-neutral-400">
              {st.done}/{st.total}
            </span>
          </button>
        );
      })}

      {/* legend */}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-2 flex items-center gap-3 text-[8px] font-bold tracking-[0.2em] text-neutral-500 pointer-events-none">
        {Object.entries(STATUS).map(([k, v]) => (
          <span key={k} className="flex items-center gap-1">
            <span className="w-1.5 h-1.5" style={{ background: v.color, boxShadow: `0 0 4px ${v.color}` }} />
            {k}
          </span>
        ))}
        {!settings.flow && <span className="text-red-400">FLOW PAUSED</span>}
      </div>

      {selected && (
        <div onPointerDown={stop}>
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
        </div>
      )}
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

const TAG_BG = { SYSTEM: '#F59E0B', AGENT: '#06B6D4', TASK: '#10B981', WARN: '#EF4444', USER: '#8B5CF6' };

/** Highlight TASK ids and category names inside a log message. */
function LogText({ text, tickers }) {
  const parts = text.split(/(TASK-\d+|RESEARCH|DESIGN|DEVELOPMENT|TESTING|DEPLOYMENT|ANALYTICS)/g);
  return parts.map((p, i) => {
    if (/^TASK-\d+$/.test(p)) {
      return (
        <span key={i}>
          <span className="px-1 font-bold text-black bg-amber-400">{tickers[p] || p}</span>{' '}
          <span className="font-bold text-neutral-100">{p}</span>
        </span>
      );
    }
    if (CAT[p]) return <span key={i} className="font-bold" style={{ color: CAT[p].color }}>{p}</span>;
    return <span key={i}>{p}</span>;
  });
}

function LogFeed({ logs, search, tagFilter, tickers }) {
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
      className="flex-1 min-h-0 overflow-y-auto scroll-thin px-3 py-1 text-[11px] leading-[19px]"
    >
      {shown.map((l) => {
        const [head, ...rest] = l.msg.split(' • ');
        return (
          <div key={l.id} className="flex gap-2 anim-log-in hover:bg-white/[0.03] whitespace-nowrap">
            <span className="text-neutral-400 shrink-0 font-bold">{fmtTime(l.ts).slice(0, 5)}</span>
            <span className="shrink-0 w-[54px] text-center text-[9px] font-bold text-black my-[3px] leading-[13px]" style={{ background: TAG_BG[l.tag] }}>
              {l.tag}
            </span>
            <span className="text-neutral-200 truncate">
              <LogText text={head} tickers={tickers} />
              {rest.map((r, i) => (
                <span key={i} className="text-neutral-500">
                  {' '}
                  • <span className="text-neutral-200 font-bold">{r.toUpperCase()}</span>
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

function LogPanel({ logs, search, big, eventRate, tickers }) {
  const [tagFilter, setTagFilter] = useState('ALL');
  return (
    <section className={`flex flex-col min-h-0 ${big ? 'flex-1' : 'h-[178px] shrink-0'} bg-[#050505]/95`}>
      <div className="h-6 shrink-0 flex items-center gap-2 px-3 bg-amber-400 text-black" style={{ boxShadow: `0 0 18px ${AMBER}55` }}>
        <Terminal size={11} />
        <span className="text-[10px] font-bold tracking-[0.15em]">EXECUTION LOG</span>
        <span className="w-px h-3 bg-black/30 mx-1" />
        {['ALL', 'SYSTEM', 'AGENT', 'TASK', 'WARN', 'USER'].map((t) => (
          <button
            key={t}
            onClick={() => setTagFilter(t)}
            className={`text-[9px] font-bold tracking-[0.1em] px-1.5 h-4 leading-4 cursor-pointer ${
              tagFilter === t ? 'bg-black text-amber-400' : 'text-black/70 hover:text-black'
            }`}
          >
            {t}
          </button>
        ))}
        <span className="ml-auto text-[10px] font-bold tracking-[0.12em]">
          REPLAY OF THE LAST {Math.min(logs.length, 18)} READS · {eventRate.toFixed(1)} EVT/S
        </span>
      </div>
      <LogFeed logs={logs} search={search} tagFilter={tagFilter} tickers={tickers} />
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
  const tabHistory = useRef([]);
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
      e.pulses.current.push({ task, fiber: rint(0, 13), t: 0, speed: opts.speed ?? rand(0.32, 0.5), size: opts.size ?? rand(0.8, 1.1), amber: !!opts.amber });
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
      const task = { id, ticker: makeTicker(title), title, cat, code: pick(['8-K', '10-Q', 'RFC', 'SPEC', 'PR', 'OPS']), status: 'QUEUE', progress: 0, agent, born: Date.now() };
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

  const replay = useCallback(() => {
    const recent = logs.slice(-18);
    addLog('SYSTEM', `Replay of the last ${recent.length} reads • ${tasksRef.current.length} STREAMS`);
    engine.burstUntil.current = performance.now() + 1500;
    recent.forEach((l, i) => {
      const ids = l.msg.match(/TASK-\d+/g);
      setTimeout(() => {
        const targets = ids || [pick(tasksRef.current)?.id];
        targets.forEach((id) => id && engine.spawn(id, { speed: rand(0.7, 0.95), size: 1.2, amber: true }));
      }, i * 120);
    });
  }, [logs, addLog, engine]);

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
    if (t === tab) return;
    tabHistory.current.push(tab);
    setTab(t);
    setSelected(null);
  };
  const onBack = () => {
    const prev = tabHistory.current.pop();
    if (prev) {
      setTab(prev);
      setSelected(null);
    }
  };
  const tickers = useMemo(() => Object.fromEntries(tasks.map((t) => [t.id, t.ticker])), [tasks]);
  const onView = (v) => {
    setView(v);
    if (tab !== 'OVERVIEW' && tab !== 'NEURAL MAP') onTab('OVERVIEW');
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
    center = <LogPanel logs={logs} search={search} big eventRate={eventRate} tickers={tickers} />;
  } else {
    center = <SettingsPanel settings={settings} setSettings={setSettings} onReset={reset} />;
  }

  return (
    <div className="h-screen w-screen min-w-[1024px] overflow-hidden bg-[#050505] text-neutral-300 font-mono flex flex-col select-none dot-grid">
      <TopBar
        tab={tab}
        setTab={onTab}
        onBack={onBack}
        canBack={tabHistory.current.length > 0}
        onReplay={replay}
        taskCount={tasks.length}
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
        <main className={`flex-1 min-w-0 flex flex-col ${graphTab && view === '3D GRAPH' ? '' : 'border-l border-[#262626] bg-[#050505]/80'}`}>{center}</main>
      </div>
      {tab === 'OVERVIEW' && <LogPanel logs={logs} search={search} eventRate={eventRate} tickers={tickers} />}
      <QuickAdd onAdd={addTask} />
    </div>
  );
}
