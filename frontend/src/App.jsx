import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://ivflfxkjtrbfentjlkrb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_2NmqWTTFtqpN3H1Ds2DnsQ_BUWAf3NY';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const API = 'https://subzero-backend-2syw.onrender.com/api';
const ROOT = 'https://subzero-backend-2syw.onrender.com';
const SITE = 'https://krovavich.github.io/subzero/';
const CACHE_KEY = 'subzero_cache_v2';
const PREFS_KEY = 'subzero_prefs_v2';
const fmt = new Intl.NumberFormat('ru-RU');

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

const formatDate = (s) => { if (!s) return ''; const d = new Date(s); if (isNaN(d)) return ''; return `${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`; };
const daysUntil = (s) => { if (!s) return null; const d = new Date(s); const n = new Date(); d.setHours(0,0,0,0); n.setHours(0,0,0,0); return Math.round((d-n)/86400000); };
const readJSON = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fb; } catch { return fb; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const readCache = () => readJSON(CACHE_KEY, null);
const writeCache = (d) => writeJSON(CACHE_KEY, { ...d, ts: Date.now() });
const readPrefs = () => ({ compact: false, privacy: false, defaultCat: 'other', defaultSort: 'date', ...readJSON(PREFS_KEY, {}) });
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
const pick = (o, keys) => { for (const k of keys) { const v = num(o?.[k]); if (v !== null) return v; } return null; };

const DOMAINS = { 'netflix':'netflix.com','youtube':'youtube.com','spotify':'spotify.com','apple':'apple.com','icloud':'icloud.com','яндекс':'yandex.ru','yandex':'yandex.ru','кинопоиск':'kinopoisk.ru','okko':'okko.tv','иви':'ivi.ru','ivi':'ivi.ru','premier':'premier.one','start':'start.ru','мтс':'mts.ru','mts':'mts.ru','мегафон':'megafon.ru','билайн':'beeline.ru','tele2':'tele2.ru','ростелеком':'rt.ru','триколор':'tricolor.tv','notion':'notion.so','figma':'figma.com','adobe':'adobe.com','microsoft':'microsoft.com','github':'github.com','chatgpt':'openai.com','openai':'openai.com','canva':'canva.com','zoom':'zoom.us','dropbox':'dropbox.com','google':'google.com','amazon':'amazon.com','disney':'disneyplus.com','twitch':'twitch.tv','patreon':'patreon.com','duolingo':'duolingo.com','coursera':'coursera.org','udemy':'udemy.com','deezer':'deezer.com','mail':'mail.ru' };
const DKEYS = Object.keys(DOMAINS).sort((a,b)=>b.length-a.length);
const logoDomain = (name) => { const n=(name||'').toLowerCase().trim(); if(!n) return null; if(DOMAINS[n]) return DOMAINS[n]; if(/^[a-z0-9-]+\.[a-z]{2,}$/.test(n)) return n; for(const k of DKEYS) if(n.includes(k)) return DOMAINS[k]; return null; };

function ServiceLogo({ name, category, size = 36 }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [name]);
  const domain = logoDomain(name); const info = catInfo(category);
  if (domain && !failed) return <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} className="shrink-0 rounded-lg bg-white/90 object-contain p-1" style={{ width: size, height: size }} />;
  return <div className="flex shrink-0 items-center justify-center rounded-lg font-bold text-white" style={{ width: size, height: size, background: `linear-gradient(135deg, ${info.color}, #1e293b)`, fontSize: size*0.42 }}>{(name||'?')[0].toUpperCase()}</div>;
}

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3 text-sm hover:border-slate-500">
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
      <aside className="absolute right-0 top-0 h-full w-full sm:w-[440px] overflow-y-auto border-l border-slate-700 bg-slate-900 shadow-2xl pt-[env(safe-area-inset-top)]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-700 bg-slate-900/90 px-5 py-4 backdrop-blur">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">✕</button>
        </div>
        <div className="space-y-5 p-5">{children}</div>
      </aside>
    </div>
  );
}

function buildAnalysis(subs, m) {
  const cards = []; let saving = 0; let score = 100;
  const total = subs.reduce((a,s)=>a+monthlyEq(s),0);
  const groups = {}; subs.forEach(s=>{ const k=(s.name||'').toLowerCase().trim(); (groups[k]=groups[k]||[]).push(s); });
  Object.values(groups).filter(g=>g.length>1).forEach(g=>{ const cheap=[...g].sort((a,b)=>(a.price||0)-(b.price||0))[0]; const est=monthlyEq(cheap); saving+=est; score-=15;
    cards.push({ icon:'👯', tone:'warn', title:`Дубликат: ${g[0].name}`, body:`У вас ${g.length} записи «${g[0].name}». Если это один сервис — оставьте одну и верните до ${m(est)}/мес.`, saving:est }); });
  const stream = subs.filter(s=>s.category==='streaming');
  if (stream.length>=2){ const cheap=[...stream].sort((a,b)=>monthlyEq(a)-monthlyEq(b))[0]; const est=monthlyEq(cheap); saving+=est; score-=10;
    cards.push({ icon:'🍿', tone:'warn', title:`${stream.length} стриминга сразу`, body:`Смотрят обычно один за раз. Ротация «месяц через месяц» экономит ≈ ${m(est)}/мес на самом дешёвом (${cheap.name}).`, saving:est }); }
  [...subs].filter(s=>s.frequency!=='yearly').sort((a,b)=>monthlyEq(b)-monthlyEq(a)).slice(0,2).forEach(s=>{ const est=Math.round(monthlyEq(s)*12*0.17); if(est<100) return; saving+=est/12; score-=4;
    cards.push({ icon:'📅', tone:'info', title:`Годовой тариф ${s.name}`, body:`Сейчас ${m(monthlyEq(s))}/мес. Годовая оплата обычно дешевле на 15–20% — это ≈ ${m(est)}/год.`, saving:est/12 }); });
  const soon = subs.map(s=>({ ...s, d:daysUntil(s.next_billing_date) })).filter(s=>s.d!==null&&s.d>=0&&s.d<=7).sort((a,b)=>a.d-b.d);
  if (soon.length){ const t=soon.reduce((a,s)=>a+(s.price||0),0);
    cards.push({ icon:'⏰', tone:'danger', title:`Списания за 7 дней: ${m(t)}`, body: soon.map(s=>`${s.name} — ${formatDate(s.next_billing_date)} (${s.d===0?'сегодня':s.d+' дн.'})`).join(' · ') }); }
  if (!cards.length && subs.length) cards.push({ icon:'✅', tone:'good', title:'Явных утечек нет', body:`${subs.length} подписок, ${m(total)}/мес. Дубликатов и перекосов не найдено.` });
  return { cards, saving: Math.round(saving), score: Math.max(35, Math.min(100, score)) };
}

export default function App() {
  const cached = readCache();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [subs, setSubs] = useState(cached?.subs || []);
  const [stats, setStats] = useState(cached?.stats || { monthly:0, yearly:0, count:0 });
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
  const [query, setQuery] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [sortBy, setSortBy] = useState(readPrefs().defaultSort);
  const [drawer, setDrawer] = useState(null);
  const [chatId, setChatId] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [form, setForm] = useState({ name:'', price:'', date:'', frequency:'monthly', category:readPrefs().defaultCat });
  const deleteTimers = useRef(new Map());
  const toastTimer = useRef(null);

  const money = (n) => prefs.privacy ? '•••• ₽' : `${fmt.format(Math.round(n||0))} ₽`;
  const showToast = (msg, type='info', action=null) => { clearTimeout(toastTimer.current); setToast({ msg, type, action }); toastTimer.current = setTimeout(()=>setToast(null), 6000); };

  useEffect(() => { fetch(`${ROOT}/`, { cache:'no-store' }).catch(()=>{}); }, []);
  useEffect(() => {
    supabase.auth.getSession().then(({ data:{ session } }) => { setUser(session?.user ?? null); setAuthChecked(true); });
    const { data:{ subscription } } = supabase.auth.onAuthStateChange((ev, session) => { if (ev==='PASSWORD_RECOVERY') setMode('recovery'); setUser(session?.user ?? null); setAuthChecked(true); });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => { writeJSON(PREFS_KEY, prefs); }, [prefs]);
  useEffect(() => { if (profile) setChatId(String(profile.telegram_chat_id ?? profile.chat_id ?? '')); }, [profile]);
  useEffect(() => () => { deleteTimers.current.forEach(clearTimeout); clearTimeout(toastTimer.current); }, []);

  const getAuthHeaders = async () => { const { data:{ session } } = await supabase.auth.getSession(); return { 'Content-Type':'application/json', Authorization:`Bearer ${session?.access_token}` }; };

  const loadCore = async (skeleton=false) => {
    if (skeleton) setLoadingCore(true);
    try {
      const headers = await getAuthHeaders();
      const [rS, rSt, rC] = await Promise.all([ fetch(`${API}/subscriptions`,{headers}), fetch(`${API}/stats`,{headers}), fetch(`${API}/monthly-comparison`,{headers}) ]);
      const s = await rS.json(); const st = await rSt.json(); const c = await rC.json();
      const ns = Array.isArray(s)?s:[]; const nst = st||{monthly:0,yearly:0,count:0};
      setSubs(ns); setStats(nst); setComparison(c); writeCache({ subs:ns, stats:nst, comparison:c });
    } catch { if (!readCache()) showToast('Не удалось загрузить данные','error'); }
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
    } catch (e) { setBenchDebug({ status: 'network error', body: String(e) }); }
    finally { setBenchLoading(false); }
  };
  const loadSecondary = async () => {
    try { const h = await getAuthHeaders(); const [rA, rP] = await Promise.allSettled([ fetch(`${API}/achievements`,{headers:h}), fetch(`${API}/profile`,{headers:h}) ]);
      if (rA.status==='fulfilled' && rA.value.ok){ const a = await rA.value.json(); if (Array.isArray(a)) setAchievements(a); }
      if (rP.status==='fulfilled' && rP.value.ok) setProfile(await rP.value.json());
    } catch {}
    loadBenchmark();
  };
  useEffect(() => { if (!user) return; loadCore(!cached); const idle = window.requestIdleCallback || ((fn)=>setTimeout(fn,400)); idle(()=>loadSecondary()); /* eslint-disable-next-line */ }, [user]);

  const ruAuthError = (msg) => { if (/invalid login credentials/i.test(msg)) return 'Неверная почта или пароль'; if (/already registered|already exists/i.test(msg)) return 'Почта уже зарегистрирована — войдите или восстановите пароль'; if (/password/i.test(msg)&&/short|least/i.test(msg)) return 'Пароль не короче 6 символов'; return msg; };
  const submitAuth = async (e) => {
    e.preventDefault(); setAuthError(''); setAuthInfo(''); setAuthBusy(true); localStorage.setItem('subzero_email', email);
    try {
      if (mode==='login'){ const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) setAuthError(ruAuthError(error.message)); }
      else if (mode==='signup'){ if (password.length<6){ setAuthError('Пароль не короче 6 символов'); return; } const { data, error } = await supabase.auth.signUp({ email, password }); if (error) setAuthError(ruAuthError(error.message)); else if (!data.session) setAuthInfo('Письмо с подтверждением отправлено. Подтвердите и войдите.'); }
      else if (mode==='reset'){ const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: SITE }); if (error) setAuthError(ruAuthError(error.message)); else setAuthInfo('Ссылка для сброса пароля отправлена на почту.'); }
      else if (mode==='recovery'){ if (password.length<6){ setAuthError('Пароль не короче 6 символов'); return; } const { error } = await supabase.auth.updateUser({ password }); if (error) setAuthError(ruAuthError(error.message)); else { setMode('login'); setPassword(''); showToast('Пароль обновлён','success'); } }
    } finally { setAuthBusy(false); }
  };
  const handleLogout = async () => { await supabase.auth.signOut(); setDrawer(null); };

  const addSubscription = async (e) => {
    e.preventDefault(); const price = parseFloat(form.price); if (!form.name.trim()||!price||!form.date) return;
    const payload = { name:form.name.trim(), price, next_billing_date:form.date, frequency:form.frequency, category:form.category };
    const temp = { id:`tmp_${Date.now()}`, ...payload }; setSubs(p=>[temp,...p]);
    setForm({ name:'', price:'', date:'', frequency:'monthly', category:prefs.defaultCat });
    try { const h = await getAuthHeaders(); const r = await fetch(`${API}/subscriptions`,{ method:'POST', headers:h, body:JSON.stringify(payload) }); if (!r.ok) throw new Error(); showToast(`«${payload.name}» добавлена`,'success'); loadCore(false); }
    catch { setSubs(p=>p.filter(s=>s.id!==temp.id)); showToast('Не удалось добавить','error'); }
  };
  const removeSubs = (items) => {
    const withIndex = items.map(sub=>({ sub, index: subs.findIndex(s=>s.id===sub.id) })).filter(x=>x.index>=0); if (!withIndex.length) return;
    const ids = new Set(items.map(s=>s.id)); setSubs(p=>p.filter(s=>!ids.has(s.id)));
    const batch = Date.now()+Math.random();
    const timer = setTimeout(async()=>{ deleteTimers.current.delete(batch); try { const h = await getAuthHeaders(); await Promise.all(items.map(s=>fetch(`${API}/subscriptions/${s.id}`,{ method:'DELETE', headers:h }))); loadCore(false); } catch { setSubs(p=>{ const a=[...p]; withIndex.sort((x,y)=>x.index-y.index).forEach(({sub,index})=>a.splice(Math.min(index,a.length),0,sub)); return a; }); showToast('Не удалось удалить','error'); } }, 6000);
    deleteTimers.current.set(batch, timer);
    showToast(items.length===1?`«${items[0].name}» удалена`:`Удалено: ${items.length}`, 'undo', ()=>{ clearTimeout(timer); deleteTimers.current.delete(batch); setSubs(p=>{ const a=[...p]; withIndex.sort((x,y)=>x.index-y.index).forEach(({sub,index})=>a.splice(Math.min(index,a.length),0,sub)); return a; }); });
  };
  const saveChatId = async () => { setChatBusy(true); try { const h = await getAuthHeaders(); const body = JSON.stringify({ telegram_chat_id:chatId.trim(), chat_id:chatId.trim() }); let r = await fetch(`${API}/profile`,{ method:'PUT', headers:h, body }); if (!r.ok) r = await fetch(`${API}/profile`,{ method:'POST', headers:h, body }); if (!r.ok) throw new Error(); showToast('Chat ID сохранён','success'); } catch { showToast('Не удалось сохранить Chat ID','error'); } finally { setChatBusy(false); } };
  const exportCSV = () => { const rows=[['Название','Цена','Период','Категория','Дата списания']]; subs.forEach(s=>rows.push([s.name,s.price,FREQ[s.frequency]||s.frequency,catInfo(s.category).label,formatDate(s.next_billing_date)])); const csv='\uFEFF'+rows.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(';')).join('\r\n'); const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})); const a=document.createElement('a'); a.href=url; a.download='subzero.csv'; a.click(); URL.revokeObjectURL(url); showToast('Файл для Excel скачан','success'); };

  const visibleSubs = useMemo(() => { let l=[...subs]; if (query.trim()) l=l.filter(s=>(s.name||'').toLowerCase().includes(query.trim().toLowerCase())); if (filterCat!=='all') l=l.filter(s=>(s.category||'other')===filterCat); if (sortBy==='date') l.sort((a,b)=>new Date(a.next_billing_date||0)-new Date(b.next_billing_date||0)); if (sortBy==='price') l.sort((a,b)=>monthlyEq(b)-monthlyEq(a)); if (sortBy==='name') l.sort((a,b)=>(a.name||'').localeCompare(b.name||'','ru')); return l; }, [subs,query,filterCat,sortBy]);
  const categoryTotals = useMemo(() => { const m={}; subs.forEach(s=>{ const k=s.category||'other'; m[k]=(m[k]||0)+monthlyEq(s); }); return Object.entries(m).sort((a,b)=>b[1]-a[1]); }, [subs]);
  const catSum = categoryTotals.reduce((a,[,v])=>a+v,0);
  const analysis = useMemo(() => buildAnalysis(subs, money), [subs, prefs.privacy]);
  const localAchievements = useMemo(() => { const cats=new Set(subs.map(s=>s.category)).size; return [ {icon:'🌱',title:'Первый шаг',desc:'Первая подписка',unlocked:subs.length>=1}, {icon:'🗂️',title:'Коллекционер',desc:'5 подписок',unlocked:subs.length>=5}, {icon:'🌈',title:'Разнообразие',desc:'3 категории',unlocked:cats>=3}, {icon:'💰',title:'Шестизначный',desc:'Год ≥ 100 000 ₽',unlocked:(stats.yearly||0)>=100000}, {icon:'📅',title:'Годовой план',desc:'Есть годовая подписка',unlocked:subs.some(s=>s.frequency==='yearly')} ]; }, [subs,stats]);
  const achievementList = achievements.length ? achievements.map(a=>({icon:a.icon||'🏆',title:a.title||a.name||'Достижение',desc:a.description||a.desc||'',unlocked:a.unlocked??true})) : localAchievements;
  const bench = useMemo(() => { if (!benchmark) return null; const you=pick(benchmark,['your_monthly','you','user_monthly','monthly'])??stats.monthly??0; const avg=pick(benchmark,['avg_monthly','average_monthly','avg','average','community_avg']); const median=pick(benchmark,['median_monthly','median']); const percentile=pick(benchmark,['percentile','your_percentile','rank_percentile']); const users=pick(benchmark,['users_count','total_users','users','count_users']); return { you, avg, median, percentile, users }; }, [benchmark,stats.monthly]);

  if (!authChecked) return <div className="flex min-h-screen items-center justify-center bg-slate-900 pt-[env(safe-area-inset-top)]"><div className="animate-pulse text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</div></div>;

  if (!user || mode==='recovery') {
    const titles = { login:'Вход', signup:'Регистрация', reset:'Сброс пароля', recovery:'Новый пароль' };
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 p-4 pt-[env(safe-area-inset-top)]">
        <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-800/80 p-8 shadow-2xl">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</h1>
          <p className="mt-1 mb-6 text-slate-400">Ноль рублей на забытые подписки</p>
          {mode!=='recovery' && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-700 bg-slate-900/60 p-1">
              {['login','signup'].map(mm=>(<button key={mm} type="button" onClick={()=>{setMode(mm);setAuthError('');setAuthInfo('');}} className={`rounded-lg py-2 text-sm font-semibold ${mode===mm?'bg-blue-600 text-white':'text-slate-400 hover:text-white'}`}>{mm==='login'?'Вход':'Регистрация'}</button>))}
            </div>
          )}
          <form onSubmit={submitAuth} className="space-y-4">
            {mode!=='recovery' && <input type="email" required placeholder="Почта" value={email} onChange={e=>setEmail(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />}
            {mode!=='reset' && (
              <div className="relative">
                <input type={showPass?'text':'password'} required placeholder={mode==='recovery'?'Новый пароль':'Пароль'} value={password} onChange={e=>setPassword(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 pr-12 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
                <button type="button" onClick={()=>setShowPass(v=>!v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">{showPass?'🙈':'️'}</button>
              </div>
            )}
            {authError && <div className="rounded-lg border border-red-700 bg-red-900/30 p-3 text-sm text-red-300">{authError}</div>}
            {authInfo && <div className="rounded-lg border border-green-700 bg-green-900/30 p-3 text-sm text-green-300">{authInfo}</div>}
            <button type="submit" disabled={authBusy} className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 py-3 font-semibold text-white hover:brightness-110 disabled:opacity-60">{authBusy?'Подождите…':titles[mode]}</button>
          </form>
          <div className="mt-4 flex justify-between text-sm">
            {mode==='login' && <button type="button" onClick={()=>{setMode('reset');setAuthError('');setAuthInfo('');}} className="text-blue-400 hover:text-blue-300">Забыли пароль?</button>}
            {mode!=='login' && mode!=='recovery' && <button type="button" onClick={()=>{setMode('login');setAuthError('');setAuthInfo('');}} className="text-blue-400 hover:text-blue-300">← Ко входу</button>}
          </div>
        </div>
      </div>
    );
  }

  const toneCls = { warn:'border-amber-600/50 bg-amber-900/15', info:'border-blue-600/50 bg-blue-900/15', good:'border-green-600/50 bg-green-900/15', danger:'border-red-600/50 bg-red-900/15' };

  return (
    <div className="min-h-screen bg-slate-900 text-white pt-[env(safe-area-inset-top)]">
      <div className="mx-auto max-w-5xl p-3 sm:p-6">
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</h1>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={()=>{setDrawer('compare'); if(!benchmark) loadBenchmark();}} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">👥 Сравнение</button>
            <button type="button" onClick={()=>setDrawer('achieve')} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">🏆 Достижения</button>
            <button type="button" onClick={()=>setDrawer('settings')} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">⚙️ Настройки</button>
            <button type="button" onClick={handleLogout} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-red-900/50">Выйти</button>
          </div>
        </header>

        <button type="button" onClick={()=>setDrawer('ai')} className="mb-6 block w-full rounded-2xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 p-4 text-center shadow-lg hover:-translate-y-0.5 sm:p-6">
          <span className="text-xl font-bold sm:text-2xl">🤖 AI-аналитик: найти способы сэкономить</span>
          <span className="mt-1 block text-sm text-white/80">{subs.length?`Рекомендаций: ${analysis.cards.length} · потенциал ≈ ${money(analysis.saving)}/мес`:'Разберёт подписки и найдёт утечки денег'}</span>
        </button>

        {loadingCore ? (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">{[1,2,3].map(i=>(<div key={i} className="animate-pulse rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6"><div className="mb-3 h-3 w-20 rounded bg-slate-700"/><div className="h-8 w-24 rounded bg-slate-700"/></div>))}</div>
        ) : (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {[['В месяц',stats.monthly],['В год',stats.yearly],['Активных подписок',stats.count]].map(([label,val],i)=>(<div key={i} className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6"><div className="text-xs text-slate-400 sm:text-sm">{label}</div><div className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">{i===2?(val||0):money(val)}</div></div>))}
          </div>
        )}

        {!loadingCore && comparison && (
          <div className="mb-6 rounded-xl border border-slate-700 bg-slate-800/50 p-4 sm:p-6">
            <div className="mb-2 text-sm text-slate-400">Сравнение с прошлым месяцем</div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="text-xl font-semibold tabular-nums">{money(comparison.prev_month)} → {money(comparison.curr_month)}</div>
              <div className={`text-lg font-bold ${(comparison.change_percent??0)>=0?'text-red-400':'text-green-400'}`}>{(comparison.change_percent??0)>=0?'↑':'↓'} {Math.abs(comparison.change_percent??0)}%</div>
            </div>
          </div>
        )}

        <div className="mb-6 rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
          <h3 className="mb-4 text-xl font-bold">📊 Расходы по категориям</h3>
          {loadingCore ? <div className="animate-pulse space-y-3"><div className="h-4 w-3/4 rounded bg-slate-700"/><div className="h-4 w-1/2 rounded bg-slate-700"/></div>
           : categoryTotals.length===0 ? <p className="py-6 text-center text-slate-400">Добавьте подписки, чтобы увидеть график</p>
           : <div className="space-y-3">{categoryTotals.map(([k,v])=>(<div key={k}><div className="mb-1 flex justify-between text-sm"><span className="text-slate-300">{catInfo(k).emoji} {catInfo(k).label}</span><span className="font-semibold tabular-nums">{money(v)}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-700"><div className="h-full rounded-full" style={{width:`${catSum?(v/catSum)*100:0}%`,background:catInfo(k).color}}/></div></div>))}</div>}
        </div>

        <div className="mb-6 rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
          <h3 className="mb-4 text-xl font-bold">➕ Добавить подписку</h3>
          <form onSubmit={addSubscription} className="space-y-4">
            <input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Название (например, Netflix)" required className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input value={form.price} onChange={e=>setForm({...form,price:e.target.value})} type="number" step="0.01" min="0" placeholder="Цена в ₽" required className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
              <input value={form.date} onChange={e=>setForm({...form,date:e.target.value})} type="date" required className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white focus:border-blue-500 focus:outline-none" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <select value={form.frequency} onChange={e=>setForm({...form,frequency:e.target.value})} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white focus:border-blue-500 focus:outline-none">{Object.entries(FREQ).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
              <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white focus:border-blue-500 focus:outline-none">{Object.entries(CATEGORIES).map(([k,v])=><option key={k} value={k}>{v.emoji} {v.label}</option>)}</select>
            </div>
            <button type="submit" className="w-full rounded-lg bg-blue-600 px-8 py-3 font-semibold hover:bg-blue-700 sm:w-auto">Добавить</button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-bold">📋 Мои подписки</h3>
            <div className="flex gap-2">
              <button type="button" onClick={()=>{loadCore(false);loadBenchmark();showToast('Обновлено','success');}} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">↻ Обновить</button>
              <button type="button" onClick={exportCSV} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">📄 Excel</button>
            </div>
          </div>
          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="🔍 Поиск по названию…" className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
            <select value={filterCat} onChange={e=>setFilterCat(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"><option value="all">Все категории</option>{Object.entries(CATEGORIES).map(([k,v])=><option key={k} value={k}>{v.emoji} {v.label}</option>)}</select>
            <select value={sortBy} onChange={e=>setSortBy(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"><option value="date">По дате списания</option><option value="price">По цене ↓</option><option value="name">По названию</option></select>
          </div>
          {loadingCore ? <div className="animate-pulse space-y-3">{[1,2,3].map(i=><div key={i} className="h-16 rounded-lg bg-slate-700"/>)}</div>
           : visibleSubs.length===0 ? <p className="py-8 text-center text-slate-400">{subs.length===0?'Пока нет подписок. Добавьте первую!':'Ничего не найдено. Измените фильтр.'}</p>
           : <div className="space-y-3">{visibleSubs.map(sub=>{ const d=daysUntil(sub.next_billing_date); return (
              <div key={sub.id} className={`flex items-center justify-between gap-2 rounded-lg border border-slate-700/50 bg-slate-900/50 hover:border-slate-600 ${prefs.compact?'p-2.5':'p-4'}`}>
                <div className="flex min-w-0 items-center gap-3">
                  <ServiceLogo name={sub.name} category={sub.category} size={prefs.compact?28:36} />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{sub.name}</div>
                    <div className="truncate text-sm text-slate-400">{money(sub.price)}{sub.next_billing_date && ` • ${formatDate(sub.next_billing_date)}`}{` • ${catInfo(sub.category).emoji} ${catInfo(sub.category).label}`}</div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {d!==null && d>=0 && d<=7 && <span className="hidden rounded-full border border-red-600/50 bg-red-900/30 px-2 py-0.5 text-xs text-red-300 sm:inline">{d===0?'сегодня':`${d} дн.`}</span>}
                  <button type="button" onClick={()=>removeSubs([sub])} className="p-2 text-red-400 hover:text-red-300">🗑️</button>
                </div>
              </div> ); })}</div>}
        </div>
        <p className="mt-6 pb-4 text-center text-xs text-slate-600">SubZero • данные обновляются в фоне</p>
      </div>

      <Drawer open={drawer==='ai'} onClose={()=>setDrawer(null)} title="🤖 AI-аналитик">
        {subs.length===0 ? <p className="text-slate-400">Добавьте подписки — аналитик найдёт дубликаты и способы сэкономить.</p> : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-700 bg-slate-800 p-4"><div className="text-xs text-slate-400">Здоровье расходов</div><div className={`mt-1 text-3xl font-bold tabular-nums ${analysis.score>=80?'text-green-400':analysis.score>=60?'text-amber-400':'text-red-400'}`}>{analysis.score}</div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-700"><div className="h-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-green-400" style={{width:`${analysis.score}%`}}/></div></div>
              <div className="rounded-xl border border-slate-700 bg-slate-800 p-4"><div className="text-xs text-slate-400">Потенциал экономии</div><div className="mt-1 text-3xl font-bold tabular-nums text-green-400">{money(analysis.saving)}</div><div className="text-xs text-slate-500">в месяц, оценка</div></div>
            </div>
            <div className="space-y-3">{analysis.cards.map((c,i)=>(<div key={i} className={`rounded-xl border p-4 ${toneCls[c.tone]}`}><div className="flex items-start gap-3"><div className="text-2xl">{c.icon}</div><div><div className="font-semibold text-white">{c.title}</div><p className="mt-1 text-sm text-slate-300">{c.body}</p>{c.saving?<div className="mt-2 text-sm font-semibold text-green-400">≈ {money(c.saving)}/мес</div>:null}</div></div></div>))}</div>
          </>
        )}
      </Drawer>

      <Drawer open={drawer==='compare'} onClose={()=>setDrawer(null)} title="👥 Сравнение">
        <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">
          <div className="mb-3 flex items-center justify-between"><div className="text-sm font-semibold text-slate-200">Вы и другие пользователи</div><button type="button" onClick={loadBenchmark} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700">↻</button></div>
          {benchLoading ? <div className="animate-pulse space-y-2"><div className="h-6 w-2/3 rounded bg-slate-700"/><div className="h-4 w-1/2 rounded bg-slate-700"/></div>
           : bench && bench.avg!==null ? (
            <>
              <div className="grid grid-cols-2 gap-3"><div><div className="text-xs text-slate-400">Вы</div><div className="text-2xl font-bold tabular-nums text-white">{money(bench.you)}</div></div><div><div className="text-xs text-slate-400">В среднем</div><div className="text-2xl font-bold tabular-nums text-slate-300">{money(bench.avg)}</div></div></div>
              <div className={`mt-2 text-sm font-semibold ${bench.you<=bench.avg?'text-green-400':'text-red-400'}`}>{bench.you<=bench.avg?`Вы тратите на ${Math.round((1-bench.you/(bench.avg||1))*100)}% меньше среднего`:`Вы тратите на ${Math.round((bench.you/(bench.avg||1)-1)*100)}% больше среднего`}</div>
              {bench.percentile!==null && <div className="mt-4"><div className="mb-1 flex justify-between text-xs text-slate-400"><span>Дешевле всех</span><span>Дороже всех</span></div><div className="relative h-3 rounded-full bg-gradient-to-r from-green-500 via-amber-400 to-red-500"><div className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-white shadow" style={{left:`${Math.max(2,Math.min(98,bench.percentile))}%`}}/></div><div className="mt-2 text-sm text-slate-300">Вы дешевле, чем <b className="text-white">{Math.round(bench.percentile)}%</b> пользователей</div></div>}
              {bench.median!==null && <div className="mt-3 text-sm text-slate-400">Медиана: <span className="text-slate-200">{money(bench.median)}</span></div>}
              {bench.users!==null && <div className="mt-1 text-xs text-slate-500">Участников: {fmt.format(bench.users)}</div>}
            </>
                      ) : (
            <div className="text-sm text-slate-400">
              Данные сообщества пока недоступны.
              <button type="button" onClick={loadBenchmark} className="ml-2 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700">Повторить</button>
              {benchDebug && (
                <pre className="mt-3 whitespace-pre-wrap overflow-x-auto rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs text-slate-300">
                  {`HTTP ${String(benchDebug.status)}\n` + (typeof benchDebug.body === 'string' ? benchDebug.body : JSON.stringify(benchDebug.body, null, 2))}
                </pre>
              )}
            </div>
           )}
        </div>
        {comparison && <div className="rounded-xl border border-slate-700 bg-slate-800 p-4"><div className="text-sm text-slate-400">Прошлый → текущий месяц</div><div className="mt-1 text-xl font-bold tabular-nums">{money(comparison.prev_month)} → {money(comparison.curr_month)}</div><div className={`mt-1 font-bold ${(comparison.change_percent??0)>=0?'text-red-400':'text-green-400'}`}>{(comparison.change_percent??0)>=0?'↑':'↓'} {Math.abs(comparison.change_percent??0)}%</div></div>}
      </Drawer>

      <Drawer open={drawer==='achieve'} onClose={()=>setDrawer(null)} title="🏆 Достижения">
        <div className="space-y-3">{achievementList.map((a,i)=>(<div key={i} className={`flex items-center gap-3 rounded-xl border p-4 ${a.unlocked?'border-amber-600/50 bg-amber-900/20':'border-slate-700 bg-slate-800/50 opacity-60'}`}><div className="text-2xl">{a.icon}</div><div><div className="font-semibold">{a.title} {a.unlocked&&'✅'}</div><div className="text-sm text-slate-400">{a.desc}</div></div></div>))}</div>
      </Drawer>

      <Drawer open={drawer==='settings'} onClose={()=>setDrawer(null)} title="⚙️ Настройки">
        <Toggle checked={prefs.compact} onChange={v=>setPrefs({...prefs,compact:v})} label="Компактный список" />
        <Toggle checked={prefs.privacy} onChange={v=>setPrefs({...prefs,privacy:v})} label="Скрывать суммы (приватность)" />
        <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
          <div className="mb-2 text-sm font-semibold text-slate-200">🔔 Telegram-напоминания</div>
          <div className="flex gap-2">
            <input value={chatId} onChange={e=>setChatId(e.target.value)} placeholder="Chat ID (от @userinfobot)" className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
            <button type="button" disabled={chatBusy} onClick={saveChatId} className="shrink-0 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{chatBusy?'…':'Сохранить'}</button>
          </div>
        </div>
        <button type="button" onClick={()=>{localStorage.removeItem(CACHE_KEY);loadCore(true);showToast('Кэш очищен','success');}} className="w-full rounded-lg border border-slate-700 bg-slate-800 py-2.5 text-sm hover:bg-slate-700">🧹 Очистить кэш и обновить</button>
        <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-3 text-sm text-slate-400">Аккаунт: <span className="text-slate-200">{user.email}</span></div>
        <button type="button" onClick={handleLogout} className="w-full rounded-lg bg-red-900/50 py-2.5 text-sm text-red-300 hover:bg-red-900/70">Выйти из аккаунта</button>
      </Drawer>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]">
          <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-2xl ${toast.type==='error'?'border-red-700 bg-red-900/80 text-red-200':toast.type==='success'?'border-green-700 bg-green-900/80 text-green-200':'border-slate-600 bg-slate-800/90 text-slate-200'}`}>
            <span className="text-sm">{toast.msg}</span>
            {toast.action && <button type="button" onClick={()=>{toast.action();setToast(null);}} className="rounded-lg bg-blue-600 px-3 py-1 text-sm font-semibold text-white hover:bg-blue-700">Вернуть</button>}
          </div>
        </div>
      )}
    </div>
  );
}