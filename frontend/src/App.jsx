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

const formatDate = (s) => {
  if (!s) return '';
  const d = new Date(s);
  if (isNaN(d)) return '';
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};

const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; } };
const writeCache = (d) => { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...d, ts: Date.now() })); } catch {} };
const readPrefs = () => {
  try { return { compact: false, privacy: false, defaultCat: 'other', defaultSort: 'date', ...JSON.parse(localStorage.getItem(PREFS_KEY)) }; }
  catch { return { compact: false, privacy: false, defaultCat: 'other', defaultSort: 'date' }; }
};

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3 text-sm hover:border-slate-500 transition-colors">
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
      <aside className="absolute right-0 top-0 h-full w-full sm:w-[430px] overflow-y-auto border-l border-slate-700 bg-slate-900 shadow-2xl pt-[env(safe-area-inset-top)]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-700 bg-slate-900/90 px-5 py-4 backdrop-blur">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button type="button" onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">✕</button>
        </div>
        <div className="space-y-5 p-5">{children}</div>
      </aside>
    </div>
  );
}

export default function App() {
  const cached = readCache();

  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [subs, setSubs] = useState(cached?.subs || []);
  const [stats, setStats] = useState(cached?.stats || { monthly: 0, yearly: 0, count: 0 });
  const [comparison, setComparison] = useState(cached?.comparison || null);
  const [loadingCore, setLoadingCore] = useState(!cached);
  const [achievements, setAchievements] = useState([]);

  // auth
  const [mode, setMode] = useState('login'); // login | signup | reset | recovery
  const [email, setEmail] = useState(localStorage.getItem('subzero_email') || '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authInfo, setAuthInfo] = useState('');

  // ui
  const [prefs, setPrefs] = useState(readPrefs);
  const [query, setQuery] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [sortBy, setSortBy] = useState(readPrefs().defaultSort);
  const [drawer, setDrawer] = useState(null);
  const [toast, setToast] = useState(null);
  const [form, setForm] = useState({ name: '', price: '', date: '', frequency: 'monthly', category: readPrefs().defaultCat });

  const deleteTimers = useRef(new Map());
  const toastTimer = useRef(null);

  const money = (n) => prefs.privacy ? '•••• ₽' : `${fmt.format(Math.round(n || 0))} ₽`;

  const showToast = (msg, type = 'info', action = null) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, type, action });
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  };

  // будим Render, пока пользователь вводит данные
  useEffect(() => { fetch(`${ROOT}/`, { cache: 'no-store' }).catch(() => {}); }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthChecked(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setMode('recovery');
      setUser(session?.user ?? null);
      setAuthChecked(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {} }, [prefs]);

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
      const s = await rS.json();
      const st = await rSt.json();
      const c = await rC.json();
      const nextSubs = Array.isArray(s) ? s : [];
      const nextStats = st || { monthly: 0, yearly: 0, count: 0 };
      setSubs(nextSubs); setStats(nextStats); setComparison(c);
      writeCache({ subs: nextSubs, stats: nextStats, comparison: c });
    } catch {
      if (!readCache()) showToast('Не удалось загрузить данные', 'error');
    } finally { setLoadingCore(false); }
  };

  const loadSecondary = async () => {
    try {
      const headers = await getAuthHeaders();
      const r = await fetch(`${API}/achievements`, { headers });
      const a = await r.json();
      if (Array.isArray(a)) setAchievements(a);
    } catch {}
  };

  useEffect(() => {
    if (!user) return;
    loadCore(!cached);
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
    idle(() => loadSecondary());
    return () => { deleteTimers.current.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // ===== auth actions =====
  const ruAuthError = (m) => {
    if (/invalid login credentials/i.test(m)) return 'Неверная почта или пароль';
    if (/already registered|already exists/i.test(m)) return 'Эта почта уже зарегистрирована — войдите или восстановите пароль';
    if (/password/i.test(m) && /short|least/i.test(m)) return 'Пароль должен быть не короче 6 символов';
    return m;
  };

  const submitAuth = async (e) => {
    e.preventDefault();
    setAuthError(''); setAuthInfo(''); setAuthBusy(true);
    localStorage.setItem('subzero_email', email);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setAuthError(ruAuthError(error.message));
      } else if (mode === 'signup') {
        if (password.length < 6) { setAuthError('Пароль должен быть не короче 6 символов'); setAuthBusy(false); return; }
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) setAuthError(ruAuthError(error.message));
        else if (!data.session) setAuthInfo('Письмо с подтверждением отправлено на почту. Подтвердите и войдите.');
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: SITE });
        if (error) setAuthError(ruAuthError(error.message));
        else setAuthInfo('Ссылка для сброса пароля отправлена на почту.');
      } else if (mode === 'recovery') {
        if (password.length < 6) { setAuthError('Пароль должен быть не короче 6 символов'); setAuthBusy(false); return; }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) setAuthError(ruAuthError(error.message));
        else { setMode('login'); setPassword(''); showToast('Пароль обновлён', 'success'); }
      }
    } finally { setAuthBusy(false); }
  };

  const handleLogout = async () => { await supabase.auth.signOut(); setDrawer(null); };

  // ===== data actions =====
  const addSubscription = async (e) => {
    e.preventDefault();
    const price = parseFloat(form.price);
    if (!form.name.trim() || !price || !form.date) return;
    const payload = { name: form.name.trim(), price, next_billing_date: form.date, frequency: form.frequency, category: form.category };
    const temp = { id: `tmp_${Date.now()}`, ...payload };
    setSubs((p) => [temp, ...p]);
    setForm({ name: '', price: '', date: '', frequency: 'monthly', category: prefs.defaultCat });
    try {
      const headers = await getAuthHeaders();
      const r = await fetch(`${API}/subscriptions`, { method: 'POST', headers, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error();
      showToast(`«${payload.name}» добавлена`, 'success');
      loadCore(false);
    } catch {
      setSubs((p) => p.filter((s) => s.id !== temp.id));
      showToast('Не удалось добавить подписку', 'error');
    }
  };

  const deleteSubscription = (sub) => {
    const index = subs.findIndex((s) => s.id === sub.id);
    setSubs((p) => p.filter((s) => s.id !== sub.id));
    const timer = setTimeout(async () => {
      deleteTimers.current.delete(sub.id);
      try {
        const headers = await getAuthHeaders();
        await fetch(`${API}/subscriptions/${sub.id}`, { method: 'DELETE', headers });
        loadCore(false);
      } catch {
        setSubs((p) => { const a = [...p]; a.splice(Math.min(index, a.length), 0, sub); return a; });
        showToast('Не удалось удалить', 'error');
      }
    }, 5000);
    deleteTimers.current.set(sub.id, timer);
    showToast(`«${sub.name}» удалена`, 'undo', () => {
      clearTimeout(timer); deleteTimers.current.delete(sub.id);
      setSubs((p) => { const a = [...p]; a.splice(Math.min(index, a.length), 0, sub); return a; });
    });
  };

  const exportCSV = () => {
    const rows = [['Название', 'Цена', 'Период', 'Категория', 'Дата списания']];
    subs.forEach((s) => rows.push([s.name, s.price, FREQ[s.frequency] || s.frequency, catInfo(s.category).label, formatDate(s.next_billing_date)]));
    const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'subzero.csv'; a.click();
    URL.revokeObjectURL(url);
    showToast('Файл для Excel скачан', 'success');
  };

  // ===== derived =====
  const visibleSubs = useMemo(() => {
    let list = [...subs];
    if (query.trim()) list = list.filter((s) => (s.name || '').toLowerCase().includes(query.trim().toLowerCase()));
    if (filterCat !== 'all') list = list.filter((s) => (s.category || 'other') === filterCat);
    if (sortBy === 'date') list.sort((a, b) => new Date(a.next_billing_date || 0) - new Date(b.next_billing_date || 0));
    if (sortBy === 'price') list.sort((a, b) => (b.price || 0) - (a.price || 0));
    if (sortBy === 'name') list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ru'));
    return list;
  }, [subs, query, filterCat, sortBy]);

  const categoryTotals = useMemo(() => {
    const m = {};
    subs.forEach((s) => { const k = s.category || 'other'; m[k] = (m[k] || 0) + (s.price || 0); });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [subs]);
  const maxCat = categoryTotals[0]?.[1] || 1;

  const localAchievements = useMemo(() => {
    const cats = new Set(subs.map((s) => s.category)).size;
    return [
      { icon: '🌱', title: 'Первый шаг', desc: 'Добавлена первая подписка', unlocked: subs.length >= 1 },
      { icon: '🗂️', title: 'Коллекционер', desc: '5 активных подписок', unlocked: subs.length >= 5 },
      { icon: '🌈', title: 'Разнообразие', desc: '3 разные категории', unlocked: cats >= 3 },
      { icon: '💰', title: 'Шестизначный', desc: 'Годовые расходы ≥ 100 000 ₽', unlocked: (stats.yearly || 0) >= 100000 },
      { icon: '📅', title: 'Годовой план', desc: 'Есть годовая подписка', unlocked: subs.some((s) => s.frequency === 'yearly') },
    ];
  }, [subs, stats]);

  const achievementList = achievements.length
    ? achievements.map((a) => ({ icon: a.icon || '🏆', title: a.title || a.name || 'Достижение', desc: a.description || a.desc || '', unlocked: a.unlocked ?? true }))
    : localAchievements;

  // ===== splash =====
  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 pt-[env(safe-area-inset-top)]">
        <div className="animate-pulse text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</div>
      </div>
    );
  }

  // ===== auth screen =====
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
              {['login', 'signup'].map((m) => (
                <button key={m} type="button" onClick={() => { setMode(m); setAuthError(''); setAuthInfo(''); }}
                  className={`rounded-lg py-2 text-sm font-semibold transition-colors ${mode === m ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}>
                  {m === 'login' ? 'Вход' : 'Регистрация'}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={submitAuth} className="space-y-4">
            {mode !== 'recovery' && (
              <input type="email" required autoComplete="email" placeholder="Почта" value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
            )}
            {mode !== 'reset' && (
              <div className="relative">
                <input type={showPass ? 'text' : 'password'} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'recovery' ? 'Новый пароль' : 'Пароль'} value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 pr-12 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
                <button type="button" onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">{showPass ? '🙈' : '👁️'}</button>
              </div>
            )}

            {authError && <div className="rounded-lg border border-red-700 bg-red-900/30 p-3 text-sm text-red-300">{authError}</div>}
            {authInfo && <div className="rounded-lg border border-green-700 bg-green-900/30 p-3 text-sm text-green-300">{authInfo}</div>}

            <button type="submit" disabled={authBusy}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 py-3 font-semibold text-white transition-transform hover:brightness-110 active:scale-[0.98] disabled:opacity-60">
              {authBusy ? 'Подождите…' : titles[mode]}
            </button>
          </form>

          <div className="mt-4 flex justify-between text-sm">
            {mode === 'login' && (
              <button type="button" onClick={() => { setMode('reset'); setAuthError(''); setAuthInfo(''); }} className="text-blue-400 hover:text-blue-300">Забыли пароль?</button>
            )}
            {mode !== 'login' && mode !== 'recovery' && (
              <button type="button" onClick={() => { setMode('login'); setAuthError(''); setAuthInfo(''); }} className="text-blue-400 hover:text-blue-300">← Ко входу</button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ===== main =====
  return (
    <div className="relative min-h-screen bg-slate-900 text-white pt-[env(safe-area-inset-top)]">
      <div className="aurora" />
      <div className="relative z-10 mx-auto max-w-5xl p-3 sm:p-6">

        <header className="sticky top-0 z-30 -mx-3 mb-6 flex flex-col gap-3 border-b border-slate-800 bg-slate-900/80 px-3 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:rounded-xl sm:border sm:border-slate-700 sm:px-4">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</h1>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setDrawer('compare')} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">👥 Сравнение</button>
            <button type="button" onClick={() => setDrawer('achieve')} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">🏆 Достижения</button>
            <button type="button" onClick={() => setDrawer('settings')} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">⚙️ Настройки</button>
            <button type="button" onClick={handleLogout} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-red-900/50">Выйти</button>
          </div>
        </header>

        <div className="mb-6 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 p-4 text-center shadow-lg sm:p-6">
          <h2 className="text-xl font-bold sm:text-2xl">🤖 AI-аналитик: найти способы сэкономить</h2>
        </div>

        {loadingCore ? (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
                <div className="mb-3 h-3 w-20 rounded bg-slate-700" />
                <div className="h-8 w-24 rounded bg-slate-700" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {[['В месяц', stats.monthly], ['В год', stats.yearly], ['Активных подписок', stats.count]].map(([label, val], i) => (
              <div key={i} className="rounded-xl border border-slate-700 bg-slate-800 p-4 transition-transform hover:-translate-y-0.5 sm:p-6">
                <div className="text-xs text-slate-400 sm:text-sm">{label}</div>
                <div className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">{i === 2 ? (val || 0) : money(val)}</div>
              </div>
            ))}
          </div>
        )}

        {!loadingCore && comparison && (
          <div className="mb-6 rounded-xl border border-slate-700 bg-slate-800/50 p-4 sm:p-6">
            <div className="mb-2 text-sm text-slate-400">Сравнение с прошлым месяцем</div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="text-xl font-semibold tabular-nums">{money(comparison.prev_month)} → {money(comparison.curr_month)}</div>
              <div className={`text-lg font-bold ${ (comparison.change_percent ?? 0) >= 0 ? 'text-red-400' : 'text-green-400'}`}>
                {(comparison.change_percent ?? 0) >= 0 ? '↑' : '↓'} {Math.abs(comparison.change_percent ?? 0)}%
              </div>
            </div>
          </div>
        )}

        <div className="mb-6 rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
          <h3 className="mb-4 text-xl font-bold">📊 Расходы по категориям</h3>
          {loadingCore ? (
            <div className="animate-pulse space-y-3"><div className="h-4 w-3/4 rounded bg-slate-700" /><div className="h-4 w-1/2 rounded bg-slate-700" /></div>
          ) : categoryTotals.length === 0 ? (
            <p className="py-6 text-center text-slate-400">Добавьте подписки, чтобы увидеть график</p>
          ) : (
            <div className="space-y-3">
              {categoryTotals.map(([k, total]) => (
                <div key={k}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-300">{catInfo(k).emoji} {catInfo(k).label}</span>
                    <span className="font-semibold tabular-nums">{money(total)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-700">
                    <div className="h-full rounded-full transition-all" style={{ width: `${(total / maxCat) * 100}%`, background: catInfo(k).color }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mb-6 rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
          <h3 className="mb-4 text-xl font-bold">➕ Добавить подписку</h3>
          <form onSubmit={addSubscription} className="space-y-4">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Название (например, Netflix)" required
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} type="number" step="0.01" min="0" placeholder="Цена в ₽" required
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
              <input value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} type="date" required
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white focus:border-blue-500 focus:outline-none" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white focus:border-blue-500 focus:outline-none">
                {Object.entries(FREQ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-white focus:border-blue-500 focus:outline-none">
                {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}
              </select>
            </div>
            <button type="submit" className="w-full rounded-lg bg-blue-600 px-8 py-3 font-semibold transition-transform hover:bg-blue-700 active:scale-[0.98] sm:w-auto">Добавить</button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-bold">📋 Мои подписки</h3>
            <div className="flex gap-2">
              <button type="button" onClick={() => { loadCore(false); showToast('Обновлено', 'success'); }} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">↻ Обновить</button>
              <button type="button" onClick={exportCSV} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700">📄 Excel</button>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="🔍 Поиск по названию…"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none" />
            <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none">
              <option value="all">Все категории</option>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none">
              <option value="date">По дате списания</option>
              <option value="price">По цене ↓</option>
              <option value="name">По названию</option>
            </select>
          </div>

          {loadingCore ? (
            <div className="animate-pulse space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-lg bg-slate-700" />)}</div>
          ) : visibleSubs.length === 0 ? (
            <p className="py-8 text-center text-slate-400">{subs.length === 0 ? 'Пока нет подписок. Добавьте первую!' : 'Ничего не найдено. Измените фильтр.'}</p>
          ) : (
            <div className="space-y-3">
              {visibleSubs.map((sub) => (
                <div key={sub.id} className={`flex items-center justify-between rounded-lg border border-slate-700/50 bg-slate-900/50 transition-colors hover:border-slate-600 ${prefs.compact ? 'p-2.5' : 'p-4'}`}>
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
                      style={{ background: `linear-gradient(135deg, ${catInfo(sub.category).color}, #1e293b)` }}>
                      {(sub.name || '?')[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="font-semibold">{sub.name}</div>
                      <div className="text-sm text-slate-400">
                        {money(sub.price)}
                        {sub.next_billing_date && ` • ${formatDate(sub.next_billing_date)}`}
                        {` • ${catInfo(sub.category).emoji} ${catInfo(sub.category).label}`}
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => deleteSubscription(sub)} className="p-2 text-red-400 hover:text-red-300">🗑️</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="mt-6 pb-4 text-center text-xs text-slate-600">SubZero • данные обновляются в фоне</p>
      </div>

      {/* ===== drawers ===== */}
      <Drawer open={drawer === 'compare'} onClose={() => setDrawer(null)} title="👥 Сравнение">
        {comparison ? (
          <>
            <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">
              <div className="text-sm text-slate-400">Прошлый → текущий месяц</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{money(comparison.prev_month)} → {money(comparison.curr_month)}</div>
              <div className={`mt-1 font-bold ${(comparison.change_percent ?? 0) >= 0 ? 'text-red-400' : 'text-green-400'}`}>
                {(comparison.change_percent ?? 0) >= 0 ? '↑' : '↓'} {Math.abs(comparison.change_percent ?? 0)}%
              </div>
            </div>
            <div className="space-y-3">
              {categoryTotals.map(([k, t]) => (
                <div key={k} className="flex justify-between text-sm"><span>{catInfo(k).emoji} {catInfo(k).label}</span><span className="tabular-nums">{money(t)}</span></div>
              ))}
            </div>
          </>
        ) : <p className="text-slate-400">Данных пока нет.</p>}
      </Drawer>

      <Drawer open={drawer === 'achieve'} onClose={() => setDrawer(null)} title="🏆 Достижения">
        <div className="space-y-3">
          {achievementList.map((a, i) => (
            <div key={i} className={`flex items-center gap-3 rounded-xl border p-4 ${a.unlocked ? 'border-amber-600/50 bg-amber-900/20' : 'border-slate-700 bg-slate-800/50 opacity-60'}`}>
              <div className="text-2xl">{a.icon}</div>
              <div>
                <div className="font-semibold">{a.title} {a.unlocked && '✅'}</div>
                <div className="text-sm text-slate-400">{a.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </Drawer>

      <Drawer open={drawer === 'settings'} onClose={() => setDrawer(null)} title="⚙️ Настройки">
        <Toggle checked={prefs.compact} onChange={(v) => setPrefs({ ...prefs, compact: v })} label="Компактный список" />
        <Toggle checked={prefs.privacy} onChange={(v) => setPrefs({ ...prefs, privacy: v })} label="Скрывать суммы (приватность)" />
        <label className="block text-sm text-slate-300">Категория по умолчанию
          <select value={prefs.defaultCat} onChange={(e) => { setPrefs({ ...prefs, defaultCat: e.target.value }); setForm((f) => ({ ...f, category: e.target.value })); }}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white">
            {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}
          </select>
        </label>
        <label className="block text-sm text-slate-300">Сортировка по умолчанию
          <select value={prefs.defaultSort} onChange={(e) => { setPrefs({ ...prefs, defaultSort: e.target.value }); setSortBy(e.target.value); }}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white">
            <option value="date">По дате списания</option><option value="price">По цене ↓</option><option value="name">По названию</option>
          </select>
        </label>
        <button type="button" onClick={() => { localStorage.removeItem(CACHE_KEY); loadCore(true); showToast('Кэш очищен', 'success'); }}
          className="w-full rounded-lg border border-slate-700 bg-slate-800 py-2.5 text-sm hover:bg-slate-700">🧹 Очистить кэш и обновить</button>
        <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-3 text-sm text-slate-400">Аккаунт: <span className="text-slate-200">{user.email}</span></div>
        <button type="button" onClick={handleLogout} className="w-full rounded-lg bg-red-900/50 py-2.5 text-sm text-red-300 hover:bg-red-900/70">Выйти из аккаунта</button>
      </Drawer>

      {/* ===== toast ===== */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]">
          <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur ${
            toast.type === 'error' ? 'border-red-700 bg-red-900/80 text-red-200'
            : toast.type === 'success' ? 'border-green-700 bg-green-900/80 text-green-200'
            : 'border-slate-600 bg-slate-800/90 text-slate-200'}`}>
            <span className="text-sm">{toast.msg}</span>
            {toast.action && (
              <button type="button" onClick={() => { toast.action(); setToast(null); }} className="rounded-lg bg-blue-600 px-3 py-1 text-sm font-semibold text-white hover:bg-blue-700">Вернуть</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}