import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#ef4444', '#6366f1'];

export default function SubscriptionChart({ subscriptions }) {
  // Группируем подписки по категориям
  const categoryData = {};
  
  subscriptions.forEach(sub => {
    const cat = sub.category || 'other';
    if (!categoryData[cat]) {
      categoryData[cat] = { name: getCategoryName(cat), value: 0 };
    }
    categoryData[cat].value += sub.price;
  });

  const data = Object.values(categoryData);

  if (data.length === 0) {
    return (
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
        <h2 className="text-xl font-semibold mb-4">📊 Расходы по категориям</h2>
        <p className="text-slate-400 text-center py-8">Добавьте подписки, чтобы увидеть график</p>
      </div>
    );
  }

  function getCategoryName(cat) {
    const names = {
      streaming: '🎬 Стриминг',
      music: '🎵 Музыка',
      software: '💻 Софт',
      ai: '🤖 ИИ',
      cloud: '☁️ Облако',
      food: '🍔 Еда',
      other: '📦 Другое'
    };
    return names[cat] || '📦 Другое';
  }

  return (
    <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
      <h2 className="text-xl font-semibold mb-4">📊 Расходы по категориям</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        {/* График */}
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                labelLine={false}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                formatter={(value) => `${value} ₽`}
                contentStyle={{ 
                  backgroundColor: '#1e293b', 
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#fff'
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Легенда */}
        <div className="space-y-3">
          {data.map((item, index) => (
            <div key={index} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div 
                  className="w-4 h-4 rounded-full" 
                  style={{ backgroundColor: COLORS[index % COLORS.length] }}
                />
                <span className="text-slate-300">{item.name}</span>
              </div>
              <span className="font-bold text-white">{item.value} ₽</span>
            </div>
          ))}
          
          <div className="border-t border-slate-700 pt-3 mt-3">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Всего в месяц</span>
              <span className="text-xl font-bold text-blue-400">
                {data.reduce((sum, item) => sum + item.value, 0)} ₽
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}