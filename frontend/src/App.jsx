import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

// Твои ключи из Supabase → Settings → API
const SUPABASE_URL = 'https://ivflfxkjtrbfentjlkrb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_2NmqWTTftqpN3H1Ds2DnsQ_BUWAf...'; // sb_publishable_2NmqWTTFtqpN3H1Ds2DnsQ_BUWAf3NY

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const API = 'https://subzero-backend-2syw.onrender.com/api';

function App() {
  const [user, setUser] = useState(null);
  const [subs, setSubs] = useState([]);
  const [stats, setStats] = useState({ monthly: 0, yearly: 0, count: 0 });
  const [monthlyComparison, setMonthlyComparison] = useState(null);
  const [profile, setProfile] = useState(null);
  const [achievements, setAchievements] = useState([]);
  const [benchmark, setBenchmark] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Для формы входа
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  // Слушаем сессию
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Загрузка данных
  useEffect(() => {
    if (user) {
      setIsLoading(true);
      Promise.all([
        loadData(),
        loadProfile(),
        loadAchievements(),
        loadBenchmark()
      ]).finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [user]);

  const getAuthHeaders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session?.access_token}`
    };
  };

  const loadData = async () => {
    try {
      const headers = await getAuthHeaders();
      const [resSubs, resStats, resComparison] = await Promise.all([
        fetch(`${API}/subscriptions`, { headers }),
        fetch(`${API}/stats`, { headers }),
        fetch(`${API}/monthly-comparison`, { headers })
      ]);
      const dataSubs = await resSubs.json();
      setSubs(Array.isArray(dataSubs) ? dataSubs : []);
      const dataStats = await resStats.json();
      setStats(dataStats || { monthly: 0, yearly: 0, count: 0 });
      const dataComparison = await resComparison.json();
      setMonthlyComparison(dataComparison);
    } catch (err) {
      console.error('Ошибка загрузки данных:', err);
    }
  };

  const loadProfile = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API}/profile`, { headers });
      const data = await res.json();
      setProfile(data);
    } catch (err) {
      console.error('Ошибка загрузки профиля:', err);
    }
  };

  const loadAchievements = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API}/achievements`, { headers });
      const data = await res.json();
      setAchievements(data || []);
    } catch (err) {
      console.error('Ошибка загрузки достижений:', err);
    }
  };

  const loadBenchmark = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API}/benchmark`, { headers });
      const data = await res.json();
      setBenchmark(data);
    } catch (err) {
      console.error('Ошибка загрузки бенчмарка:', err);
    }
  };

  // 🔑 Magic Link вход
  const handleMagicLink = async (e) => {
    e.preventDefault();
    setError('');
    setSent(false);
    setSending(true);

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: 'https://krovavich.github.io/subzero/'
      }
    });

    setSending(false);

    if (error) {
      setError(error.message);
    } else {
      setSent(true);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.reload();
  };

  const addSubscription = async (e) => {
    e.preventDefault();
    const form = e.target;
    const name = form.name.value;
    const price = parseFloat(form.price.value);
    const date = form.date.value;
    const frequency = form.frequency.value;
    const category = form.category.value;

    if (!name || !price || !date) return;

    try {
      const headers = await getAuthHeaders();
      await fetch(`${API}/subscriptions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name, price, next_billing_date: date, frequency, category })
      });
      form.reset();
      loadData();
    } catch (err) {
      console.error('Ошибка добавления:', err);
    }
  };

  const deleteSubscription = async (id) => {
    try {
      const headers = await getAuthHeaders();
      await fetch(`${API}/subscriptions/${id}`, { method: 'DELETE', headers });
      loadData();
    } catch (err) {
      console.error('Ошибка удаления:', err);
    }
  };

  // ====== ЭКРАН ВХОДА ======
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 pt-[env(safe-area-inset-top)]">
        <div className="bg-slate-800 rounded-2xl p-8 max-w-md w-full border border-slate-700">
          <h1 className="text-3xl font-bold text-white mb-2">SubZero</h1>
          <p className="text-slate-400 mb-6">Ноль рублей на забытые подписки</p>

          {sent ? (
            <div className="bg-green-900/30 border border-green-700 rounded-xl p-4 text-green-300">
              ✅ Ссылка отправлена на <b>{email}</b>
              <p className="text-sm mt-2 text-slate-400">Проверь почту и перейди по ссылке</p>
              <button
                onClick={() => { setSent(false); setEmail(''); }}
                className="mt-3 text-sm text-blue-400 hover:text-blue-300"
              >
                ← Ввести другой email
              </button>
            </div>
          ) : (
            <form onSubmit={handleMagicLink} className="space-y-4">
              <input
                type="email"
                placeholder="Твой email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />

              {error && (
                <div className="bg-red-900/30 border border-red-700 rounded-lg p-3 text-red-300 text-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={sending}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors"
              >
                {sending ? 'Отправка...' : 'Войти через почту'}
              </button>

              <p className="text-xs text-slate-500 text-center">
                Мы отправим ссылку для входа на твой email
              </p>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ====== ГЛАВНЫЙ ЭКРАН ======
  return (
    <div className="min-h-screen bg-slate-900 text-white pt-[env(safe-area-inset-top)]">
      <div className="max-w-5xl mx-auto p-3 sm:p-6">

        <header className="mb-6 sm:mb-8 flex flex-col sm:flex-row justify-between items-start gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
              SubZero
            </h1>
            <p className="text-slate-400 mt-1">Ноль рублей на забытые подписки</p>
            <p className="text-slate-500 text-sm">{user.email}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 text-sm">
              👥 Сравнение
            </button>
            <button className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 text-sm">
              🏆 Достижения
            </button>
            <button className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 text-sm">
              ⚙️ Настройки
            </button>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-slate-800 hover:bg-red-900/50 rounded-lg border border-slate-700 text-sm"
            >
              Выйти
            </button>
          </div>
        </header>

        <div className="mb-6 sm:mb-8 bg-gradient-to-r from-purple-600 to-pink-600 rounded-2xl p-4 sm:p-6 text-center">
          <h2 className="text-xl sm:text-2xl font-bold">🤖 AI-аналитик: найти способы сэкономить</h2>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700 animate-pulse">
                <div className="h-3 bg-slate-700 rounded w-20 mb-3"></div>
                <div className="h-8 bg-slate-700 rounded w-24"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
            <div className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700">
              <div className="text-slate-400 text-xs sm:text-sm">В месяц</div>
              <div className="text-2xl sm:text-3xl font-bold text-white mt-2">{stats.monthly?.toLocaleString() || 0} ₽</div>
            </div>
            <div className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700">
              <div className="text-slate-400 text-xs sm:text-sm">В год</div>
              <div className="text-2xl sm:text-3xl font-bold text-white mt-2">{stats.yearly?.toLocaleString() || 0} ₽</div>
            </div>
            <div className="bg-slate-800 rounded-xl p-4 sm:6 border border-slate-700">
              <div className="text-slate-400 text-xs sm:text-sm">Активных подписок</div>
              <div className="text-2xl sm:text-3xl font-bold text-white mt-2">{stats.count || 0}</div>
            </div>
          </div>
        )}

        {!isLoading && monthlyComparison && (
          <div className="mb-6 sm:mb-8 bg-slate-800/50 rounded-xl p-4 sm:p-6 border border-slate-700">
            <div className="text-slate-400 text-sm mb-2">Сравнение с прошлым месяцем</div>
            <div className="flex items-center gap-4">
              <div className="text-xl font-semibold">
                {monthlyComparison.prev_month?.toLocaleString() || 0} ₽ → {monthlyComparison.curr_month?.toLocaleString() || 0} ₽
              </div>
              <div className={`text-lg font-bold ${monthlyComparison.change_percent >= 0 ? 'text-red-400' : 'text-green-400'}`}>
                {monthlyComparison.change_percent >= 0 ? '↑' : '↓'} {Math.abs(monthlyComparison.change_percent)}%
              </div>
            </div>
          </div>
        )}

        <div className="mb-6 sm:mb-8 bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700">
          <h3 className="text-xl font-bold mb-4">📊 Расходы по категориям</h3>
          {isLoading ? (
            <div className="animate-pulse space-y-3">
              <div className="h-4 bg-slate-700 rounded w-3/4"></div>
              <div className="h-4 bg-slate-700 rounded w-1/2"></div>
            </div>
          ) : subs.length === 0 ? (
            <p className="text-slate-400 text-center py-8">Добавьте подписки, чтобы увидеть график</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(
                subs.reduce((acc, sub) => {
                  const cat = sub.category || 'Другое';
                  acc[cat] = (acc[cat] || 0) + sub.price;
                  return acc;
                }, {})
              ).map(([cat, total]) => (
                <div key={cat} className="flex justify-between items-center">
                  <span className="text-slate-300">{cat}</span>
                  <span className="font-semibold">{total.toLocaleString()} ₽</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mb-6 sm:mb-8 bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700">
          <h3 className="text-xl font-bold mb-4">➕ Добавить подписку</h3>
          <form onSubmit={addSubscription} className="space-y-4">
            <input name="name" type="text" placeholder="Название (например, Netflix)" required
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input name="price" type="number" step="0.01" placeholder="Цена в ₽" required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" />
              <input name="date" type="date" required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select name="frequency" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500">
                <option value="monthly">Ежемесячно</option>
                <option value="yearly">Ежегодно</option>
                <option value="weekly">Еженедельно</option>
              </select>
              <select name="category" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500">
                <option value="other">📦 Другое</option>
                <option value="streaming">🎬 Стриминг</option>
                <option value="software">💻 Софт</option>
                <option value="music">🎵 Музыка</option>
                <option value="cloud">☁️ Облако</option>
              </select>
            </div>
            <button type="submit" className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-8 rounded-lg">
              Добавить
            </button>
          </form>
        </div>

        <div className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-bold">📋 Мои подписки</h3>
            <button className="text-sm text-slate-400 hover:text-white">📄 Excel</button>
          </div>

          {isLoading ? (
            <div className="animate-pulse space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="h-16 bg-slate-700 rounded-lg"></div>)}
            </div>
          ) : subs.length === 0 ? (
            <p className="text-slate-400 text-center py-8">Пока нет подписок. Добавьте первую!</p>
          ) : (
            <div className="space-y-3">
              {subs.map(sub => (
                <div key={sub.id} className="flex justify-between items-center bg-slate-900/50 rounded-lg p-4 border border-slate-700/50">
                  <div>
                    <div className="font-semibold">{sub.name}</div>
                    <div className="text-sm text-slate-400">
                      {sub.price?.toLocaleString()} ₽ • {sub.next_billing_date || ''} • {sub.category || 'Другое'}
                    </div>
                  </div>
                  <button onClick={() => deleteSubscription(sub.id)} className="text-red-400 hover:text-red-300 p-2">🗑️</button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default App;