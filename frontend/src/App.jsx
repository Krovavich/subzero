import { useState, useEffect, useMemo, useRef } from 'react';
import SubscriptionChart from './SubscriptionChart';
import { getServiceIcon, getAllServiceIcons, getCategoryIcons, getLogoUrl } from './serviceIcons';
import { supabase } from './supabaseClient';
import Login from './Login';
import * as XLSX from 'xlsx';
import html2canvas from 'html2canvas';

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

// Компонент рендера иконки подписки (реальный логотип или эмодзи)
function SubscriptionIcon({ sub, size = 'md' }) {
  const iconData = sub.custom_icon
    ? { customIcon: sub.custom_icon }
    : getServiceIcon(sub.name.toLowerCase());

  const sizeClasses = {
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 sm:w-12 sm:h-12 text-xl sm:text-2xl',
    lg: 'w-16 h-16 text-3xl'
  };

  const imgSize = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-10 h-10' : 'w-7 h-7 sm:w-8 sm:h-8';

  // Если есть slug — показываем реальный SVG-логотип
  if (iconData.slug) {
    return (
      <div className={`${sizeClasses[size]} flex items-center justify-center bg-slate-900 rounded-lg overflow-hidden`}>
        <img
          src={getLogoUrl(iconData.slug, iconData.color)}
          alt={iconData.name}
          className={imgSize}
          loading="lazy"
          onError={(e) => {
            e.target.style.display = 'none';
            e.target.nextSibling.style.display = 'block';
          }}
        />
        <span className="hidden text-white font-bold">{iconData.name.charAt(0).toUpperCase()}</span>
      </div>
    );
  }

  // Если кастомная иконка (эмодзи от пользователя)
  if (iconData.customIcon) {
    return (
      <div className={`${sizeClasses[size]} flex items-center justify-center bg-slate-900 rounded-lg`}>
        <span className="text-2xl">{iconData.customIcon}</span>
      </div>
    );
  }

  // Fallback — эмодзи категории
  return (
    <div className={`${sizeClasses[size]} flex items-center justify-center bg-slate-900 rounded-lg`}>
      <span>{iconData.icon}</span>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [subs, setSubs] = useState([]);
  const [stats, setStats] = useState({ monthly: 0, yearly: 0, count: 0 });
  const [monthlyComparison, setMonthlyComparison] = useState(null);
  const [profile, setProfile] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [telegramChatId, setTelegramChatId] = useState('');
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [telegramSaved, setTelegramSaved] = useState(false);

  const [form, setForm] = useState({
    name: '', price: '', start_date: '', frequency: 'monthly', category: 'other', custom_icon: ''
  });
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '', price: '', start_date: '', frequency: 'monthly', category: 'other', custom_icon: ''
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [sortBy, setSortBy] = useState('date');

  const [analysis, setAnalysis] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);

  const [showIconPicker, setShowIconPicker] = useState(false);
  const [iconPickerMode, setIconPickerMode] = useState('add');
  const allLogos = useMemo(() => getAllServiceIcons(), []);
  const categoryIcons = useMemo(() => getCategoryIcons(), []);

  const [showAchievements, setShowAchievements] = useState(false);
  const [achievements, setAchievements] = useState(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState([]);

  const [showBenchmark, setShowBenchmark] = useState(false);
  const [benchmark, setBenchmark] = useState(null);

  const shareCardRef = useRef(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const categories = {
    streaming: '🎬 Стриминг', music: '🎵 Музыка', software: '💻 Софт',
    ai: '🤖 ИИ', cloud: '☁️ Облако', food: '🍔 Еда', other: '📦 Другое'
  };

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) setUser(session.user);
    };
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      loadData();
      loadProfile();
      loadAchievements();
      loadBenchmark();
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
      const resSubs = await fetch(`${API}/subscriptions`, { headers });
      const dataSubs = await resSubs.json();
      setSubs(Array.isArray(dataSubs) ? dataSubs : []);
      const resStats = await fetch(`${API}/stats`, { headers });
      const dataStats = await resStats.json();
      setStats(dataStats);
      const resComparison = await fetch(`${API}/monthly-comparison`, { headers });
      const dataComparison = await resComparison.json();
      setMonthlyComparison(dataComparison);
    } catch (err) {
      console.error('Ошибка загрузки:', err);
    }
  };

  const loadProfile = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API}/profile`, { headers });
      const data = await res.json();
      setProfile(data);
      setTelegramChatId(data.telegram_chat_id || '');
      setMonthlyBudget(data.monthly_budget ? String(data.monthly_budget) : '');
    } catch (err) {
      console.error('Ошибка загрузки профиля:', err);
    }
  };

  const loadAchievements = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API}/achievements`, { headers });
      const data = await res.json();
      setAchievements(data);
      if (data.newly_unlocked && data.newly_unlocked.length > 0) {
        setNewlyUnlocked(data.newly_unlocked);
        setTimeout(() => setNewlyUnlocked([]), 5000);
      }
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
      console.error('Ошибка загрузки сравнения:', err);
    }
  };

  const logAction = async (actionType) => {
    try {
      const headers = await getAuthHeaders();
      await fetch(`${API}/log_action`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action_type: actionType })
      });
      loadAchievements();
    } catch (err) {
      console.error('Ошибка логирования:', err);
    }
  };

  const saveSettings = async () => {
    try {
      const headers = await getAuthHeaders();
      await fetch(`${API}/profile`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          telegram_chat_id: telegramChatId,
          monthly_budget: monthlyBudget ? parseFloat(monthlyBudget) : null
        })
      });
      setTelegramSaved(true);
      setTimeout(() => setTelegramSaved(false), 3000);
      if (monthlyBudget) logAction('set_budget');
    } catch (err) {
      console.error('Ошибка сохранения:', err);
    }
  };

  const runAnalysis = async () => {
    setIsAnalyzing(true);
    setShowAnalysis(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API}/analyze`, { headers });
      const data = await res.json();
      setAnalysis(data);
      logAction('ai_analyze');
    } catch (err) {
      console.error('Ошибка анализа:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const addSub = async (e) => {
    e.preventDefault();
    if (!form.name || !form.price || !form.start_date) return;
    const next_payment = calculateNextPayment(form.start_date, form.frequency);
    const headers = await getAuthHeaders();

    await fetch(`${API}/subscriptions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: form.name,
        price: parseFloat(form.price),
        next_payment,
        frequency: form.frequency,
        category: form.category,
        custom_icon: form.custom_icon || null
      })
    });
    setForm({ name: '', price: '', start_date: '', frequency: 'monthly', category: 'other', custom_icon: '' });
    loadData();
    loadAchievements();
    loadBenchmark();
  };

  const deleteSub = async (id) => {
    const headers = await getAuthHeaders();
    await fetch(`${API}/subscriptions/${id}`, { method: 'DELETE', headers });
    logAction('subscription_deleted');
    loadData();
    loadAchievements();
    loadBenchmark();
    if (analysis) runAnalysis();
  };

  const startEdit = (sub) => {
    setEditingId(sub.id);
    setEditForm({
      name: sub.name,
      price: sub.price,
      start_date: sub.next_payment,
      frequency: sub.frequency,
      category: sub.category,
      custom_icon: sub.custom_icon || ''
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({ name: '', price: '', start_date: '', frequency: 'monthly', category: 'other', custom_icon: '' });
  };

  const saveEdit = async () => {
    const next_payment = calculateNextPayment(editForm.start_date, editForm.frequency);
    const headers = await getAuthHeaders();
    await fetch(`${API}/subscriptions/${editingId}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        name: editForm.name,
        price: editForm.price,
        next_payment,
        frequency: editForm.frequency,
        category: editForm.category,
        custom_icon: editForm.custom_icon || null
      })
    });
    cancelEdit();
    loadData();
    loadBenchmark();
    if (analysis) runAnalysis();
  };

  const exportToExcel = () => {
    if (filteredSubs.length === 0) return;
    const categoryNames = {
      streaming: 'Стриминг', music: 'Музыка', software: 'Софт',
      ai: 'ИИ', cloud: 'Облако', food: 'Еда', other: 'Другое'
    };
    const data = filteredSubs.map(sub => ({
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
    XLSX.writeFile(wb, `SubZero_отчёт_${new Date().toISOString().split('T')[0]}.xlsx`);
    logAction('export_excel');
  };

  const generateShareImage = async () => {
    if (!shareCardRef.current) return;
    setIsGenerating(true);
    try {
      const canvas = await html2canvas(shareCardRef.current, {
        backgroundColor: '#1e293b',
        scale: 2,
        useCORS: true,
        allowTaint: false,
        logging: false
      });
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `SubZero_мои_подписки_${new Date().toISOString().split('T')[0]}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        logAction('share_social');
      }, 'image/png');
    } catch (err) {
      console.error('Ошибка генерации картинки:', err);
      alert('Не удалось создать картинку. Попробуйте ещё раз.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSubs([]);
    setStats({ monthly: 0, yearly: 0, count: 0 });
    setMonthlyComparison(null);
    setProfile(null);
    setAnalysis(null);
    setAchievements(null);
    setBenchmark(null);
  };

  const filteredSubs = useMemo(() => {
    let result = [...subs];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(sub => sub.name.toLowerCase().includes(query));
    }

    if (filterCategory !== 'all') {
      result = result.filter(sub => sub.category === filterCategory);
    }

    if (sortBy === 'price') {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'name') {
      result.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    } else {
      result.sort((a, b) => new Date(b.next_payment) - new Date(a.next_payment));
    }

    return result;
  }, [subs, searchQuery, filterCategory, sortBy]);

  const budgetPercent = monthlyBudget && stats.monthly > 0
    ? Math.min((stats.monthly / parseFloat(monthlyBudget)) * 100, 100)
    : 0;
  const isOverBudget = monthlyBudget && stats.monthly > parseFloat(monthlyBudget);
  const isNearBudget = monthlyBudget && budgetPercent >= 80 && !isOverBudget;
  
  // Галерея иконок с реальными логотипами
  const IconPicker = ({ onSelect, currentIcon }) => {
    const [searchIcon, setSearchIcon] = useState('');

    const filteredLogos = allLogos.filter(icon =>
      icon.name.toLowerCase().includes(searchIcon.toLowerCase()) ||
      icon.key.toLowerCase().includes(searchIcon.toLowerCase())
    );

    return (
      <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setShowIconPicker(false)}>
        <div
          className="bg-slate-800 rounded-xl p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto border border-slate-700"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-white">Выберите логотип сервиса</h3>
            <button onClick={() => setShowIconPicker(false)} className="text-slate-400 hover:text-white text-xl">✕</button>
          </div>

          <input
            type="text"
            placeholder="Поиск: Netflix, Яндекс, МТС, Spotify..."
            value={searchIcon}
            onChange={(e) => setSearchIcon(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 mb-4 focus:outline-none focus:border-blue-500 text-white text-sm"
          />

          {filteredLogos.length > 0 && (
            <div className="mb-4">
              <div className="text-xs text-slate-400 mb-2">Реальные логотипы ({filteredLogos.length}):</div>
              <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
                {filteredLogos.map((icon) => (
                  <button
                    key={icon.key}
                    onClick={() => {
                      onSelect(icon.slug);
                      setShowIconPicker(false);
                    }}
                    className={`flex flex-col items-center p-2 rounded-lg transition ${
                      currentIcon === icon.slug
                        ? 'bg-blue-600 border-2 border-blue-400'
                        : 'bg-slate-700 hover:bg-slate-600 border-2 border-transparent'
                    }`}
                    title={icon.name}
                  >
                    <img
                      src={icon.logoUrl}
                      alt={icon.name}
                      className="w-8 h-8 mb-1"
                      loading="lazy"
                    />
                    <span className="text-xs text-slate-300 truncate w-full text-center">{icon.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchIcon === '' && (
            <div>
              <div className="text-xs text-slate-400 mb-2">Категории:</div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {categoryIcons.map((icon) => (
                  <button
                    key={icon.key}
                    onClick={() => {
                      onSelect(icon.icon);
                      setShowIconPicker(false);
                    }}
                    className="flex flex-col items-center p-2 rounded-lg bg-slate-700 hover:bg-slate-600 transition"
                  >
                    <span className="text-2xl mb-1">{icon.icon}</span>
                    <span className="text-xs text-slate-300">{icon.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (!user) return <Login onLogin={setUser} />;

  return (
    <div className="min-h-screen p-3 sm:p-6 max-w-5xl mx-auto overflow-x-hidden">
      {showIconPicker && (
        <IconPicker
          onSelect={(icon) => {
            if (iconPickerMode === 'add') {
              setForm(prev => ({ ...prev, custom_icon: icon }));
            } else {
              setEditForm(prev => ({ ...prev, custom_icon: icon }));
            }
          }}
          currentIcon={iconPickerMode === 'add' ? form.custom_icon : editForm.custom_icon}
        />
      )}

      {newlyUnlocked.length > 0 && (
        <div className="fixed top-4 right-4 z-50 bg-gradient-to-r from-yellow-500 to-orange-500 text-white px-6 py-4 rounded-xl shadow-2xl animate-pulse">
          <div className="font-bold text-lg">🏆 Новое достижение!</div>
          <div className="text-sm mt-1">
            {newlyUnlocked.map(key => {
              const ach = achievements?.achievements.find(a => a.key === key);
              return ach ? ach.title : key;
            }).join(', ')}
          </div>
        </div>
      )}

      <header className="mb-6 sm:mb-8 flex justify-between items-start">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">SubZero</h1>
          <p className="text-slate-400 mt-2 text-sm sm:text-base">Ноль рублей на забытые подписки</p>
          <p className="text-slate-500 text-xs mt-1">{user.email}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setShowBenchmark(!showBenchmark)}
            className="text-slate-400 hover:text-white text-sm px-3 py-1 rounded border border-slate-700 hover:border-slate-500 transition"
          >
            👥 Сравнение
          </button>
          <button
            onClick={() => setShowAchievements(!showAchievements)}
            className="text-slate-400 hover:text-white text-sm px-3 py-1 rounded border border-slate-700 hover:border-slate-500 transition"
          >
            🏆 Достижения
          </button>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="text-slate-400 hover:text-white text-sm px-3 py-1 rounded border border-slate-700 hover:border-slate-500 transition"
          >
            ⚙️ Настройки
          </button>
          <button
            onClick={handleLogout}
            className="text-slate-400 hover:text-white text-sm px-3 py-1 rounded border border-slate-700 hover:border-slate-500 transition"
          >
            Выйти
          </button>
        </div>
      </header>
      
      {showBenchmark && benchmark && (
        <div className={`rounded-xl p-4 sm:p-6 border mb-6 ${
          benchmark.status_color === 'red' ? 'bg-red-900/20 border-red-700'
            : benchmark.status_color === 'yellow' ? 'bg-yellow-900/20 border-yellow-700'
              : 'bg-green-900/20 border-green-700'
        }`}>
          <div className="flex justify-between items-start mb-4">
            <div>
              <h2 className="text-xl font-bold text-white">👥 Сравнение с другими</h2>
              <p className="text-slate-400 text-sm mt-1">Анонимная статистика {benchmark.total_users} пользователей</p>
            </div>
            <button onClick={() => setShowBenchmark(false)} className="text-slate-400 hover:text-white text-sm px-3 py-1 rounded border border-slate-700 hover:border-slate-500 transition">✕ Закрыть</button>
          </div>
          <div className={`text-lg font-bold mb-4 ${
            benchmark.status_color === 'red' ? 'text-red-400' : benchmark.status_color === 'yellow' ? 'text-yellow-400' : 'text-green-400'
          }`}>{benchmark.status_text}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-slate-900/50 rounded-lg p-4">
              <div className="text-slate-400 text-sm mb-2">Ваши расходы в месяц</div>
              <div className="text-2xl font-bold text-white">{benchmark.user_monthly} ₽</div>
            </div>
            <div className="bg-slate-900/50 rounded-lg p-4">
              <div className="text-slate-400 text-sm mb-2">Среднее по всем</div>
              <div className="text-2xl font-bold text-white">{benchmark.global_avg_monthly} ₽</div>
            </div>
            <div className="bg-slate-900/50 rounded-lg p-4">
              <div className="text-slate-400 text-sm mb-2">Медиана (50%)</div>
              <div className="text-2xl font-bold text-white">{benchmark.global_median_monthly} ₽</div>
            </div>
            <div className="bg-slate-900/50 rounded-lg p-4">
              <div className="text-slate-400 text-sm mb-2">Ваш процентиль</div>
              <div className="text-2xl font-bold text-white">{benchmark.percentile}%</div>
              <div className="text-xs text-slate-500 mt-1">Вы тратите больше, чем {benchmark.percentile}% пользователей</div>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-700">
            <div className="text-sm text-slate-400 mb-2">Распределение расходов:</div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">25%: {benchmark.global_p25}₽</span>
              <span className="text-slate-600">→</span>
              <span className="text-slate-400">50%: {benchmark.global_median_monthly}₽</span>
              <span className="text-slate-600">→</span>
              <span className="text-slate-500">75%: {benchmark.global_p75}₽</span>
            </div>
          </div>
        </div>
      )}

      {showAchievements && achievements && (
        <div className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-yellow-500/30 mb-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-xl font-bold text-white">🏆 Достижения</h2>
              <p className="text-slate-400 text-sm mt-1">Получено: {achievements.total_unlocked} / {achievements.total_available}</p>
            </div>
            <button onClick={() => setShowAchievements(false)} className="text-slate-400 hover:text-white text-sm px-3 py-1 rounded border border-slate-700 hover:border-slate-500 transition">✕ Закрыть</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {achievements.achievements.map((ach) => (
              <div key={ach.key} className={`rounded-lg p-4 border transition ${
                ach.unlocked ? 'bg-gradient-to-br from-yellow-900/20 to-orange-900/20 border-yellow-500/50' : 'bg-slate-900/50 border-slate-700 opacity-60'
              }`}>
                <div className="flex items-start gap-3">
                  <div className={`text-3xl ${ach.unlocked ? '' : 'grayscale'}`}>{ach.icon}</div>
                  <div className="flex-1">
                    <div className="font-semibold text-white text-sm">{ach.title}</div>
                    <div className="text-slate-400 text-xs mt-1">{ach.description}</div>
                    {!ach.unlocked && (
                      <div className="mt-2">
                        <div className="w-full bg-slate-700 rounded-full h-2">
                          <div className="bg-blue-500 h-2 rounded-full transition-all" style={{ width: `${(ach.progress / ach.total) * 100}%` }}></div>
                        </div>
                        <div className="text-xs text-slate-500 mt-1">{ach.progress} / {ach.total}</div>
                      </div>
                    )}
                    {ach.unlocked && ach.unlocked_at && (
                      <div className="text-xs text-yellow-400 mt-2">✅ Получено {new Date(ach.unlocked_at).toLocaleDateString('ru-RU')}</div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showSettings && (
        <div className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700 mb-6">
          <h2 className="text-lg font-semibold mb-4">⚙️ Настройки</h2>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-slate-400 block mb-1">🔔 Telegram Chat ID</label>
              <input
                type="text"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="Введите ваш Chat ID"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white text-sm"
              />
              <div className="mt-2">
                <a
                  href="https://t.me/userinfobot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
                  </svg>
                  Узнать Chat ID в Telegram
                </a>
                <p className="text-xs text-slate-500 mt-2">
                  Напишите боту <strong className="text-slate-400">@userinfobot</strong> — он пришлёт ваш Chat ID
                </p>
              </div>
            </div>
            <div>
              <label className="text-sm text-slate-400 block mb-1">💰 Бюджет на месяц (₽)</label>
              <input
                type="number"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                placeholder="Например: 5000"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 text-white text-sm"
              />
            </div>
            <button
              onClick={saveSettings}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
            >
              {telegramSaved ? '✅ Сохранено!' : '💾 Сохранить настройки'}
            </button>
          </div>
        </div>
      )}

      {monthlyBudget && parseFloat(monthlyBudget) > 0 && (
        <div className={`rounded-xl p-4 sm:p-6 border mb-6 sm:mb-8 ${
          isOverBudget ? 'bg-red-900/20 border-red-700' : isNearBudget ? 'bg-yellow-900/20 border-yellow-700' : 'bg-slate-800 border-slate-700'
        }`}>
          <div className="flex justify-between items-center mb-3">
            <span className="text-sm text-slate-400">Бюджет на месяц</span>
            <span className={`font-bold ${isOverBudget ? 'text-red-400' : isNearBudget ? 'text-yellow-400' : 'text-green-400'}`}>{stats.monthly} ₽ / {monthlyBudget} ₽</span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-3 mb-2">
            <div className={`h-3 rounded-full transition-all duration-500 ${isOverBudget ? 'bg-red-500' : isNearBudget ? 'bg-yellow-500' : 'bg-green-500'}`} style={{ width: `${budgetPercent}%` }}></div>
          </div>
          <div className="text-xs text-slate-400">
            {isOverBudget ? `⚠️ Превышен бюджет на ${(stats.monthly - parseFloat(monthlyBudget)).toFixed(0)} ₽!` : isNearBudget ? `⚡ Осталось ${(parseFloat(monthlyBudget) - stats.monthly).toFixed(0)} ₽ до лимита` : `✅ Использовано ${budgetPercent.toFixed(0)}% бюджета`}
          </div>
        </div>
      )}

      {subs.length > 0 && (
        <div className="mb-6 sm:mb-8">
          {!showAnalysis ? (
            <button onClick={runAnalysis} disabled={isAnalyzing} className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 text-white px-6 py-4 rounded-xl text-base font-bold transition flex items-center justify-center gap-3 shadow-lg">
              {isAnalyzing ? '⏳ Анализирую подписки...' : '🤖 AI-аналитик: найти способы сэкономить'}
            </button>
          ) : analysis && (
            <div className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-purple-500/30">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-xl font-bold text-white">🤖 Анализ подписок</h2>
                  <p className="text-slate-400 text-sm mt-1">Найдено {analysis.recommendations.length} рекомендаций</p>
                </div>
                <button onClick={() => setShowAnalysis(false)} className="text-slate-400 hover:text-white text-sm px-3 py-1 rounded border border-slate-700 hover:border-slate-500 transition">✕ Закрыть</button>
              </div>
              {analysis.total_potential_savings > 0 && (
                <div className="bg-green-900/20 border border-green-700 rounded-lg p-4 mb-4">
                  <div className="text-green-400 font-bold text-lg">💰 Потенциальная экономия: {analysis.total_potential_savings} ₽/мес</div>
                  <div className="text-green-400/70 text-sm mt-1">{Math.round(analysis.total_potential_savings * 12)} ₽/год</div>
                </div>
              )}
              <div className="space-y-3">
                {analysis.recommendations.map((rec, idx) => (
                  <div key={idx} className={`rounded-lg p-4 border ${
                    rec.type === 'save' ? 'bg-red-900/10 border-red-700/50' : rec.type === 'optimize' ? 'bg-blue-900/10 border-blue-700/50' : 'bg-yellow-900/10 border-yellow-700/50'
                  }`}>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="font-semibold text-white text-sm">{rec.title}</div>
                        <div className="text-slate-300 text-xs mt-1">{rec.message}</div>
                      </div>
                      <div className="text-green-400 font-bold text-sm ml-3 whitespace-nowrap">+{rec.savings} ₽/мес</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <div className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700">
          <div className="text-slate-400 text-xs sm:text-sm">В месяц</div>
          <div className="text-2xl sm:text-3xl font-bold text-white mt-2">{stats.monthly} ₽</div>
        </div>
        <div className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700">
          <div className="text-slate-400 text-xs sm:text-sm">В год</div>
          <div className="text-2xl sm:text-3xl font-bold text-white mt-2">{stats.yearly} ₽</div>
        </div>
        <div className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700">
          <div className="text-slate-400 text-xs sm:text-sm">Активных подписок</div>
          <div className="text-2xl sm:text-3xl font-bold text-white mt-2">{stats.count}</div>
        </div>
      </div>
      
      {monthlyComparison && (
        <div className={`rounded-xl p-4 sm:p-6 border mb-6 sm:mb-8 ${
          monthlyComparison.change_percent > 0 ? 'bg-red-900/20 border-red-700' : monthlyComparison.change_percent < 0 ? 'bg-green-900/20 border-green-700' : 'bg-slate-800 border-slate-700'
        }`}>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="text-slate-400 text-xs sm:text-sm">Сравнение с прошлым месяцем</div>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-lg sm:text-xl font-bold text-white">{monthlyComparison.last_month} ₽</span>
                <span className="text-slate-400 text-sm">→</span>
                <span className="text-lg sm:text-xl font-bold text-white">{monthlyComparison.current_month} ₽</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {monthlyComparison.change_percent > 0 ? (
                <><span className="text-red-400 text-2xl">↑</span><span className="text-red-400 font-bold text-lg">+{monthlyComparison.change_percent}%</span></>
              ) : monthlyComparison.change_percent < 0 ? (
                <><span className="text-green-400 text-2xl">↓</span><span className="text-green-400 font-bold text-lg">{monthlyComparison.change_percent}%</span></>
              ) : (
                <span className="text-slate-400 font-bold text-lg">Без изменений</span>
              )}
            </div>
          </div>
        </div>
      )}

      <SubscriptionChart subscriptions={subs} />

      {subs.length > 0 && (
        <div className="flex justify-end mb-4">
          <button onClick={generateShareImage} disabled={isGenerating} className="bg-purple-600 hover:bg-purple-700 disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2">
            {isGenerating ? '⏳ Генерация...' : '📤 Поделиться в соцсетях'}
          </button>
        </div>
      )}

      <div ref={shareCardRef} className="fixed left-[-9999px] top-0 w-[600px] bg-slate-900 p-8 rounded-2xl" style={{ fontFamily: 'system-ui, sans-serif' }}>
        <div className="text-center mb-6">
          <div className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent mb-2">SubZero</div>
          <div className="text-slate-400 text-sm">Ноль рублей на забытые подписки</div>
        </div>
        <div className="bg-slate-800 rounded-xl p-6 mb-6 border border-slate-700">
          <div className="text-slate-400 text-sm mb-2">Я трачу в месяц на подписки:</div>
          <div className="text-5xl font-bold text-white">{stats.monthly} ₽</div>
          <div className="text-slate-400 text-sm mt-2">{stats.count} активных подписок</div>
        </div>
        <div className="space-y-3 mb-6">
          {subs.slice(0, 5).map(sub => (
            <div key={sub.id} className="flex justify-between items-center bg-slate-800/50 rounded-lg p-3">
              <div className="flex items-center gap-3">
                <SubscriptionIcon sub={sub} size="sm" />
                <span className="text-white font-medium">{sub.name}</span>
              </div>
              <span className="text-blue-400 font-bold">{sub.price} ₽</span>
            </div>
          ))}
          {subs.length > 5 && <div className="text-center text-slate-400 text-sm">+ ещё {subs.length - 5} подписок</div>}
        </div>
        <div className="text-center text-slate-500 text-xs pt-4 border-t border-slate-700">
          Посчитано в SubZero • krovavich.github.io/subzero
        </div>
      </div>

      <form onSubmit={addSub} className="bg-slate-800 rounded-xl p-4 sm:p-6 border border-slate-700 mb-6 sm:mb-8">
        <h2 className="text-lg sm:text-xl font-semibold mb-4">➕ Добавить подписку</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => { setIconPickerMode('add'); setShowIconPicker(true); }}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 hover:border-blue-500 transition flex-shrink-0 w-12 flex items-center justify-center overflow-hidden"
              title="Выбрать логотип"
            >
              {form.custom_icon && !form.custom_icon.startsWith('🎬') && !form.custom_icon.startsWith('🎵') && !form.custom_icon.startsWith('💻') && !form.custom_icon.startsWith('🤖') && !form.custom_icon.startsWith('☁️') && !form.custom_icon.startsWith('🍔') && !form.custom_icon.startsWith('📦') ? (
                <img
                  src={getLogoUrl(form.custom_icon, 'ffffff')}
                  alt="icon"
                  className="w-6 h-6"
                  onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }}
                />
              ) : null}
              <span className={form.custom_icon && !form.custom_icon.startsWith('🎬') && !form.custom_icon.startsWith('🎵') && !form.custom_icon.startsWith('💻') && !form.custom_icon.startsWith('🤖') && !form.custom_icon.startsWith('☁️') && !form.custom_icon.startsWith('🍔') && !form.custom_icon.startsWith('📦') ? 'hidden' : 'text-xl'}>🖼️</span>
            </button>
            <input
              type="text"
              placeholder="Название (например, Netflix)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 sm:px-4 py-2 focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base"
            />
          </div>

          <input type="number" step="0.01" placeholder="Цена в ₽" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="bg-slate-900 border border-slate-700 rounded-lg px-3 sm:px-4 py-2 focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base" />
          <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="bg-slate-900 border border-slate-700 rounded-lg px-3 sm:px-4 py-2 focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base" />
          <select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })} className="bg-slate-900 border border-slate-700 rounded-lg px-3 sm:px-4 py-2 focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base">
            <option value="monthly">Ежемесячно</option>
            <option value="yearly">Ежегодно</option>
          </select>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="bg-slate-900 border border-slate-700 rounded-lg px-3 sm:px-4 py-2 focus:outline-none focus:border-blue-500 text-white text-sm sm:text-base">
            {Object.entries(categories).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
          </select>
        </div>
        <button type="submit" className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2 rounded-lg transition text-sm sm:text-base">Добавить</button>
      </form>
      
      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 sm:p-6 border-b border-slate-700 gap-3">
          <h2 className="text-lg sm:text-xl font-semibold">📋 Мои подписки</h2>
          <button onClick={exportToExcel} disabled={filteredSubs.length === 0} className="bg-green-600 hover:bg-green-700 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold px-3 sm:px-4 py-2 rounded-lg transition flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" /></svg>
            Excel
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-900/30">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" placeholder="🔍 Поиск по названию..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500 text-white text-sm" />
            <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500 text-white text-sm">
              <option value="all">Все категории</option>
              {Object.entries(categories).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500 text-white text-sm">
              <option value="date">По дате списания</option>
              <option value="price">По цене (дорогие сначала)</option>
              <option value="name">По названию (А-Я)</option>
            </select>
          </div>
        </div>

        {filteredSubs.length === 0 ? (
          <div className="p-6 text-slate-400 text-center text-sm sm:text-base">
            {subs.length === 0 ? 'Пока нет подписок. Добавьте первую!' : 'Ничего не найдено по выбранным фильтрам'}
          </div>
        ) : (
          <ul className="divide-y divide-slate-700">
            {filteredSubs.map(sub => {
              const iconData = sub.custom_icon
                ? { customIcon: sub.custom_icon, name: sub.name }
                : getServiceIcon(sub.name.toLowerCase());

              if (editingId === sub.id) {
                return (
                  <li key={sub.id} className="p-3 sm:p-4 bg-slate-900/50">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 mb-3">
                      <div className="flex gap-2 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => { setIconPickerMode('edit'); setShowIconPicker(true); }}
                          className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 hover:border-blue-500 transition flex-shrink-0 w-12 flex items-center justify-center overflow-hidden"
                          title="Выбрать логотип"
                        >
                          {editForm.custom_icon && !editForm.custom_icon.startsWith('🎬') && !editForm.custom_icon.startsWith('🎵') && !editForm.custom_icon.startsWith('💻') && !editForm.custom_icon.startsWith('🤖') && !editForm.custom_icon.startsWith('☁️') && !editForm.custom_icon.startsWith('🍔') && !editForm.custom_icon.startsWith('📦') ? (
                            <img
                              src={getLogoUrl(editForm.custom_icon, 'ffffff')}
                              alt="icon"
                              className="w-6 h-6"
                              onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }}
                            />
                          ) : null}
                          <span className={editForm.custom_icon && !editForm.custom_icon.startsWith('🎬') && !editForm.custom_icon.startsWith('🎵') && !editForm.custom_icon.startsWith('💻') && !editForm.custom_icon.startsWith('🤖') && !editForm.custom_icon.startsWith('☁️') && !editForm.custom_icon.startsWith('🍔') && !editForm.custom_icon.startsWith('📦') ? 'hidden' : 'text-xl'}>🖼️</span>
                        </button>
                        <input type="text" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500 text-sm" placeholder="Название" />
                      </div>

                      <input type="number" step="0.01" value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: parseFloat(e.target.value) })} className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500 text-sm" placeholder="Цена" />
                      <input type="date" value={editForm.start_date} onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })} className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500 text-sm" />
                      <select value={editForm.frequency} onChange={(e) => setEditForm({ ...editForm, frequency: e.target.value })} className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500 text-sm">
                        <option value="monthly">Ежемесячно</option>
                        <option value="yearly">Ежегодно</option>
                      </select>
                      <select value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500 text-sm">
                        {Object.entries(categories).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
                      </select>
                    </div>
                    <div className="text-xs text-slate-400 mb-3">💡 Следующее списание: <strong>{editForm.start_date ? calculateNextPayment(editForm.start_date, editForm.frequency) : '—'}</strong></div>
                    <div className="flex gap-2">
                      <button onClick={saveEdit} className="bg-green-600 hover:bg-green-700 text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition flex-1">💾 Сохранить</button>
                      <button onClick={cancelEdit} className="bg-slate-600 hover:bg-slate-700 text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition flex-1">❌ Отмена</button>
                    </div>
                  </li>
                );
              }

              return (
                <li key={sub.id} className="p-3 sm:p-4 hover:bg-slate-700/50 transition">
                  <div className="flex items-start gap-3">
                    <SubscriptionIcon sub={sub} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-white text-sm sm:text-base truncate">{sub.name}</div>
                      <div className="text-xs sm:text-sm text-slate-400 mt-1">
                        {iconData.name} · {sub.frequency === 'monthly' ? 'ежемесячно' : 'ежегодно'}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 whitespace-nowrap">Следующее списание: {sub.next_payment}</div>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <div className="text-lg sm:text-xl font-bold text-white whitespace-nowrap">{sub.price} ₽</div>
                      <div className="flex gap-1 sm:gap-2 mt-2 justify-end">
                        <button onClick={() => startEdit(sub)} className="text-blue-400 hover:text-blue-300 text-xs sm:text-sm font-medium px-2 sm:px-3 py-1 rounded hover:bg-blue-400/10 transition">✏️</button>
                        <button onClick={() => deleteSub(sub.id)} className="text-red-400 hover:text-red-300 text-xs sm:text-sm font-medium px-2 sm:px-3 py-1 rounded hover:bg-red-400/10 transition">🗑️</button>
                      </div>
                    </div>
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