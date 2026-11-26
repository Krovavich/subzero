import { useState, useEffect } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

export default function App() {
  const [subs, setSubs] = useState([]);
  const [stats, setStats] = useState({ monthly: 0, yearly: 0, count: 0 });
  const [form, setForm] = useState({
    name: '', price: '', next_payment: '', frequency: 'monthly', category: 'other'
  });

  const loadData = async () => {
    const resSubs = await fetch(`${API}/subscriptions`);
    const dataSubs = await resSubs.json();
    setSubs(dataSubs);
    const resStats = await fetch(`${API}/stats`);
    const dataStats = await resStats.json();
    setStats(dataStats);
  };

  useEffect(() => { loadData(); }, []);

  const addSub = async (e) => {
    e.preventDefault();
    if (!form.name || !form.price || !form.next_payment) return;
    await fetch(`${API}/subscriptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, price: parseFloat(form.price) })
    });
    setForm({ name: '', price: '', next_payment: '', frequency: 'monthly', category: 'other' });
    loadData();
  };

  const deleteSub = async (id) => {
    await fetch(`${API}/subscriptions/${id}`, { method: 'DELETE' });
    loadData();
  };

  const categories = {
    streaming: '🎬 Стриминг', music: '🎵 Музыка', software: '💻 Софт',
    ai: '🤖 ИИ', cloud: '☁️ Облако', food: '🍔 Еда', other: '📦 Другое'
  };

  return (
    <div className="min-h-screen p-6 max-w-5xl mx-auto">
      <header className="mb-8">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</h1>
        <p className="text-slate-400 mt-2">Ноль рублей на забытые подписки</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <div className="text-slate-400 text-sm">В месяц</div>
          <div className="text-3xl font-bold text-white mt-2">{stats.monthly} ₽</div>
        </div>
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <div className="text-slate-400 text-sm">В год</div>
          <div className="text-3xl font-bold text-white mt-2">{stats.yearly} ₽</div>
        </div>
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <div className="text-slate-400 text-sm">Активных подписок</div>
          <div className="text-3xl font-bold text-white mt-2">{stats.count}</div>
        </div>
      </div>

      <form onSubmit={addSub} className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
        <h2 className="text-xl font-semibold mb-4">➕ Добавить подписку</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input type="text" placeholder="Название (например, Netflix)" value={form.name}
            onChange={(e) => setForm({...form, name: e.target.value})}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white" />
          <input type="number" step="0.01" placeholder="Цена в ₽" value={form.price}
            onChange={(e) => setForm({...form, price: e.target.value})}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white" />
          <input type="date" value={form.next_payment}
            onChange={(e) => setForm({...form, next_payment: e.target.value})}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white" />
          <select value={form.frequency} onChange={(e) => setForm({...form, frequency: e.target.value})}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white">
            <option value="monthly">Ежемесячно</option>
            <option value="yearly">Ежегодно</option>
          </select>
          <select value={form.category} onChange={(e) => setForm({...form, category: e.target.value})}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white md:col-span-2">
            {Object.entries(categories).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
          </select>
        </div>
        <button type="submit" className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2 rounded-lg transition">Добавить</button>
      </form>

      <div className="bg-slate-800 rounded-xl border border-slate-700">
        <h2 className="text-xl font-semibold p-6 border-b border-slate-700">📋 Мои подписки</h2>
        {subs.length === 0 ? (
          <div className="p-6 text-slate-400 text-center">Пока нет подписок. Добавьте первую!</div>
        ) : (
          <ul>
            {subs.map(sub => (
              <li key={sub.id} className="flex items-center justify-between p-4 border-b border-slate-700 last:border-0 hover:bg-slate-700/50">
                <div className="flex-1">
                  <div className="font-semibold">{sub.name}</div>
                  <div className="text-sm text-slate-400">
                    {categories[sub.category] || '📦 Другое'} · {sub.frequency === 'monthly' ? 'ежемесячно' : 'ежегодно'}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Следующее списание: {sub.next_payment}</div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-xl font-bold text-white">{sub.price} ₽</div>
                  <button onClick={() => deleteSub(sub.id)} className="text-red-400 hover:text-red-300 text-sm font-medium">Удалить</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}