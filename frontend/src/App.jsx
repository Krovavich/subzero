import { useState, useEffect } from 'react';
import SubscriptionChart from './SubscriptionChart';
import { getServiceIcon } from './serviceIcons';
import * as XLSX from 'xlsx';

const API = 'https://subzero-production-e39e3fe3.up.railway.app/api';

function calculateNextPayment(startDate, frequency) {
  const date = new Date(startDate);
  if (frequency === 'monthly') {
    date.setMonth(date.getMonth() + 1);
  } else if (frequency === 'yearly') {
    date.setFullYear(date.getFullYear() + 1);
  }
  return date.toISOString().split('T')[0];
}

export default function App() {
  const [subs, setSubs] = useState([]);
  const [stats, setStats] = useState({ monthly: 0, yearly: 0, count: 0 });
  const [form, setForm] = useState({
    name: '', price: '', start_date: '', frequency: 'monthly', category: 'other'
  });
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '', price: '', next_payment: '', frequency: 'monthly', category: 'other'
  });

  const categories = {
    streaming: '🎬 Стриминг', music: '🎵 Музыка', software: '💻 Софт',
    ai: '🤖 ИИ', cloud: '☁️ Облако', food: '🍔 Еда', other: '📦 Другое'
  };

  const loadData = async () => {
    try {
      const resSubs = await fetch(`${API}/subscriptions`);
      const dataSubs = await resSubs.json();
      setSubs(dataSubs);
      const resStats = await fetch(`${API}/stats`);
      const dataStats = await resStats.json();
      setStats(dataStats);
    } catch (err) {
      console.error('Ошибка загрузки:', err);
    }
  };

  useEffect(() => { loadData(); }, []);

  const addSub = async (e) => {
    e.preventDefault();
    if (!form.name || !form.price || !form.start_date) return;

    const next_payment = calculateNextPayment(form.start_date, form.frequency);

    await fetch(`${API}/subscriptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name,
        price: parseFloat(form.price),
        next_payment: next_payment,
        frequency: form.frequency,
        category: form.category
      })
    });
    setForm({ name: '', price: '', start_date: '', frequency: 'monthly', category: 'other' });
    loadData();
  };

  const deleteSub = async (id) => {
    await fetch(`${API}/subscriptions/${id}`, { method: 'DELETE' });
    loadData();
  };

  const startEdit = (sub) => {
    setEditingId(sub.id);
    setEditForm({
      name: sub.name,
      price: sub.price,
      next_payment: sub.next_payment,
      frequency: sub.frequency,
      category: sub.category
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({ name: '', price: '', next_payment: '', frequency: 'monthly', category: 'other' });
  };

  const saveEdit = async () => {
    await fetch(`${API}/subscriptions/${editingId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editForm)
    });
    cancelEdit();
    loadData();
  };

  const exportToExcel = () => {
    if (subs.length === 0) return;

    const categoryNames = {
      streaming: 'Стриминг', music: 'Музыка', software: 'Софт',
      ai: 'ИИ', cloud: 'Облако', food: 'Еда', other: 'Другое'
    };

    const data = subs.map(sub => ({
      'Название': sub.name,
      'Категория': categoryNames[sub.category] || 'Другое',
      'Частота': sub.frequency === 'monthly' ? 'Ежемесячно' : 'Ежегодно',
      'Цена, ₽': sub.price,
      'Следующее списание': sub.next_payment
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [{ wch: 20 }, { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 20 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Подписки');

    const fileName = `SubZero_отчёт_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  return (
    <div className="min-h-screen p-6 max-w-5xl mx-auto">
      <header className="mb-8">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</h1>
        <p className="text-slate-400 mt-2">Ноль рублей на забытые подписки</p>
      </header>

      {/* Карточки статистики */}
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

      {/* График расходов */}
      <SubscriptionChart subscriptions={subs} />

      {/* Форма добавления */}
      <form onSubmit={addSub} className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
        <h2 className="text-xl font-semibold mb-4">➕ Добавить подписку</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input type="text" placeholder="Название (например, Netflix)" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white" />
          <input type="number" step="0.01" placeholder="Цена в ₽" value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white" />
          <input type="date" value={form.start_date}
            onChange={(e) => setForm({ ...form, start_date: e.target.value })}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white" />
          <select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white">
            <option value="monthly">Ежемесячно</option>
            <option value="yearly">Ежегодно</option>
          </select>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white md:col-span-2">
            {Object.entries(categories).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
          </select>
        </div>
        <button type="submit" className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2 rounded-lg transition">Добавить</button>
      </form>

      {/* Список подписок */}
      <div className="bg-slate-800 rounded-xl border border-slate-700">
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <h2 className="text-xl font-semibold">📋 Мои подписки</h2>
          <button
            onClick={exportToExcel}
            disabled={subs.length === 0}
            className="bg-green-600 hover:bg-green-700 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-semibold px-4 py-2 rounded-lg transition flex items-center gap-2"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
            </svg>
            Скачать Excel
          </button>
        </div>

        {subs.length === 0 ? (
          <div className="p-6 text-slate-400 text-center">Пока нет подписок. Добавьте первую!</div>
        ) : (
          <ul>
            {subs.map(sub => {
              const iconData = getServiceIcon(sub.name.toLowerCase()) || getServiceIcon(sub.category);

              if (editingId === sub.id) {
                return (
                  <li key={sub.id} className="p-4 border-b border-slate-700 bg-slate-900/50">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                        placeholder="Название"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={editForm.price}
                        onChange={(e) => setEditForm({ ...editForm, price: parseFloat(e.target.value) })}
                        className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                        placeholder="Цена"
                      />
                      <input
                        type="date"
                        value={editForm.next_payment}
                        onChange={(e) => setEditForm({ ...editForm, next_payment: e.target.value })}
                        className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                      />
                      <select
                        value={editForm.frequency}
                        onChange={(e) => setEditForm({ ...editForm, frequency: e.target.value })}
                        className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                      >
                        <option value="monthly">Ежемесячно</option>
                        <option value="yearly">Ежегодно</option>
                      </select>
                      <select
                        value={editForm.category}
                        onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                        className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500 md:col-span-2"
                      >
                        {Object.entries(categories).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={saveEdit}
                        className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
                      >
                        💾 Сохранить
                      </button>
                      <button
                        onClick={cancelEdit}
                        className="bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
                      >
                        ❌ Отмена
                      </button>
                    </div>
                  </li>
                );
              }

              return (
                <li key={sub.id} className="flex items-center gap-4 p-4 border-b border-slate-700 last:border-0 hover:bg-slate-700/50 transition">
                  <div className="flex-shrink-0 w-12 h-12 flex items-center justify-center bg-slate-900 rounded-lg">
                    {iconData.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-white truncate">{sub.name}</div>
                    <div className="text-sm text-slate-400">
                      {iconData.name} · {sub.frequency === 'monthly' ? 'ежемесячно' : 'ежегодно'}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">Следующее списание: {sub.next_payment}</div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-xl font-bold text-white">{sub.price} ₽</div>
                    <button
                      onClick={() => startEdit(sub)}
                      className="text-blue-400 hover:text-blue-300 text-sm font-medium px-3 py-1 rounded hover:bg-blue-400/10 transition"
                    >
                      ✏️ Изменить
                    </button>
                    <button
                      onClick={() => deleteSub(sub.id)}
                      className="text-red-400 hover:text-red-300 text-sm font-medium px-3 py-1 rounded hover:bg-red-400/10 transition"
                    >
                      Удалить
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}