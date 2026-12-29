import React, { useState, useEffect, useMemo, useRef, useId } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://ivflfxkjtrbfentjlkrb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_2NmqWTTFtqpN3H1Ds2DnsQ_BUWAf3NY';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const API = 'https://subzero-backend-2syw.onrender.com/api';
const ROOT = 'https://subzero-backend-2syw.onrender.com';
const SITE = 'https://krovavich.github.io/subzero/';

const CACHE_KEY = 'subzero_cache_v3';
const PREFS_KEY = 'subzero_prefs_v3';
const VIEWS_KEY = 'subzero_views_v1';
const ORDER_KEY = 'subzero_order_v1';

const fmt = new Intl.NumberFormat('ru-RU');
const PALETTE = ['#3b82f6', '#8b5cf6', '#ec4899', '#22d3ee', '#f59e0b', '#84cc16', '#ef4444', '#22c55e'];

/* Дата может лежать в колонке с любым из этих имён — читаем и пишем все */
const DATE_KEYS = ['next_billing_date', 'next_payment_date', 'billing_date', 'next_payment', 'next_date', 'date'];
const subDate = (s) => { for (const k of DATE_KEYS) { const v = s?.[k]; if (v) return String(v).slice(0, 10); } return ''; };
const datePayload = (d) => DATE_KEYS.reduce((o, k) => (o[k] = d, o), {});

const CATEGORIES = {
  streaming: { label: 'Стриминг', emoji: '🎬', color: '#ec4899' },
  software:  { label: 'Софт',     emoji: '💻', color: '#3b82f6' },
  music:     { label: 'Музыка',   emoji: '🎵', color: '#8b5cf6' },
  cloud:     { label: 'Облако',   emoji: '☁️', color: '#22d3ee' },
  telecom:   { label: 'Связь',    emoji: '📡', color: '#f59e0b' },
  parking:   { label: 'Парковка', emoji: '🅿️', color: '#84cc16' },
  other:     { label: 'Другое',   emoji: '📦', color: '#94a3b8' },
};
const catInfo = (k) => CATEGORIES[k] || CATEGORIES.other;
const FREQ = { monthly: 'Ежемесячно', yearly: 'Ежегодно', weekly: 'Еженедельно' };
const monthlyEq = (s) => { const p = s.price || 0; if (s.frequency === 'yearly') return p / 12; if (s.frequency === 'weekly') return p * 4.345; return p; };

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const formatDate = (s) => { if (!s) return ''; const d = new Date(s); if (isNaN(d)) return ''; return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`; };
const daysUntil = (s) => { if (!s) return null; const d = new Date(s); const n = new Date(); d.setHours(0, 0, 0, 0); n.setHours(0, 0, 0, 0); return Math.round((d - n) / 86400000); };
const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();

function occurrences(sub, y, m) {
  const a = new Date(subDate(sub));
  if (isNaN(a)) return [];
  const dim = daysInMonth(y, m);
  const day = Math.min(a.getDate(), dim);
  if (sub.frequency === 'yearly') return a.getMonth() === m ? [day] : [];
  if (sub.frequency === 'weekly') {
    const anchor = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const res = [];
    for (let d = 1; d <= dim; d++) if (Math.round((Date.UTC(y, m, d) - anchor) / 86400000) % 7 === 0) res.push(d);
    return res;
  }
  return [day];
}
function addPeriod(dateStr, f) {
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  if (f === 'weekly') { d.setDate(d.getDate() + 7); return iso(d); }
  if (f === 'yearly') { const y = d.getFullYear() + 1, m = d.getMonth(); return iso(new Date(y, m, Math.min(d.getDate(), daysInMonth(y, m)))); }
  const y = d.getFullYear(), m = d.getMonth() + 1;
  return iso(new Date(y, m, Math.min(d.getDate(), daysInMonth(y, m))));
}

const readJSON = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fb; } catch { return fb; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const readCache = () => readJSON(CACHE_KEY, null);
const writeCache = (d) => writeJSON(CACHE_KEY, { ...d, ts: Date.now() });
const readPrefs = () => ({ compact: false, privacy: false, sound: true, defaultCat: 'other', defaultSort: 'date', view: 'overview', ...readJSON(PREFS_KEY, {}) });
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

const normalizeBench = (b, stats) => {
  if (!b || typeof b !== 'object') return null;
  const you = num(b.user_monthly) ?? num(b.your_monthly) ?? num(stats?.monthly) ?? 0;
  const avg = num(b.global_avg_monthly) ?? num(b.avg_monthly);
  const median = num(b.global_median_monthly) ?? num(b.median_monthly);
  const p25 = num(b.global_p25), p75 = num(b.global_p75);
  const percentile = num(b.percentile);
  const users = num(b.total_users) ?? num(b.users_count);
  const youCount = num(b.user_count) ?? num(stats?.count) ?? 0;
  const avgCount = num(b.global_avg_count), medCount = num(b.global_median_count);
  if (avg === null && median === null && percentile === null) return null;
  return { you, avg, median, p25, p75, percentile, users, youCount, avgCount, medCount };
};
const monthInfo = (c) => {
  if (!c) return null;
  const prev = Number(c.prev_month) || 0, curr = Number(c.curr_month) || 0;
  if (prev === 0 && curr === 0) return { prev, curr, pct: 0, tone: 'flat' };
  if (prev === 0) return { prev, curr, pct: 100, tone: 'up' };
  const pct = Math.round(((curr - prev) / prev) * 100);
  return { prev, curr, pct, tone: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' };
};

let AC = null, MUTED = false;
const ac = () => { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; };
const tone = (f, t0, dur, type = 'sine', g = 0.045) => {
  const c = ac(); if (!c || MUTED) return;
  const o = c.createOscillator(), gn = c.createGain();
  o.type = type; o.frequency.value = f;
  const t = c.currentTime + t0;
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.exponentialRampToValueAtTime(g, t + 0.012);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(gn).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
};
const sfx = {
  click: () => tone(520, 0, 0.06, 'triangle', 0.025),
  success: () => { tone(660, 0, 0.09); tone(880, 0.09, 0.13); },
  delete: () => tone(170, 0, 0.13, 'sine', 0.06),
  undo: () => { tone(440, 0, 0.07); tone(330, 0.07, 0.1); },
  unlock: () => { tone(523, 0, 0.1); tone(659, 0.1, 0.1); tone(784, 0.2, 0.18); },
};

function fireConfetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:90';
  cv.width = window.innerWidth; cv.height = window.innerHeight;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const P = Array.from({ length: 110 }, () => ({
    x: cv.width / 2 + (Math.random() - 0.5) * 160, y: cv.height * 0.28,
    vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 3,
    s: Math.random() * 7 + 4, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
    c: PALETTE[Math.floor(Math.random() * PALETTE.length)],
  }));
  const t0 = performance.now();
  const loop = (t) => {
    const el = t - t0;
    ctx.clearRect(0, 0, cv.width, cv.height);
    P.forEach((p) => {
      p.vy += 0.28; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, 1 - el / 1300);
      ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
      ctx.restore();
    });
    if (el < 1300) requestAnimationFrame(loop); else cv.remove();
  };
  requestAnimationFrame(loop);
}

const DOMAINS = {
  'netflix': 'netflix.com', 'youtube': 'youtube.com', 'spotify': 'spotify.com', 'apple': 'apple.com', 'icloud': 'icloud.com',
  'яндекс': 'yandex.ru', 'yandex': 'yandex.ru', 'кинопоиск': 'kinopoisk.ru', 'okko': 'okko.tv', 'иви': 'ivi.ru', 'ivi': 'ivi.ru',
  'premier': 'premier.one', 'start': 'start.ru', 'мтс': 'mts.ru', 'mts': 'mts.ru', 'мегафон': 'megafon.ru', 'билайн': 'beeline.ru',
  'tele2': 'tele2.ru', 'ростелеком': 'rt.ru', 'триколор': 'tricolor.tv', 'notion': 'notion.so', 'figma': 'figma.com',
  'adobe': 'adobe.com', 'microsoft': 'microsoft.com', 'github': 'github.com', 'chatgpt': 'openai.com', 'openai': 'openai.com',
  'canva': 'canva.com', 'zoom': 'zoom.us', 'dropbox': 'dropbox.com', 'google': 'google.com', 'amazon': 'amazon.com',
  'disney': 'disneyplus.com', 'twitch': 'twitch.tv', 'patreon': 'patreon.com', 'duolingo': 'duolingo.com', 'coursera': 'coursera.org',
  'udemy': 'udemy.com', 'deezer': 'deezer.com', 'mail': 'mail.ru',
};
const DKEYS = Object.keys(DOMAINS).sort((a, b) => b.length - a.length);
const logoDomain = (name) => {
  const n = (name || '').toLowerCase().trim();
  if (!n) return null;
  if (DOMAINS[n]) return DOMAINS[n];
  if (/^[a-z0-9-]+\.[a-z]{2,}$/.test(n)) return n;
  for (const k of DKEYS) if (n.includes(k)) return DOMAINS[k];
  return null;
};
function ServiceLogo({ name, category, size = 36 }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [name]);
  const domain = logoDomain(name); const info = catInfo(category);
  if (domain && !failed) return <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} className="shrink-0 rounded-lg bg-white/90 object-contain p-1" style={{ width: size, height: size }} />;
  return <div className="flex shrink-0 items-center justify-center rounded-lg font-bold text-white" style={{ width: size, height: size, background: `linear-gradient(135deg, ${info.color}, #1e293b)`, fontSize: size * 0.42 }}>{(name || '?')[0].toUpperCase()}</div>;
}

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" onClick={() => { sfx.click(); onChange(!checked); }}
      className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3 text-sm transition-colors hover:border-slate-500">
      <span className="text-slate-200">{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${checked ? 'bg-blue-600' : 'bg-slate-600'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}
function Drawer({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <aside className="drawer-in absolute right-0 top-0 h-full w-full overflow-y-auto border-l border-slate-700 bg-slate-900 shadow-2xl sm:w-[470px] pt-[env(safe-area-inset-top)]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-700 bg-slate-900/90 px-5 py-4 backdrop-blur">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">✕</button>
        </div>
        <div className="space-y-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">{children}</div>
      </aside>
    </div>
  );
}
function AnimatedNumber({ value, format }) {
  const [disp, setDisp] = useState(value || 0);
  const prev = useRef(value || 0);
  useEffect(() => {
    const from = prev.current, to = value || 0;
    prev.current = to;
    if (from === to) { setDisp(to); return; }
    let raf; const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 600);
      const e = 1 - Math.pow(1 - k, 3);
      setDisp(from + (to - from) * e);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(disp)}</>;
}
function Ring({ value, size = 92, label }) {
  const id = useId();
  const R = 40, C = 2 * Math.PI * R;
  const col = value >= 80 ? '#22c55e' : value >= 60 ? '#f59e0b' : '#ef4444';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="-rotate-90" style={{ width: size, height: size }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={col} /><stop offset="100%" stopColor="#8b5cf6" /></linearGradient></defs>
        <circle cx="50" cy="50" r={R} fill="none" stroke="#1e293b" strokeWidth="10" />
        <circle cx="50" cy="50" r={R} fill="none" stroke={`url(#${id})`} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(value / 100) * C} ${C}`} className="donut-seg" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-xl font-bold tabular-nums text-white">{Math.round(value)}</div>
        {label && <div className="text-[9px] uppercase tracking-wide text-slate-400">{label}</div>}
      </div>
    </div>
  );
}
function Donut({ data, total, m }) {
  const R = 54, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 140 140" className="h-40 w-40 -rotate-90">
          <circle cx="70" cy="70" r={R} fill="none" stroke="#1e293b" strokeWidth="18" />
          {data.map(([k, v]) => {
            const frac = total ? v / total : 0;
            const el = <circle key={k} cx="70" cy="70" r={R} fill="none" stroke={catInfo(k).color} strokeWidth="18" strokeDasharray={`${frac * C} ${C}`} strokeDashoffset={-acc * C} className="donut-seg" />;
            acc += frac; return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-[11px] uppercase tracking-wide text-slate-400">в месяц</div>
          <div className="text-lg font-bold tabular-nums text-white">{m(total)}</div>
        </div>
      </div>
      <div className="w-full space-y-2">
        {data.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2 text-slate-300"><span className="h-2.5 w-2.5 rounded-full" style={{ background: catInfo(k).color }} />{catInfo(k).emoji} {catInfo(k).label}</span>
            <span className="tabular-nums text-slate-200">{m(v)} · {total ? Math.round((v / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
function Bars({ months, m }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...months.map((x) => x.total));
  const W = 720, H = 210, bw = W / 12;
  const cats = Object.keys(CATEGORIES);
  return (
    <div className="relative">
      {hover !== null && (
        <div className="pointer-events-none absolute bottom-full z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-600 bg-slate-800/95 px-3 py-2 text-xs shadow-xl"
          style={{ left: `${Math.min(90, Math.max(10, ((hover + 0.5) / 12) * 100))}%` }}>
          <div className="font-semibold text-white">{months[hover].label}</div>
          <div className="tabular-nums text-slate-200">{m(months[hover].total)}</div>
          {cats.filter((k) => months[hover].byCat[k]).map((k) => (
            <div key={k} className="flex items-center gap-1.5 text-slate-400"><span className="h-2 w-2 rounded-full" style={{ background: catInfo(k).color }} />{catInfo(k).label}: {m(months[hover].byCat[k])}</div>
          ))}
        </div>
      )}
      <div className="overflow-x-auto">
        <svg width={W} height={H} className="min-w-[560px]">
          {[0.25, 0.5, 0.75, 1].map((g) => (
            <line key={g} x1="0" x2={W} y1={H - 24 - g * (H - 40)} y2={H - 24 - g * (H - 40)} stroke="#334155" strokeOpacity="0.35" strokeDasharray="3 5" />
          ))}
          {months.map((mo, i) => {
            let y = H - 24;
            return (
              <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className="cursor-pointer">
                <rect x={i * bw} y="0" width={bw} height={H} fill={hover === i ? '#ffffff' : 'transparent'} fillOpacity="0.04" />
                {cats.map((k) => {
                  const v = mo.byCat[k] || 0;
                  if (!v) return null;
                  const h = (v / max) * (H - 40);
                  y -= h;
                  return <rect key={k} x={i * bw + 8} y={y} width={bw - 16} height={h} rx="3" fill={catInfo(k).color} className="bar-seg" style={{ animationDelay: `${i * 45}ms` }} />;
                })}
                <text x={i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill={mo.now ? '#e879f9' : '#64748b'} fontWeight={mo.now ? 700 : 400}>{mo.label}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-400">
        {cats.filter((k) => months.some((mo) => mo.byCat[k])).map((k) => (
          <span key={k} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: catInfo(k).color }} />{catInfo(k).label}</span>
        ))}
      </div>
    </div>
  );
}

function buildAnalysis(subs, m, bench) {
  const cards = []; let saving = 0; let score = 100;
  const total = subs.reduce((a, s) => a + monthlyEq(s), 0);
  const groups = {};
  subs.forEach((s) => { const k = (s.name || '').toLowerCase().trim(); (groups[k] = groups[k] || []).push(s); });
  Object.values(groups).filter((g) => g.length > 1).forEach((g) => {
    const cheap = [...g].sort((a, b) => (a.price || 0) - (b.price || 0))[0];
    const est = monthlyEq(cheap); saving += est; score -= 15;
    cards.push({ icon: '👯', tone: 'warn', title: `Дубликат: ${g[0].name}`, body: `У вас ${g.length} записи «${g[0].name}». Если это один сервис — оставьте одну и верните до ${m(est)}/мес.`, saving: est });
  });
  const stream = subs.filter((s) => s.category === 'streaming');
  if (stream.length >= 2) {
    const cheap = [...stream].sort((a, b) => monthlyEq(a) - monthlyEq(b))[0];
    const est = monthlyEq(cheap); saving += est; score -= 10;
    cards.push({ icon: '🍿', tone: 'warn', title: `${stream.length} стриминга сразу`, body: `Смотрят обычно один за раз. Ротация «месяц через месяц» экономит ≈ ${m(est)}/мес на самом дешёвом (${cheap.name}).`, saving: est });
  }
  [...subs].filter((s) => s.frequency !== 'yearly').sort((a, b) => monthlyEq(b) - monthlyEq(a)).slice(0, 2).forEach((s) => {
    const est = Math.round(monthlyEq(s) * 12 * 0.17);
    if (est < 100) return;
    saving += est / 12; score -= 4;
    cards.push({ icon: '📅', tone: 'info', title: `Годовой тариф ${s.name}`, body: `Сейчас ${m(monthlyEq(s))}/мес. Годовая оплата обычно дешевле на 15–20% — это ≈ ${m(est)}/год.`, saving: est / 12 });
  });
  if (bench && bench.p75 !== null && bench.you > bench.p75) {
    score -= 8;
    cards.push({ icon: '📊', tone: 'warn', title: 'Вы выше 75% участников', body: `Ваши ${m(bench.you)}/мес больше, чем у трёх из четырёх пользователей сообщества. Медиана — ${m(bench.median)}. Загляните в симулятор: он покажет, что даст отказ от лишних сервисов.` });
  }
  const soon = subs.map((s) => ({ ...s, d: daysUntil(subDate(s)) })).filter((s) => s.d !== null && s.d >= 0 && s.d <= 7).sort((a, b) => a.d - b.d);
  if (soon.length) {
    const t = soon.reduce((a, s) => a + (s.price || 0), 0);
    cards.push({ icon: '⏰', tone: 'danger', title: `Списания за 7 дней: ${m(t)}`, body: soon.map((s) => `${s.name} — ${formatDate(subDate(s))} (${s.d === 0 ? 'сегодня' : s.d + ' дн.'})`).join(' · ') });
  }
  const noDate = subs.filter((s) => !subDate(s));
  if (noDate.length) cards.push({ icon: '🗓️', tone: 'info', title: `Без даты списания: ${noDate.length}`, body: `У «${noDate.map((s) => s.name).join(', ')}» не указана дата. Откройте подписку и задайте дату — тогда календарь и напоминания заработают для неё.` });
  if (!cards.length && subs.length) cards.push({ icon: '✅', tone: 'good', title: 'Явных утечек нет', body: `${subs.length} подписок, ${m(total)}/мес. Дубликатов и перекосов не найдено.` });
  return { cards, saving: Math.round(saving), score: Math.max(35, Math.min(100, score)) };
}

const PRESETS = [
  { name: 'Яндекс Плюс', price: 499, category: 'streaming', frequency: 'monthly' },
  { name: 'Кинопоиск', price: 399, category: 'streaming', frequency: 'monthly' },
  { name: 'Okko', price: 399, category: 'streaming', frequency: 'monthly' },
  { name: 'МТС', price: 780, category: 'telecom', frequency: 'monthly' },
  { name: 'iCloud', price: 149, category: 'cloud', frequency: 'monthly' },
  { name: 'ChatGPT', price: 1990, category: 'software', frequency: 'monthly' },
  { name: 'Spotify', price: 299, category: 'music', frequency: 'monthly' },
];

export default function App() {
  const cached = readCache();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [subs, setSubs] = useState(cached?.subs || []);
  const [stats, setStats] = useState(cached?.stats || { monthly: 0, yearly: 0, count: 0 });
  const [comparison, setComparison] = useState(cached?.comparison || null);
  const [benchmark, setBenchmark] = useState(null);
  const [benchLoading, setBenchLoading] = useState(false);
  const [benchDebug, setBenchDebug] = useState(null);
  const [achievements, setAchievements] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loadingCore, setLoadingCore] = useState(!cached);

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState(localStorage.getItem('subzero_email') || '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authInfo, setAuthInfo] = useState('');

  const [prefs, setPrefs] = useState(readPrefs);
  const [view, setView] = useState(readPrefs().view);
  const [query, setQuery] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [sortBy, setSortBy] = useState(readPrefs().defaultSort);
  const [manualOrder, setManualOrder] = useState(readJSON(ORDER_KEY, []));
  const [views, setViews] = useState(readJSON(VIEWS_KEY, []));
  const [viewSel, setViewSel] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState([]);
  const [drawer, setDrawer] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [chatId, setChatId] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const [form, setForm] = useState({ name: '', price: '', date: '', frequency: 'monthly', category: readPrefs().defaultCat });

  const now = new Date();
  const [calY, setCalY] = useState(now.getFullYear());
  const [calM, setCalM] = useState(now.getMonth());
  const [daySel, setDaySel] = useState(null);
  const [horizon, setHorizon] = useState(12);
  const [simCat, setSimCat] = useState('all');
  const [simSort, setSimSort] = useState('price');
  const [excluded, setExcluded] = useState([]);

  const deleteTimers = useRef(new Map());
  const toastTimer = useRef(null);
  const formRef = useRef(null);
  const searchRef = useRef(null);
  const fileRef = useRef(null);
  const prevUnlocked = useRef(null);

  const money = (n) => prefs.privacy ? '•••• ₽' : `${fmt.format(Math.round(n || 0))} ₽`;
  const showToast = (msg, type = 'info', action = null) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, type, action });
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  };

  useEffect(() => { MUTED = !prefs.sound; }, [prefs.sound]);
  useEffect(() => { fetch(`${ROOT}/`, { cache: 'no-store' }).catch(() => {}); }, []);
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { setUser(session?.user ?? null); setAuthChecked(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') setMode('recovery');
      setUser(session?.user ?? null); setAuthChecked(true);
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => { writeJSON(PREFS_KEY, { ...prefs, view }); }, [prefs, view]);
  useEffect(() => { writeJSON(ORDER_KEY, manualOrder); }, [manualOrder]);
  useEffect(() => { writeJSON(VIEWS_KEY, views); }, [views]);
  useEffect(() => { if (profile) setChatId(String(profile.telegram_chat_id ?? profile.chat_id ?? '')); }, [profile]);
  useEffect(() => () => { deleteTimers.current.forEach(clearTimeout); clearTimeout(toastTimer.current); }, []);
  useEffect(() => {
    const h = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (e.key === 'Escape') { setDrawer(null); setEditing(false); return; }
      if (e.key === '/' && !['input', 'textarea', 'select'].includes(tag)) {
        e.preventDefault(); setView('overview');
        setTimeout(() => searchRef.current?.focus(), 60);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const getAuthHeaders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` };
  };

  const loadCore = async (skeleton = false) => {
    if (skeleton) setLoadingCore(true);
    try {
      const headers = await getAuthHeaders();
      const [rS, rSt, rC] = await Promise.all([
        fetch(`${API}/subscriptions`, { headers }),
        fetch(`${API}/stats`, { headers }),
        fetch(`${API}/monthly-comparison`, { headers }),
      ]);
      const s = await rS.json(); const st = await rSt.json(); const c = await rC.json();
      const ns = Array.isArray(s) ? s : [];
      const nst = st || { monthly: 0, yearly: 0, count: 0 };
      setSubs(ns); setStats(nst); setComparison(c);
      writeCache({ subs: ns, stats: nst, comparison: c });
      setManualOrder((prev) => {
        const ids = new Set(ns.map((x) => x.id));
        const kept = prev.filter((id) => ids.has(id));
        return [...kept, ...ns.map((x) => x.id).filter((id) => !kept.includes(id))];
      });
      setExcluded((prev) => prev.filter((id) => ns.some((x) => x.id === id)));
    } catch { if (!readCache()) showToast('Не удалось загрузить данные', 'error'); }
    finally { setLoadingCore(false); }
  };
  const loadBenchmark = async () => {
    setBenchLoading(true);
    try {
      const h = await getAuthHeaders();
      const r = await fetch(`${API}/benchmark`, { headers: h });
      const text = await r.text();
      let body = null; try { body = JSON.parse(text); } catch { body = text; }
      setBenchDebug({ status: r.status, body });
      if (r.ok && body && typeof body === 'object') setBenchmark(body);
    } catch (e) { setBenchDebug({ status: 'network', body: String(e) }); }
    finally { setBenchLoading(false); }
  };
  const loadSecondary = async () => {
    try {
      const h = await getAuthHeaders();
      const [rA, rP] = await Promise.allSettled([fetch(`${API}/achievements`, { headers: h }), fetch(`${API}/profile`, { headers: h })]);
      if (rA.status === 'fulfilled' && rA.value.ok) { const a = await rA.value.json(); if (Array.isArray(a)) setAchievements(a); }
      if (rP.status === 'fulfilled' && rP.value.ok) setProfile(await rP.value.json());
    } catch {}
    loadBenchmark();
  };
  useEffect(() => {
    if (!user) return;
    loadCore(!cached);
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
    idle(() => loadSecondary());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const ruAuthError = (msg) => {
    if (/invalid login credentials/i.test(msg)) return 'Неверная почта или пароль';
    if (/already registered|already exists/i.test(msg)) return 'Почта уже зарегистрирована — войдите или восстановите пароль';
    if (/password/i.test(msg) && /short|least/i.test(msg)) return 'Пароль не короче 6 символов';
    return msg;
  };
  const submitAuth = async (e) => {
    e.preventDefault();
    setAuthError(''); setAuthInfo(''); setAuthBusy(true);
    localStorage.setItem('subzero_email', email);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setAuthError(ruAuthError(error.message)); else sfx.success();
      } else if (mode === 'signup') {
        if (password.length < 6) { setAuthError('Пароль не короче 6 символов'); return; }
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) setAuthError(ruAuthError(error.message));
        else if (!data.session) setAuthInfo('Письмо с подтверждением отправлено. Подтвердите и войдите.');
        else sfx.success();
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: SITE });
        if (error) setAuthError(ruAuthError(error.message)); else setAuthInfo('Ссылка для сброса пароля отправлена на почту.');
      } else if (mode === 'recovery') {
        if (password.length < 6) { setAuthError('Пароль не короче 6 символов'); return; }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) setAuthError(ruAuthError(error.message));
        else { setMode('login'); setPassword(''); showToast('Пароль обновлён', 'success'); sfx.success(); }
      }
    } finally { setAuthBusy(false); }
  };
  const handleLogout = async () => { await supabase.auth.signOut(); setDrawer(null); };

  const commitUpdate = async (id, patch, msg, withUndo = true) => {
    const prev = subs.find((s) => s.id === id);
    if (!prev) return;
    const payload = { name: prev.name, price: prev.price, frequency: prev.frequency, category: prev.category, ...datePayload(subDate(prev)), ...patch };
    setSubs((p) => p.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    try {
      const h = await getAuthHeaders();
      let r = await fetch(`${API}/subscriptions/${id}`, { method: 'PUT', headers: h, body: JSON.stringify(payload) });
      if (!r.ok) {
        const d = await fetch(`${API}/subscriptions/${id}`, { method: 'DELETE', headers: h });
        if (!d.ok) throw new Error();
        const c = await fetch(`${API}/subscriptions`, { method: 'POST', headers: h, body: JSON.stringify(payload) });
        if (!c.ok) throw new Error();
      }
      if (msg) {
        showToast(msg, 'success', withUndo ? () => { sfx.undo(); commitUpdate(id, { name: prev.name, price: prev.price, frequency: prev.frequency, category: prev.category, ...datePayload(subDate(prev)) }, null, false); } : null);
        sfx.success();
      }
      loadCore(false);
    } catch {
      setSubs((p) => p.map((s) => (s.id === id ? prev : s)));
      showToast('Не удалось сохранить на сервере', 'error');
    }
  };

  const addSubscription = async (e) => {
    e.preventDefault();
    const price = parseFloat(form.price);
    if (!form.name.trim() || !price || !form.date) return;
    const payload = { name: form.name.trim(), price, frequency: form.frequency, category: form.category, ...datePayload(form.date) };
    const temp = { id: `tmp_${Date.now()}`, ...payload };
    setSubs((p) => [temp, ...p]);
    setForm({ name: '', price: '', date: '', frequency: 'monthly', category: prefs.defaultCat });
    try {
      const h = await getAuthHeaders();
      const r = await fetch(`${API}/subscriptions`, { method: 'POST', headers: h, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error();
      showToast(`«${payload.name}» добавлена`, 'success');
      sfx.success(); fireConfetti();
      loadCore(false);
    } catch {
      setSubs((p) => p.filter((s) => s.id !== temp.id));
      showToast('Не удалось добавить', 'error');
    }
  };

  const removeSubs = (items) => {
    const withIndex = items.map((sub) => ({ sub, index: subs.findIndex((s) => s.id === sub.id) })).filter((x) => x.index >= 0);
    if (!withIndex.length) return;
    const ids = new Set(items.map((s) => s.id));
    setSubs((p) => p.filter((s) => !ids.has(s.id)));
    setSelected((p) => p.filter((id) => !ids.has(id)));
    sfx.delete();
    const batch = Date.now() + Math.random();
    const timer = setTimeout(async () => {
      deleteTimers.current.delete(batch);
      try {
        const h = await getAuthHeaders();
        await Promise.all(items.map((s) => fetch(`${API}/subscriptions/${s.id}`, { method: 'DELETE', headers: h })));
        loadCore(false);
      } catch {
        setSubs((p) => { const a = [...p]; withIndex.sort((x, y) => x.index - y.index).forEach(({ sub, index }) => a.splice(Math.min(index, a.length), 0, sub)); return a; });
        showToast('Не удалось удалить', 'error');
      }
    }, 6000);
    deleteTimers.current.set(batch, timer);
    showToast(items.length === 1 ? `«${items[0].name}» удалена` : `Удалено: ${items.length}`, 'undo', () => {
      clearTimeout(timer); deleteTimers.current.delete(batch); sfx.undo();
      setSubs((p) => { const a = [...p]; withIndex.sort((x, y) => x.index - y.index).forEach(({ sub, index }) => a.splice(Math.min(index, a.length), 0, sub)); return a; });
    });
  };

  const rollover = (sub) => {
    const base = subDate(sub) || iso(new Date());
    const next = addPeriod(base, sub.frequency);
    commitUpdate(sub.id, datePayload(next), `«${sub.name}»: списание перенесено на ${formatDate(next)}`);
  };

  const openDetail = (id) => { setDetailId(id); setEditing(false); setDrawer('detail'); };
  const detailSub = subs.find((s) => s.id === detailId) || null;
  const startEdit = () => {
    if (!detailSub) return;
    setEditForm({ name: detailSub.name || '', price: String(detailSub.price ?? ''), date: subDate(detailSub), frequency: detailSub.frequency || 'monthly', category: detailSub.category || 'other' });
    setEditing(true);
  };
  const saveEdit = (e) => {
    e.preventDefault();
    if (!detailSub || !editForm) return;
    const payload = { name: editForm.name.trim(), price: parseFloat(editForm.price), frequency: editForm.frequency, category: editForm.category, ...datePayload(editForm.date) };
    if (!payload.name || !payload.price || !editForm.date) { showToast('Укажите название, цену и дату списания', 'error'); return; }
    setEditing(false);
    commitUpdate(detailSub.id, payload, 'Подписка обновлена');
  };

  const saveChatId = async () => {
    setChatBusy(true);
    try {
      const h = await getAuthHeaders();
      const body = JSON.stringify({ telegram_chat_id: chatId.trim(), chat_id: chatId.trim() });
      let r = await fetch(`${API}/profile`, { method: 'PUT', headers: h, body });
      if (!r.ok) r = await fetch(`${API}/profile`, { method: 'POST', headers: h, body });
      if (!r.ok) throw new Error();
      showToast('Chat ID сохранён', 'success'); sfx.success();
    } catch { showToast('Не удалось сохранить Chat ID', 'error'); }
    finally { setChatBusy(false); }
  };

  const exportCSV = () => {
    const rows = [['Название', 'Цена', 'Период', 'Категория', 'Дата списания']];
    subs.forEach((s) => rows.push([s.name, s.price, FREQ[s.frequency] || s.frequency, catInfo(s.category).label, formatDate(subDate(s))]));
    const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'subzero.csv'; a.click(); URL.revokeObjectURL(url);
    showToast('Файл для Excel скачан', 'success');
  };
  const exportJSON = () => {
    const data = { app: 'SubZero', exported: new Date().toISOString(), subscriptions: subs.map(({ name, price, frequency, category }) => ({ name, price, frequency, category, next_billing_date: subDate({ name, price, frequency, category }) })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'subzero-backup.json'; a.click(); URL.revokeObjectURL(url);
    showToast('Резервная копия скачана', 'success');
  };
  const importJSON = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : parsed.subscriptions;
      if (!Array.isArray(list)) throw new Error();
      const valid = list.filter((x) => x && x.name && Number(x.price) > 0 && subDate(x));
      const fresh = valid.filter((x) => !subs.some((s) => s.name === x.name && Number(s.price) === Number(x.price) && subDate(s) === subDate(x)));
      if (!fresh.length) { showToast('Новых подписок в файле нет', 'info'); return; }
      const h = await getAuthHeaders();
      const res = await Promise.allSettled(fresh.map((x) => fetch(`${API}/subscriptions`, { method: 'POST', headers: h, body: JSON.stringify({ name: x.name, price: Number(x.price), frequency: x.frequency || 'monthly', category: x.category || 'other', ...datePayload(subDate(x)) }) })));
      const ok = res.filter((r) => r.status === 'fulfilled' && r.value.ok).length;
      showToast(`Импортировано: ${ok} из ${fresh.length}`, ok ? 'success' : 'error');
      if (ok) { sfx.success(); fireConfetti(); }
      loadCore(false);
    } catch { showToast('Не удалось прочитать файл', 'error'); }
  };

  const orderIndex = useMemo(() => { const m = {}; manualOrder.forEach((id, i) => { m[id] = i; }); return m; }, [manualOrder]);
  const visibleSubs = useMemo(() => {
    let l = [...subs];
    if (query.trim()) l = l.filter((s) => (s.name || '').toLowerCase().includes(query.trim().toLowerCase()));
    if (filterCat !== 'all') l = l.filter((s) => (s.category || 'other') === filterCat);
    if (sortBy === 'date') l.sort((a, b) => new Date(subDate(a) || 0) - new Date(subDate(b) || 0));
    if (sortBy === 'price') l.sort((a, b) => monthlyEq(b) - monthlyEq(a));
    if (sortBy === 'name') l.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ru'));
    if (sortBy === 'manual') l.sort((a, b) => (orderIndex[a.id] ?? 1e9) - (orderIndex[b.id] ?? 1e9));
    return l;
  }, [subs, query, filterCat, sortBy, orderIndex]);

  const categoryTotals = useMemo(() => {
    const m = {};
    subs.forEach((s) => { const k = s.category || 'other'; m[k] = (m[k] || 0) + monthlyEq(s); });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [subs]);
  const catSum = categoryTotals.reduce((a, [, v]) => a + v, 0);
  const totalMonthly = subs.reduce((a, s) => a + monthlyEq(s), 0);

  const upcoming = useMemo(() => subs.map((s) => ({ ...s, d: daysUntil(subDate(s)) })).filter((s) => s.d !== null && s.d >= 0 && s.d <= 14).sort((a, b) => a.d - b.d), [subs]);
  const bellCount = upcoming.filter((s) => s.d <= 7).length;

  const calCells = useMemo(() => {
    const first = (new Date(calY, calM, 1).getDay() + 6) % 7;
    const dim = daysInMonth(calY, calM);
    const prevDim = daysInMonth(calY, calM - 1);
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const dnum = i - first + 1;
      if (dnum < 1) cells.push({ d: prevDim + dnum, in: false });
      else if (dnum > dim) cells.push({ d: dnum - dim, in: false });
      else {
        const items = subs.filter((s) => occurrences(s, calY, calM).includes(dnum));
        cells.push({ d: dnum, in: true, items, sum: items.reduce((a, s) => a + (s.price || 0), 0) });
      }
    }
    return cells;
  }, [subs, calY, calM]);
  const calTotal = calCells.reduce((a, c) => a + (c.in ? c.sum : 0), 0);
  const calLegend = useMemo(() => {
    const m = {};
    calCells.forEach((c) => { if (c.in) c.items.forEach((s) => { const k = s.category || 'other'; m[k] = (m[k] || 0) + (s.price || 0); }); });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [calCells]);

  const projection = useMemo(() => {
    const out = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const y = d.getFullYear(), m = d.getMonth();
      const byCat = {}; let total = 0;
      subs.forEach((s) => occurrences(s, y, m).forEach(() => { const k = s.category || 'other'; byCat[k] = (byCat[k] || 0) + (s.price || 0); total += s.price || 0; }));
      out.push({ label: d.toLocaleString('ru', { month: 'short' }), total, byCat, now: i === 0 });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subs]);

  const simList = useMemo(() => {
    let l = [...subs];
    if (simCat !== 'all') l = l.filter((s) => (s.category || 'other') === simCat);
    if (simSort === 'price') l.sort((a, b) => monthlyEq(b) - monthlyEq(a));
    if (simSort === 'name') l.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ru'));
    return l;
  }, [subs, simCat, simSort]);
  const simSavings = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < horizon; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      subs.filter((s) => excluded.includes(s.id)).forEach((s) => { sum += occurrences(s, d.getFullYear(), d.getMonth()).length * (s.price || 0); });
    }
    return sum;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subs, excluded, horizon]);
  const simMonthly = totalMonthly - subs.filter((s) => excluded.includes(s.id)).reduce((a, s) => a + monthlyEq(s), 0);

  const bench = useMemo(() => normalizeBench(benchmark, stats), [benchmark, stats]);
  const month = useMemo(() => monthInfo(comparison), [comparison]);
  const analysis = useMemo(() => buildAnalysis(subs, money, bench), [subs, prefs.privacy, bench]);

  const localAchievements = useMemo(() => {
    const cats = new Set(subs.map((s) => s.category)).size;
    return [
      { icon: '🌱', title: 'Первый шаг', desc: 'Первая подписка', unlocked: subs.length >= 1 },
      { icon: '🗂️', title: 'Коллекционер', desc: '5 подписок', unlocked: subs.length >= 5 },
      { icon: '🌈', title: 'Разнообразие', desc: '3 категории', unlocked: cats >= 3 },
      { icon: '💰', title: 'Шестизначный', desc: 'Год ≥ 100 000 ₽', unlocked: (stats.yearly || 0) >= 100000 },
      { icon: '📅', title: 'Годовой план', desc: 'Есть годовая подписка', unlocked: subs.some((s) => s.frequency === 'yearly') },
      { icon: '🗓️', title: 'Календарь ведётся', desc: 'У всех подписок есть дата', unlocked: subs.length > 0 && subs.every((s) => subDate(s)) },
      { icon: '🧮', title: 'Стратег', desc: 'Симулятор: отключено ≥ 2 сервисов', unlocked: excluded.length >= 2 },
      { icon: '🔁', title: 'Всё под контролем', desc: 'Перенесено списание вручную', unlocked: !!localStorage.getItem('subzero_rolled') },
    ];
  }, [subs, stats, excluded]);
  const achievementList = achievements.length
    ? achievements.map((a) => ({ icon: a.icon || '🏆', title: a.title || a.name || 'Достижение', desc: a.description || a.desc || '', unlocked: a.unlocked ?? true }))
    : localAchievements;
  useEffect(() => {
    const cur = achievementList.filter((a) => a.unlocked).map((a) => a.title);
    if (prevUnlocked.current === null) { prevUnlocked.current = cur; return; }
    const fresh = cur.filter((t) => !prevUnlocked.current.includes(t));
    prevUnlocked.current = cur;
    if (fresh.length) { sfx.unlock(); fireConfetti(); showToast(`Новое достижение: ${fresh[0]} 🏆`, 'success'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [achievementList]);

  const reorder = (sourceId, targetId) => {
    if (!sourceId || sourceId === targetId) return;
    const base = [...manualOrder];
    subs.forEach((s) => { if (!base.includes(s.id)) base.push(s.id); });
    const from = base.indexOf(sourceId), to = base.indexOf(targetId);
    if (from < 0 || to < 0) return;
    base.splice(from, 1); base.splice(to, 0, sourceId);
    setManualOrder(base);
  };
  const moveManual = (id, dir) => {
    const base = [...manualOrder];
    subs.forEach((s) => { if (!base.includes(s.id)) base.push(s.id); });
    const i = base.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= base.length) return;
    [base[i], base[j]] = [base[j], base[i]];
    setManualOrder(base);
  };
  const applyPreset = (p) => {
    setForm({ name: p.name, price: String(p.price), date: '', frequency: p.frequency, category: p.category });
    setView('overview');
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  };
  const saveView = () => {
    const name = `${filterCat === 'all' ? 'Все' : catInfo(filterCat).label} · ${sortBy === 'date' ? 'дата' : sortBy === 'price' ? 'цена' : sortBy === 'name' ? 'имя' : 'мой порядок'}${query ? ` · «${query}»` : ''}`;
    const v = { id: String(Date.now()), name, query, filterCat, sortBy };
    setViews((p) => [...p, v]); setViewSel(v.id);
    showToast('Представление сохранено', 'success');
  };
  const applyView = (id) => {
    setViewSel(id);
    const v = views.find((x) => x.id === id);
    if (v) { setQuery(v.query); setFilterCat(v.filterCat); setSortBy(v.sortBy); }
  };
  const copyScenario = async () => {
    const names = subs.filter((s) => excluded.includes(s.id)).map((s) => s.name).join(', ') || 'ничего';
    const text = `SubZero · сценарий на ${horizon} мес.\nОтключить: ${names}\nЭкономия: ${Math.round(simSavings)} ₽ за ${horizon} мес. (${Math.round(simSavings / horizon)} ₽/мес)\nОстанется: ${Math.round(simMonthly)} ₽/мес`;
    try { await navigator.clipboard.writeText(text); showToast('Сценарий скопирован', 'success'); sfx.click(); }
    catch { showToast('Не удалось скопировать', 'error'); }
  };

  if (!authChecked) return <div className="flex min-h-screen items-center justify-center bg-slate-900 pt-[env(safe-area-inset-top)]"><div className="animate-pulse text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</div></div>;

  if (!user || mode === 'recovery') {
    const titles = { login: 'Вход', signup: 'Регистрация', reset: 'Сброс пароля', recovery: 'Новый пароль' };
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-slate-900 p-4 pt-[env(safe-area-inset-top)]">
        <div className="aurora" />
        <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-700 bg-slate-800/80 p-8 shadow-2xl backdrop-blur">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</h1>
          <p className="mt-1 mb-6 text-slate-400">Ноль рублей на забытые подписки</p>
          {mode !== 'recovery' && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-700 bg-slate-900/60 p-1">
              {['login', 'signup'].map((mm) => (
                <button key={mm} type="button" onClick={() => { setMode(mm); setAuthError(''); setAuthInfo(''); }}
                  className={`rounded-lg py-2 text-sm font-semibold transition-colors ${mode === mm ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}>
                  {mm === 'login' ? 'Вход' : 'Регистрация'}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={submitAuth} className="space-y-4">
            {mode !== 'recovery' && <input type="email" required autoComplete="email" placeholder="Почта" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />}
            {mode !== 'reset' && (
              <div className="relative">
                <input type={showPass ? 'text' : 'password'} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'recovery' ? 'Новый пароль' : 'Пароль'} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 pr-12 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
                <button type="button" onClick={() => setShowPass((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">{showPass ? '🙈' : '👁️'}</button>
              </div>
            )}
            {authError && <div className="rounded-lg border border-red-700 bg-red-900/30 p-3 text-sm text-red-300">{authError}</div>}
            {authInfo && <div className="rounded-lg border border-green-700 bg-green-900/30 p-3 text-sm text-green-300">{authInfo}</div>}
            <button type="submit" disabled={authBusy} className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 py-3 font-semibold text-white transition-transform hover:brightness-110 active:scale-[0.98] disabled:opacity-60">{authBusy ? 'Подождите…' : titles[mode]}</button>
          </form>
          <div className="mt-4 flex justify-between text-sm">
            {mode === 'login' && <button type="button" onClick={() => { setMode('reset'); setAuthError(''); setAuthInfo(''); }} className="text-blue-400 hover:text-blue-300">Забыли пароль?</button>}
            {mode !== 'login' && mode !== 'recovery' && <button type="button" onClick={() => { setMode('login'); setAuthError(''); setAuthInfo(''); }} className="text-blue-400 hover:text-blue-300">← Ко входу</button>}
          </div>
        </div>
      </div>
    );
  }

  const toneCls = { warn: 'border-amber-600/50 bg-amber-900/15', info: 'border-blue-600/50 bg-blue-900/15', good: 'border-green-600/50 bg-green-900/15', danger: 'border-red-600/50 bg-red-900/15' };
  const dAvg = bench && bench.avg ? Math.round((bench.you / bench.avg - 1) * 100) : null;
  const dMed = bench && bench.median ? Math.round((bench.you / bench.median - 1) * 100) : null;
  const pctPos = bench && bench.percentile !== null ? Math.max(2, Math.min(98, bench.percentile)) : null;
  const rangeSpan = bench && bench.p25 !== null && bench.p75 !== null && bench.p75 > bench.p25 ? bench.p75 - bench.p25 : null;
  const youPos = rangeSpan ? Math.max(0, Math.min(100, ((bench.you - bench.p25) / rangeSpan) * 100)) : 50;
  const medPos = rangeSpan && bench.median !== null ? Math.max(0, Math.min(100, ((bench.median - bench.p25) / rangeSpan) * 100)) : 50;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const unlockedCount = achievementList.filter((a) => a.unlocked).length;
  const monthLabel = new Date(calY, calM, 1).toLocaleString('ru', { month: 'long', year: 'numeric' });

  return (
    <div className="relative min-h-screen bg-slate-900 text-white pt-[env(safe-area-inset-top)]">
      <div className="aurora" />
      <div className="relative z-10 mx-auto max-w-5xl p-3 sm:p-6">

        <header className="sticky top-0 z-30 -mx-3 mb-6 border-b border-slate-800 bg-slate-900/85 px-3 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:border-slate-700 sm:px-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</h1>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => { sfx.click(); setDrawer('bell'); }} className="relative rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700" title="Ближайшие списания">
                🔔
                {bellCount > 0 && <span className="bell-badge absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{bellCount}</span>}
              </button>
              <button type="button" onClick={() => { setPrefs({ ...prefs, sound: !prefs.sound }); if (!prefs.sound) sfx.click(); }} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700" title={prefs.sound ? 'Выключить звук' : 'Включить звук'}>{prefs.sound ? '🔊' : '🔇'}</button>
              <button type="button" onClick={() => { setDrawer('compare'); if (!benchmark) loadBenchmark(); }} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">👥 Сравнение</button>
              <button type="button" onClick={() => setDrawer('achieve')} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">🏆 Достижения</button>
              <button type="button" onClick={() => setDrawer('settings')} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">⚙️ Настройки</button>
              <button type="button" onClick={handleLogout} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-red-900/50">Выйти</button>
            </div>
          </div>
          <nav className="mt-3 flex gap-1 overflow-x-auto border-t border-slate-800 pt-2">
            {[['overview', '🏠 Обзор'], ['calendar', '📅 Календарь'], ['analytics', '📈 Аналитика']].map(([k, label]) => (
              <button key={k} type="button" onClick={() => { sfx.click(); setView(k); }}
                className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${view === k ? 'bg-gradient-to-r from-blue-600/25 to-fuchsia-600/25 text-white ring-1 ring-fuchsia-500/50' : 'text-slate-400 hover:text-white'}`}>
                {label}
              </button>
            ))}
            <span className="ml-auto hidden items-center text-xs text-slate-600 sm:flex">«/» — поиск · Esc — закрыть</span>
          </nav>
        </header>

        {view === 'overview' && (
          <>
            <button type="button" onClick={() => setDrawer('ai')} className="ai-banner mb-6 block w-full rounded-2xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 p-4 text-center shadow-lg transition-transform hover:-translate-y-0.5 active:scale-[0.99] sm:p-6">
              <span className="text-xl font-bold sm:text-2xl">🤖 AI-аналитик: найти способы сэкономить</span>
              <span className="mt-1 block text-sm text-white/80">{subs.length ? `Рекомендаций: ${analysis.cards.length} · потенциал ≈ ${money(analysis.saving)}/мес` : 'Разберёт подписки и найдёт утечки денег'}</span>
            </button>

            {loadingCore ? (
              <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">{[1, 2, 3].map((i) => <div key={i} className="animate-pulse rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6"><div className="mb-3 h-3 w-20 rounded bg-slate-700" /><div className="h-8 w-24 rounded bg-slate-700" /></div>)}</div>
            ) : (
              <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                <div className="card-in rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
                  <div className="flex items-center justify-between text-xs text-slate-400 sm:text-sm"><span>В месяц</span>{month && month.tone !== 'flat' && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${month.tone === 'up' ? 'bg-red-900/40 text-red-300' : 'bg-green-900/40 text-green-300'}`}>{month.tone === 'up' ? '↑' : '↓'}{Math.abs(month.pct)}%</span>}</div>
                  <div className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl"><AnimatedNumber value={stats.monthly} format={money} /></div>
                </div>
                <div className="card-in rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6" style={{ animationDelay: '70ms' }}>
                  <div className="text-xs text-slate-400 sm:text-sm">В год</div>
                  <div className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl"><AnimatedNumber value={stats.yearly} format={money} /></div>
                </div>
                <div className="card-in rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6" style={{ animationDelay: '140ms' }}>
                  <div className="text-xs text-slate-400 sm:text-sm">Активных подписок</div>
                  <div className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl"><AnimatedNumber value={stats.count} format={(v) => String(Math.round(v))} /></div>
                </div>
              </div>
            )}

            {!loadingCore && upcoming.length > 0 && (
              <div className="mb-6 rounded-xl border border-slate-700 bg-slate-800/60 p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-bold text-white">⏳ Ближайшие списания</h3>
                  <button type="button" onClick={() => setDrawer('bell')} className="text-xs text-blue-400 hover:text-blue-300">все →</button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {upcoming.slice(0, 6).map((s) => (
                    <button key={s.id} type="button" onClick={() => openDetail(s.id)} className="flex min-w-[150px] shrink-0 items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-left transition-colors hover:border-fuchsia-500/60">
                      <ServiceLogo name={s.name} category={s.category} size={30} />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{s.name}</div>
                        <div className="text-xs tabular-nums text-slate-400">{money(s.price)}</div>
                        <div className={`mt-0.5 text-[11px] font-bold ${s.d <= 3 ? 'text-red-400' : 'text-amber-400'}`}>{s.d === 0 ? 'сегодня' : s.d === 1 ? 'завтра' : `через ${s.d} дн.`}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mb-6 rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
              <h3 className="mb-4 text-xl font-bold">📊 Расходы по категориям</h3>
              {loadingCore ? <div className="animate-pulse space-y-3"><div className="h-4 w-3/4 rounded bg-slate-700" /><div className="h-4 w-1/2 rounded bg-slate-700" /></div>
                : categoryTotals.length === 0 ? <p className="py-6 text-center text-slate-400">Добавьте подписки, чтобы увидеть график</p>
                : <Donut data={categoryTotals} total={catSum} m={money} />}
            </div>

            <div ref={formRef} className="mb-6 rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
              <h3 className="mb-4 text-xl font-bold">➕ Добавить подписку</h3>
              {subs.length === 0 && !loadingCore && (
                <div className="mb-4 flex flex-wrap gap-2">
                  {PRESETS.map((p) => (
                    <button key={p.name} type="button" onClick={() => applyPreset(p)} className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:border-blue-500 hover:text-white">
                      <ServiceLogo name={p.name} category={p.category} size={18} /> {p.name} · {p.price} ₽
                    </button>
                  ))}
                </div>
              )}
              <form onSubmit={addSubscription} className="space-y-4">
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Название (например, Netflix)" required className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} type="number" step="0.01" min="0" placeholder="Цена в ₽" required className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
                  <input value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} type="date" required className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white focus:border-blue-500 focus:outline-none" />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white focus:border-blue-500 focus:outline-none">{Object.entries(FREQ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white focus:border-blue-500 focus:outline-none">{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}</select>
                </div>
                <button type="submit" className="w-full rounded-lg bg-blue-600 px-8 py-3 font-semibold transition-transform hover:bg-blue-700 active:scale-[0.98] sm:w-auto">Добавить</button>
              </form>
            </div>

            <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-bold">📋 Мои подписки</h3>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setSelectMode((v) => !v); setSelected([]); }} className={`rounded-lg border px-3 py-1.5 text-sm ${selectMode ? 'border-blue-500 bg-blue-600/20 text-blue-300' : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-700'}`}>{selectMode ? '✓ Выбор' : '☐ Выбрать'}</button>
                  <button type="button" onClick={() => { loadCore(false); loadBenchmark(); showToast('Обновлено', 'success'); }} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">↻ Обновить</button>
                  <button type="button" onClick={exportCSV} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">📄 Excel</button>
                </div>
              </div>
              <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="🔍 Поиск по названию…  ( / )" className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
                <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"><option value="all">Все категории</option>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}</select>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"><option value="date">По дате списания</option><option value="price">По цене ↓</option><option value="name">По названию</option><option value="manual">Мой порядок (drag)</option></select>
              </div>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <select value={viewSel} onChange={(e) => applyView(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 focus:border-blue-500 focus:outline-none"><option value="">💾 Представления…</option>{views.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
                <button type="button" onClick={saveView} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">Сохранить вид</button>
                {viewSel && <button type="button" onClick={() => { setViews((p) => p.filter((v) => v.id !== viewSel)); setViewSel(''); }} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-red-300 hover:bg-red-900/40">Удалить вид</button>}
                {sortBy === 'manual' && <span className="text-xs text-slate-500">Перетащите строки или ▲▼</span>}
              </div>
              {selectMode && (
                <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-blue-600/40 bg-blue-900/15 p-3">
                  <span className="text-sm text-blue-200">Выбрано: {selected.length}</span>
                  <button type="button" onClick={() => setSelected(visibleSubs.map((s) => s.id))} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">Все видимые</button>
                  <button type="button" onClick={() => setSelected([])} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">Снять</button>
                  <button type="button" disabled={!selected.length} onClick={() => { removeSubs(subs.filter((s) => selected.includes(s.id))); setSelectMode(false); }} className="ml-auto rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40">🗑️ Удалить выбранные</button>
                </div>
              )}
              {loadingCore ? <div className="animate-pulse space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-lg bg-slate-700" />)}</div>
                : visibleSubs.length === 0 ? <p className="py-8 text-center text-slate-400">{subs.length === 0 ? 'Пока нет подписок. Добавьте первую!' : 'Ничего не найдено. Измените фильтр.'}</p>
                : (
                  <div className="space-y-3">
                    {visibleSubs.map((sub) => {
                      const d = daysUntil(subDate(sub));
                      const dt = subDate(sub);
                      return (
                        <div key={sub.id}
                          draggable={sortBy === 'manual' && !selectMode}
                          onDragStart={(e) => { setDragId(sub.id); e.dataTransfer.effectAllowed = 'move'; }}
                          onDragOver={(e) => { if (sortBy === 'manual') { e.preventDefault(); setDragOverId(sub.id); } }}
                          onDragLeave={() => setDragOverId((v) => (v === sub.id ? null : v))}
                          onDrop={(e) => { e.preventDefault(); reorder(dragId, sub.id); setDragId(null); setDragOverId(null); }}
                          onDragEnd={() => { setDragId(null); setDragOverId(null); }}
                          onClick={() => !selectMode && openDetail(sub.id)}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-slate-900/50 transition-colors hover:border-slate-500 ${dragOverId === sub.id ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-700/50'} ${dragId === sub.id ? 'opacity-50' : ''} ${prefs.compact ? 'p-2.5' : 'p-4'}`}>
                          <div className="flex min-w-0 items-center gap-3">
                            {selectMode && <input type="checkbox" checked={selected.includes(sub.id)} onClick={(e) => e.stopPropagation()} onChange={(e) => setSelected((p) => e.target.checked ? [...p, sub.id] : p.filter((id) => id !== sub.id))} className="h-4 w-4 shrink-0 accent-blue-600" />}
                            {sortBy === 'manual' && !selectMode && <span className="grip shrink-0 text-slate-500" onClick={(e) => e.stopPropagation()}>⠿</span>}
                            <ServiceLogo name={sub.name} category={sub.category} size={prefs.compact ? 28 : 36} />
                            <div className="min-w-0">
                              <div className="truncate font-semibold">{sub.name}</div>
                              <div className="truncate text-sm text-slate-400">
                                {money(sub.price)}
                                {dt ? ` • ${formatDate(dt)}` : ' • дата не задана'}
                                {` • ${catInfo(sub.category).emoji} ${catInfo(sub.category).label}`}
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {!dt && <span className="hidden rounded-full border border-amber-600/50 bg-amber-900/30 px-2 py-0.5 text-xs text-amber-300 sm:inline">нет даты</span>}
                            {d !== null && d >= 0 && d <= 7 && <span className="hidden rounded-full border border-red-600/50 bg-red-900/30 px-2 py-0.5 text-xs text-red-300 sm:inline">{d === 0 ? 'сегодня' : `${d} дн.`}</span>}
                            {sortBy === 'manual' && !selectMode && (<><button type="button" onClick={(e) => { e.stopPropagation(); moveManual(sub.id, -1); }} className="rounded p-1 text-slate-400 hover:text-white">▲</button><button type="button" onClick={(e) => { e.stopPropagation(); moveManual(sub.id, 1); }} className="rounded p-1 text-slate-400 hover:text-white">▼</button></>)}
                            {!selectMode && <button type="button" onClick={(e) => { e.stopPropagation(); removeSubs([sub]); }} className="p-2 text-red-400 hover:text-red-300">🗑️</button>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
            </div>
          </>
        )}

        {view === 'calendar' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-xl font-bold capitalize">📅 {monthLabel}</h3>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => { const d = new Date(calY, calM - 1, 1); setCalY(d.getFullYear()); setCalM(d.getMonth()); }} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm hover:bg-slate-700">‹</button>
                  <button type="button" onClick={() => { setCalY(today.getFullYear()); setCalM(today.getMonth()); }} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">Сегодня</button>
                  <button type="button" onClick={() => { const d = new Date(calY, calM + 1, 1); setCalY(d.getFullYear()); setCalM(d.getMonth()); }} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm hover:bg-slate-700">›</button>
                </div>
              </div>
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <span className="rounded-full border border-fuchsia-600/50 bg-fuchsia-900/25 px-3 py-1 text-sm font-semibold tabular-nums text-fuchsia-200">Списаний за месяц: {money(calTotal)}</span>
                {calLegend.map(([k, v]) => <span key={k} className="flex items-center gap-1.5 text-xs text-slate-400"><span className="h-2.5 w-2.5 rounded-full" style={{ background: catInfo(k).color }} />{catInfo(k).label} · {money(v)}</span>)}
              </div>
              {subs.length === 0 ? (
                <p className="py-10 text-center text-slate-400">Добавьте подписки — календарь покажет, в какие дни уходят деньги.</p>
              ) : (
                <div className="overflow-x-auto">
                  <div className="grid min-w-[560px] grid-cols-7 gap-1.5">
                    {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((w) => <div key={w} className="pb-1 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">{w}</div>)}
                    {calCells.map((c, i) => {
                      const isToday = c.in && calY === today.getFullYear() && calM === today.getMonth() && c.d === today.getDate();
                      return (
                        <button key={i} type="button" disabled={!c.in || !c.items?.length}
                          onClick={() => { setDaySel({ y: calY, m: calM, d: c.d }); setDrawer('day'); }}
                          className={`cal-cell relative flex min-h-[74px] flex-col rounded-lg border p-1.5 text-left transition-colors ${!c.in ? 'border-transparent bg-slate-900/30 text-slate-700' : c.items?.length ? 'border-slate-600 bg-slate-900/80 hover:border-fuchsia-500/70' : 'border-slate-800 bg-slate-900/50 text-slate-500'} ${isToday ? 'cal-today' : ''}`}>
                          <span className={`text-xs font-semibold ${isToday ? 'text-fuchsia-300' : ''}`}>{c.d}</span>
                          {c.in && c.items?.length > 0 && (
                            <>
                              <span className="mt-1 flex flex-wrap gap-0.5">
                                {c.items.slice(0, 3).map((s) => <ServiceLogo key={s.id} name={s.name} category={s.category} size={16} />)}
                                {c.items.length > 3 && <span className="text-[10px] text-slate-400">+{c.items.length - 3}</span>}
                              </span>
                              <span className="mt-auto text-[11px] font-bold tabular-nums text-red-300">−{fmt.format(c.sum)} ₽</span>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 text-sm text-slate-400 sm:p-5">
              💡 Календарь прогнозирует списания по периодичности: ежемесячные — каждый месяц, еженедельные — каждые 7 дней, годовые — в месяц привязки. Нажмите на день с платежами, чтобы открыть детали и перенести списание после оплаты.
            </div>
          </div>
        )}

        {view === 'analytics' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
              <h3 className="mb-1 text-xl font-bold">📈 Прогноз на 12 месяцев</h3>
              <p className="mb-4 text-sm text-slate-400">Сколько уйдёт по месяцам, если ничего не менять. Наведите на столбец.</p>
              {subs.length === 0 ? <p className="py-8 text-center text-slate-400">Нет данных для прогноза.</p> : <Bars months={projection} m={money} />}
            </div>

            <div className="rounded-xl border border-fuchsia-600/40 bg-gradient-to-br from-slate-800 to-slate-900 p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-bold">🧮 Симулятор экономии</h3>
                <span className="text-xs text-slate-500">ничего не удаляется — только расчёт</span>
              </div>
              {subs.length === 0 ? <p className="py-6 text-center text-slate-400">Добавьте подписки, чтобы играть со сценариями.</p> : (
                <>
                  <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block text-sm text-slate-300">
                      Горизонт: <b className="tabular-nums text-white">{horizon} мес.</b>
                      <input type="range" min="3" max="24" step="1" value={horizon} onChange={(e) => setHorizon(Number(e.target.value))} className="sz-range mt-2 w-full" />
                    </label>
                    <label className="block text-sm text-slate-300">Категория
                      <select value={simCat} onChange={(e) => setSimCat(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"><option value="all">Все</option>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}</select>
                    </label>
                    <label className="block text-sm text-slate-300">Сортировка
                      <select value={simSort} onChange={(e) => setSimSort(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"><option value="price">По цене ↓</option><option value="name">По названию</option></select>
                    </label>
                  </div>
                  <div className="mb-4 flex flex-wrap gap-2">
                    <button type="button" onClick={() => { setExcluded([]); sfx.click(); }} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700">↺ Сброс</button>
                    <button type="button" onClick={() => { setExcluded(subs.filter((s) => s.category === 'streaming').map((s) => s.id)); sfx.click(); }} className="rounded-lg border border-pink-600/50 bg-pink-900/20 px-3 py-1.5 text-sm text-pink-200 hover:bg-pink-900/40">🍿 Без стримингов</button>
                    <button type="button" onClick={() => { setExcluded(subs.filter((s) => !['telecom', 'cloud'].includes(s.category)).map((s) => s.id)); sfx.click(); }} className="rounded-lg border border-cyan-600/50 bg-cyan-900/20 px-3 py-1.5 text-sm text-cyan-200 hover:bg-cyan-900/40">📡 Только связь и облако</button>
                    <button type="button" onClick={copyScenario} className="ml-auto rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700">📋 Скопировать итог</button>
                  </div>
                  <div className="mb-5 flex flex-wrap gap-2">
                    {simList.map((s) => {
                      const off = excluded.includes(s.id);
                      return (
                        <button key={s.id} type="button" onClick={() => { sfx.click(); setExcluded((p) => off ? p.filter((id) => id !== s.id) : [...p, s.id]); }}
                          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-all ${off ? 'border-red-600/60 bg-red-900/25 text-red-300 line-through opacity-70' : 'border-slate-600 bg-slate-900 text-slate-200 hover:border-fuchsia-500/60'}`}>
                          <ServiceLogo name={s.name} category={s.category} size={18} /> {s.name} · {fmt.format(Math.round(monthlyEq(s)))} ₽/мес
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
                      <div className="text-xs text-slate-400">Останется в месяц</div>
                      <div className="mt-1 text-2xl font-bold tabular-nums text-white"><AnimatedNumber value={simMonthly} format={money} /></div>
                      <div className="text-xs text-slate-500">было {money(totalMonthly)}</div>
                    </div>
                    <div className="rounded-xl border border-green-600/50 bg-green-900/15 p-4">
                      <div className="text-xs text-slate-400">Экономия за {horizon} мес.</div>
                      <div className="mt-1 text-2xl font-bold tabular-nums text-green-400"><AnimatedNumber value={simSavings} format={money} /></div>
                      <div className="text-xs text-slate-500">≈ {money(simSavings / horizon)}/мес</div>
                    </div>
                    <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
                      <div className="text-xs text-slate-400">Отключено в сценарии</div>
                      <div className="mt-1 text-2xl font-bold tabular-nums text-fuchsia-300">{excluded.length}</div>
                      <div className="text-xs text-slate-500">из {subs.length} подписок</div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
              <h3 className="mb-4 text-xl font-bold">🏷️ Самые дорогие подписки</h3>
              {subs.length === 0 ? <p className="py-6 text-center text-slate-400">Пока пусто.</p> : (
                <div className="space-y-3">
                  {[...subs].sort((a, b) => monthlyEq(b) - monthlyEq(a)).slice(0, 5).map((s) => (
                    <button key={s.id} type="button" onClick={() => openDetail(s.id)} className="block w-full text-left">
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 text-slate-200"><ServiceLogo name={s.name} category={s.category} size={22} />{s.name}</span>
                        <span className="tabular-nums text-slate-300">{money(monthlyEq(s))}/мес · {totalMonthly ? Math.round((monthlyEq(s) / totalMonthly) * 100) : 0}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-700"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${totalMonthly ? (monthlyEq(s) / totalMonthly) * 100 : 0}%`, background: catInfo(s.category).color }} /></div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <p className="mt-6 pb-4 text-center text-xs text-slate-600">SubZero • данные обновляются в фоне</p>
      </div>

      <Drawer open={drawer === 'bell'} onClose={() => setDrawer(null)} title="🔔 Ближайшие списания">
        {upcoming.length === 0 ? <p className="text-slate-400">В ближайшие 14 дней списаний нет. Спокойно 🌿</p> : (
          <div className="space-y-3">
            {upcoming.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800 p-3">
                <button type="button" onClick={() => openDetail(s.id)} className="flex min-w-0 items-center gap-3 text-left">
                  <ServiceLogo name={s.name} category={s.category} size={34} />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{s.name}</div>
                    <div className="text-xs text-slate-400">{formatDate(subDate(s))} · {money(s.price)}</div>
                  </div>
                </button>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${s.d <= 3 ? 'bg-red-900/40 text-red-300' : 'bg-amber-900/40 text-amber-300'}`}>{s.d === 0 ? 'сегодня' : s.d === 1 ? 'завтра' : `${s.d} дн.`}</span>
                  <button type="button" onClick={() => { localStorage.setItem('subzero_rolled', '1'); rollover(s); }} className="rounded-lg border border-green-600/50 bg-green-900/20 px-2.5 py-1 text-xs font-semibold text-green-300 hover:bg-green-900/40">Оплачено ✓</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Drawer>

      <Drawer open={drawer === 'day' && !!daySel} onClose={() => setDrawer(null)} title={`📅 ${daySel ? `${pad(daySel.d)}.${pad(daySel.m + 1)}.${daySel.y}` : ''}`}>
        {daySel && (() => {
          const items = subs.filter((s) => occurrences(s, daySel.y, daySel.m).includes(daySel.d));
          const sum = items.reduce((a, s) => a + (s.price || 0), 0);
          return (
            <>
              <div className="rounded-xl border border-red-600/40 bg-red-900/15 p-4">
                <div className="text-xs text-slate-400">Уйдёт в этот день</div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-red-300">{money(sum)}</div>
              </div>
              <div className="space-y-3">
                {items.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800 p-3">
                    <button type="button" onClick={() => openDetail(s.id)} className="flex min-w-0 items-center gap-3 text-left">
                      <ServiceLogo name={s.name} category={s.category} size={32} />
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{s.name}</div>
                        <div className="text-xs text-slate-400">{FREQ[s.frequency] || s.frequency} · {money(s.price)}</div>
                      </div>
                    </button>
                    {iso(new Date(daySel.y, daySel.m, daySel.d)) === subDate(s) && (
                      <button type="button" onClick={() => { localStorage.setItem('subzero_rolled', '1'); rollover(s); setDrawer(null); }} className="shrink-0 rounded-lg border border-green-600/50 bg-green-900/20 px-2.5 py-1 text-xs font-semibold text-green-300 hover:bg-green-900/40">Оплачено ✓</button>
                    )}
                  </div>
                ))}
              </div>
            </>
          );
        })()}
      </Drawer>

      <Drawer open={drawer === 'ai'} onClose={() => setDrawer(null)} title="🤖 AI-аналитик">
        {subs.length === 0 ? <p className="text-slate-400">Добавьте подписки — аналитик найдёт дубликаты и способы сэкономить.</p> : (
          <>
            <div className="flex items-center gap-4 rounded-xl border border-slate-700 bg-slate-800 p-4">
              <Ring value={analysis.score} label="здоровье" />
              <div>
                <div className="text-xs text-slate-400">Потенциал экономии</div>
                <div className="text-3xl font-bold tabular-nums text-green-400">{money(analysis.saving)}</div>
                <div className="text-xs text-slate-500">в месяц, оценка</div>
              </div>
            </div>
            <div className="space-y-3">
              {analysis.cards.map((c, i) => (
                <div key={i} className={`card-in rounded-xl border p-4 ${toneCls[c.tone]}`} style={{ animationDelay: `${i * 80}ms` }}>
                  <div className="flex items-start gap-3">
                    <div className="text-2xl">{c.icon}</div>
                    <div>
                      <div className="font-semibold text-white">{c.title}</div>
                      <p className="mt-1 text-sm leading-relaxed text-slate-300">{c.body}</p>
                      {c.saving ? <div className="mt-2 text-sm font-semibold text-green-400">≈ {money(c.saving)}/мес</div> : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => { setDrawer(null); setView('analytics'); }} className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-fuchsia-600 py-2.5 font-semibold text-white hover:brightness-110">🧮 Открыть симулятор экономии</button>
          </>
        )}
      </Drawer>

      <Drawer open={drawer === 'compare'} onClose={() => setDrawer(null)} title="👥 Сравнение">
        <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-200">Вы и другие пользователи</div>
            <button type="button" onClick={loadBenchmark} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700">↻</button>
          </div>
          {benchLoading ? <div className="animate-pulse space-y-3"><div className="h-16 rounded-lg bg-slate-700" /><div className="h-6 w-2/3 rounded bg-slate-700" /><div className="h-3 rounded-full bg-slate-700" /></div>
            : bench ? (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-blue-600/40 bg-blue-900/15 p-3"><div className="text-[11px] text-slate-400">Вы / мес</div><div className="mt-1 text-lg font-bold tabular-nums text-white">{money(bench.you)}</div><div className="text-[11px] text-slate-500">{bench.youCount} подписок</div></div>
                  <div className="rounded-lg border border-slate-700 bg-slate-900/60 p-3"><div className="text-[11px] text-slate-400">Среднее</div><div className="mt-1 text-lg font-bold tabular-nums text-slate-200">{bench.avg !== null ? money(bench.avg) : '—'}</div><div className="text-[11px] text-slate-500">{bench.avgCount !== null ? `${bench.avgCount.toFixed(1)} подписок` : ''}</div></div>
                  <div className="rounded-lg border border-slate-700 bg-slate-900/60 p-3"><div className="text-[11px] text-slate-400">Медиана</div><div className="mt-1 text-lg font-bold tabular-nums text-slate-200">{bench.median !== null ? money(bench.median) : '—'}</div><div className="text-[11px] text-slate-500">{bench.medCount !== null ? `${bench.medCount} подписок` : ''}</div></div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {dAvg !== null && <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${dAvg <= 0 ? 'border-green-600/50 bg-green-900/25 text-green-300' : 'border-red-600/50 bg-red-900/25 text-red-300'}`}>{dAvg <= 0 ? `На ${Math.abs(dAvg)}% ниже среднего` : `На ${dAvg}% выше среднего`}</span>}
                  {dMed !== null && <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${dMed <= 0 ? 'border-green-600/50 bg-green-900/25 text-green-300' : 'border-amber-600/50 bg-amber-900/25 text-amber-300'}`}>{dMed <= 0 ? `На ${Math.abs(dMed)}% ниже медианы` : `В ${Math.max(1, Math.round(bench.you / bench.median))}× выше медианы`}</span>}
                </div>
                {pctPos !== null && (
                  <div className="mt-5">
                    <div className="mb-1 flex justify-between text-xs text-slate-400"><span>Дешевле всех</span><span>Дороже всех</span></div>
                    <div className="relative h-3 rounded-full bg-gradient-to-r from-green-500 via-amber-400 to-red-500">
                      <div className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-white shadow transition-all duration-700" style={{ left: `${pctPos}%` }} />
                    </div>
                    <div className="mt-2 text-sm text-slate-300">{bench.percentile >= 50 ? <>Вы тратите больше, чем <b className="text-white">{Math.round(bench.percentile)}%</b> участников</> : <>Вы тратите меньше, чем <b className="text-white">{Math.round(100 - bench.percentile)}%</b> участников</>}</div>
                  </div>
                )}
                {rangeSpan && (
                  <div className="mt-5">
                    <div className="mb-1 text-xs text-slate-400">Типичный диапазон сообщества (25–75 перцентиль)</div>
                    <div className="relative h-3 rounded-full bg-slate-700">
                      <div className="absolute inset-y-0 left-0 right-0 rounded-full bg-gradient-to-r from-blue-600/40 to-fuchsia-600/40" />
                      <div className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-slate-300/70" style={{ left: `${medPos}%` }} />
                      <div className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-gradient-to-br from-blue-400 to-fuchsia-500 shadow" style={{ left: `${youPos}%` }} />
                    </div>
                    <div className="mt-1 flex justify-between text-[11px] tabular-nums text-slate-500"><span>{money(bench.p25)}</span><span>медиана {money(bench.median)}</span><span>{money(bench.p75)}</span></div>
                  </div>
                )}
                <div className="mt-4 text-xs text-slate-500">{bench.users !== null ? `В сравнении ${fmt.format(bench.users)} участников.` : ''}{bench.users !== null && bench.users < 10 ? ' Цифры ориентировочные — сообщество ещё растёт.' : ''}</div>
              </>
            ) : (
              <div className="text-sm text-slate-400">
                Данные сообщества пока недоступны.
                <button type="button" onClick={loadBenchmark} className="ml-2 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700">Повторить</button>
                {benchDebug && <details className="mt-3"><summary className="cursor-pointer text-xs text-slate-500">Технические детали</summary><pre className="mt-2 whitespace-pre-wrap overflow-x-auto rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs text-slate-300">{`HTTP ${String(benchDebug.status)}\n` + (typeof benchDebug.body === 'string' ? benchDebug.body : JSON.stringify(benchDebug.body, null, 2))}</pre></details>}
              </div>
            )}
        </div>
        {month && (
          <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">
            <div className="text-sm text-slate-400">Прошлый → текущий месяц</div>
            <div className="mt-1 text-xl font-bold tabular-nums">{money(month.prev)} → {money(month.curr)}</div>
            {month.tone === 'flat' ? <div className="mt-1 font-bold text-slate-400">→ без изменений</div> : <div className={`mt-1 font-bold ${month.tone === 'up' ? 'text-red-400' : 'text-green-400'}`}>{month.tone === 'up' ? '↑' : '↓'} {Math.abs(month.pct)}%</div>}
          </div>
        )}
      </Drawer>

      <Drawer open={drawer === 'achieve'} onClose={() => setDrawer(null)} title="🏆 Достижения">
        <div className="flex items-center gap-4 rounded-xl border border-amber-600/40 bg-amber-900/15 p-4">
          <Ring value={(unlockedCount / Math.max(1, achievementList.length)) * 100} label="уровень" />
          <div>
            <div className="font-semibold text-white">{unlockedCount} из {achievementList.length} открыто</div>
            <div className="text-sm text-slate-400">Достижения открываются за реальные действия с подписками.</div>
          </div>
        </div>
        <div className="space-y-3">
          {achievementList.map((a, i) => (
            <div key={i} className={`card-in flex items-center gap-3 rounded-xl border p-4 ${a.unlocked ? 'border-amber-600/50 bg-amber-900/20' : 'border-slate-700 bg-slate-800/50 opacity-60'}`} style={{ animationDelay: `${i * 60}ms` }}>
              <div className="text-2xl">{a.icon}</div>
              <div><div className="font-semibold">{a.title} {a.unlocked && '✅'}</div><div className="text-sm text-slate-400">{a.desc}</div></div>
            </div>
          ))}
        </div>
      </Drawer>

      <Drawer open={drawer === 'settings'} onClose={() => setDrawer(null)} title="⚙️ Настройки">
        <Toggle checked={prefs.compact} onChange={(v) => setPrefs({ ...prefs, compact: v })} label="Компактный список" />
        <Toggle checked={prefs.privacy} onChange={(v) => setPrefs({ ...prefs, privacy: v })} label="Скрывать суммы (приватность)" />
        <Toggle checked={prefs.sound} onChange={(v) => setPrefs({ ...prefs, sound: v })} label="Звуки интерфейса" />
        <label className="block text-sm text-slate-300">Категория по умолчанию
          <select value={prefs.defaultCat} onChange={(e) => { setPrefs({ ...prefs, defaultCat: e.target.value }); setForm((f) => ({ ...f, category: e.target.value })); }} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white">{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}</select>
        </label>
        <label className="block text-sm text-slate-300">Сортировка по умолчанию
          <select value={prefs.defaultSort} onChange={(e) => { setPrefs({ ...prefs, defaultSort: e.target.value }); setSortBy(e.target.value); }} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"><option value="date">По дате списания</option><option value="price">По цене ↓</option><option value="name">По названию</option><option value="manual">Мой порядок</option></select>
        </label>
        <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
          <div className="mb-2 text-sm font-semibold text-slate-200">💾 Резервная копия</div>
          <div className="flex gap-2">
            <button type="button" onClick={exportJSON} className="flex-1 rounded-lg border border-slate-600 bg-slate-800 py-2 text-sm hover:bg-slate-700">⬇ Скачать JSON</button>
            <button type="button" onClick={() => fileRef.current?.click()} className="flex-1 rounded-lg border border-slate-600 bg-slate-800 py-2 text-sm hover:bg-slate-700">⬆ Импорт JSON</button>
            <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={importJSON} />
          </div>
          <p className="mt-2 text-xs text-slate-500">Импорт добавляет только новые подписки, существующие не трогает.</p>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
          <div className="mb-2 text-sm font-semibold text-slate-200">🔔 Telegram-напоминания</div>
          <div className="flex gap-2">
            <input value={chatId} onChange={(e) => setChatId(e.target.value)} placeholder="Chat ID (от @userinfobot)" className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
            <button type="button" disabled={chatBusy} onClick={saveChatId} className="shrink-0 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{chatBusy ? '…' : 'Сохранить'}</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Напоминания о списаниях приходят за день до оплаты.</p>
        </div>
        <button type="button" onClick={() => { localStorage.removeItem(CACHE_KEY); loadCore(true); showToast('Кэш очищен', 'success'); }} className="w-full rounded-lg border border-slate-700 bg-slate-800 py-2.5 text-sm hover:bg-slate-700">🧹 Очистить кэш и обновить</button>
        <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-3 text-sm text-slate-400">Аккаунт: <span className="text-slate-200">{user.email}</span></div>
        <button type="button" onClick={handleLogout} className="w-full rounded-lg bg-red-900/50 py-2.5 text-sm text-red-300 hover:bg-red-900/70">Выйти из аккаунта</button>
      </Drawer>

      <Drawer open={drawer === 'detail' && !!detailSub} onClose={() => { setDrawer(null); setEditing(false); }} title="Подписка">
        {detailSub && (
          <>
            <div className="flex items-center gap-4">
              <ServiceLogo name={detailSub.name} category={detailSub.category} size={56} />
              <div className="min-w-0">
                <div className="truncate text-xl font-bold">{detailSub.name}</div>
                <div className="text-sm text-slate-400">{catInfo(detailSub.category).emoji} {catInfo(detailSub.category).label} · {FREQ[detailSub.frequency] || detailSub.frequency}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-700 bg-slate-800 p-4"><div className="text-xs text-slate-400">Платёж</div><div className="mt-1 text-2xl font-bold tabular-nums">{money(detailSub.price)}</div></div>
              <div className="rounded-xl border border-slate-700 bg-slate-800 p-4"><div className="text-xs text-slate-400">В год</div><div className="mt-1 text-2xl font-bold tabular-nums">{money(monthlyEq(detailSub) * 12)}</div></div>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">
              <div className="text-xs text-slate-400">Следующее списание</div>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className="text-lg font-semibold">{formatDate(subDate(detailSub)) || '—'}</span>
                {(() => { const d = daysUntil(subDate(detailSub)); return d !== null && d >= 0 ? <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${d <= 3 ? 'border border-red-600/50 bg-red-900/30 text-red-300' : 'border border-slate-600 bg-slate-700/50 text-slate-300'}`}>{d === 0 ? 'сегодня' : `через ${d} дн.`}</span> : null; })()}
                <button type="button" onClick={() => { localStorage.setItem('subzero_rolled', '1'); rollover(detailSub); }} className="ml-auto rounded-lg border border-green-600/50 bg-green-900/20 px-3 py-1.5 text-xs font-semibold text-green-300 hover:bg-green-900/40">Оплачено ✓ перенести</button>
              </div>
              {!subDate(detailSub) && <p className="mt-2 text-xs text-amber-300">Дата не задана — нажмите «Редактировать» и выберите дату списания.</p>}
            </div>
            {editing && editForm ? (
              <form onSubmit={saveEdit} className="space-y-3 rounded-xl border border-blue-600/40 bg-blue-900/10 p-4">
                <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none" />
                <div className="grid grid-cols-2 gap-3">
                  <input value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: e.target.value })} type="number" step="0.01" min="0" required className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none" />
                  <input value={editForm.date} onChange={(e) => setEditForm({ ...editForm, date: e.target.value })} type="date" required className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select value={editForm.frequency} onChange={(e) => setEditForm({ ...editForm, frequency: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white">{Object.entries(FREQ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  <select value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white">{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}</select>
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="flex-1 rounded-lg bg-blue-600 py-2 font-semibold text-white hover:bg-blue-700">Сохранить</button>
                  <button type="button" onClick={() => setEditing(false)} className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300 hover:bg-slate-700">Отмена</button>
                </div>
              </form>
            ) : (
              <div className="flex gap-2">
                <button type="button" onClick={startEdit} className="flex-1 rounded-lg bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700">✏️ Редактировать</button>
                <button type="button" onClick={() => { removeSubs([detailSub]); setDrawer(null); }} className="rounded-lg bg-red-900/50 px-4 py-2.5 text-red-300 hover:bg-red-900/70">🗑️</button>
              </div>
            )}
          </>
        )}
      </Drawer>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]">
          <div className={`toast-in flex items-center gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur ${toast.type === 'error' ? 'border-red-700 bg-red-900/80 text-red-200' : toast.type === 'success' ? 'border-green-700 bg-green-900/80 text-green-200' : 'border-slate-600 bg-slate-800/90 text-slate-200'}`}>
            <span className="text-sm">{toast.msg}</span>
            {toast.action && <button type="button" onClick={() => { toast.action(); setToast(null); }} className="rounded-lg bg-blue-600 px-3 py-1 text-sm font-semibold text-white hover:bg-blue-700">Вернуть</button>}
          </div>
        </div>
      )}
    </div>
  );
}