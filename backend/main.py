from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
import os
import httpx
import psycopg2
from psycopg2.extras import RealDictCursor
from datetime import datetime, timedelta
from telegram_notifier import send_notification

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SUPABASE_URL = os.environ.get('SUPABASE_URL', 'https://ivflfxkjtrbfentjlkrb.supabase.co')
SUPABASE_SERVICE_ROLE_KEY = os.environ.get('SUPABASE_SERVICE_ROLE_KEY', '')


def get_db_connection():
    return psycopg2.connect(os.environ.get('DATABASE_URL'))


async def get_current_user(authorization: str = Header(None)):
    if not authorization or not authorization.startswith('Bearer '):
        raise HTTPException(status_code=401, detail="No token")

    token = authorization.split(' ')[1]

    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{SUPABASE_URL}/auth/v1/user",
            headers={
                "apikey": SUPABASE_SERVICE_ROLE_KEY,
                "Authorization": f"Bearer {token}"
            }
        )

    if response.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid token")

    user_data = response.json()
    return {
        "user_id": user_data.get("id"),
        "email": user_data.get("email")
    }


@app.get("/")
def root():
    return {"status": "ok"}


@app.get("/api/subscriptions")
def get_subscriptions(user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    cursor.execute(
        "SELECT * FROM subscriptions WHERE user_id = %s ORDER BY id DESC",
        (user["user_id"],)
    )
    rows = cursor.fetchall()
    conn.close()
    return rows


@app.post("/api/subscriptions")
def create_subscription(sub: dict, user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    cursor.execute(
        "INSERT INTO subscriptions (name, price, next_payment, frequency, category, user_id, custom_icon) VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING *",
        (
            sub['name'],
            sub['price'],
            sub['next_payment'],
            sub['frequency'],
            sub['category'],
            user["user_id"],
            sub.get('custom_icon')
        )
    )
    new_sub = cursor.fetchone()
    conn.commit()
    conn.close()
    return new_sub


@app.put("/api/subscriptions/{sub_id}")
def update_subscription(sub_id: int, sub: dict, user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    cursor.execute(
        "UPDATE subscriptions SET name=%s, price=%s, next_payment=%s, frequency=%s, category=%s, custom_icon=%s WHERE id=%s AND user_id=%s RETURNING *",
        (
            sub['name'],
            sub['price'],
            sub['next_payment'],
            sub['frequency'],
            sub['category'],
            sub.get('custom_icon'),
            sub_id,
            user["user_id"]
        )
    )
    updated = cursor.fetchone()
    conn.commit()
    conn.close()
    if not updated:
        raise HTTPException(status_code=404, detail="Not found")
    return updated


@app.delete("/api/subscriptions/{sub_id}")
def delete_subscription(sub_id: int, user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "DELETE FROM subscriptions WHERE id = %s AND user_id = %s",
        (sub_id, user["user_id"])
    )
    affected = cursor.rowcount
    conn.commit()
    conn.close()
    if affected == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


@app.get("/api/stats")
def get_stats(user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT price, frequency FROM subscriptions WHERE user_id = %s",
        (user["user_id"],)
    )
    rows = cursor.fetchall()
    conn.close()
    monthly_total = 0.0
    for price, frequency in rows:
        monthly_total += price if frequency == "monthly" else price / 12
    return {
        "monthly": round(monthly_total, 2),
        "yearly": round(monthly_total * 12, 2),
        "count": len(rows)
    }


@app.get("/api/monthly-comparison")
def get_monthly_comparison(user: dict = Depends(get_current_user)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        cursor.execute(
            "SELECT price, frequency, created_at FROM subscriptions WHERE user_id = %s",
            (user["user_id"],)
        )
        rows = cursor.fetchall()
        conn.close()

        now = datetime.now()
        current_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        last_month_end = current_month_start
        last_month_start = (current_month_start - timedelta(days=1)).replace(day=1)

        current_month_total = 0.0
        last_month_total = 0.0

        for row in rows:
            price = float(row['price'])
            frequency = row['frequency']
            monthly_cost = price if frequency == 'monthly' else price / 12

            created_at = row.get('created_at')

            if created_at is None:
                current_month_total += monthly_cost
                last_month_total += monthly_cost
                continue

            if isinstance(created_at, str):
                created_at = datetime.fromisoformat(created_at.replace('Z', '+00:00'))

            if created_at.tzinfo is not None:
                created_at = created_at.replace(tzinfo=None)

            if created_at >= current_month_start:
                current_month_total += monthly_cost
            elif created_at >= last_month_start:
                last_month_total += monthly_cost
                current_month_total += monthly_cost
            else:
                last_month_total += monthly_cost
                current_month_total += monthly_cost

        if last_month_total > 0:
            change_percent = ((current_month_total - last_month_total) / last_month_total) * 100
        else:
            change_percent = 100.0 if current_month_total > 0 else 0.0

        return {
            "current_month": round(current_month_total, 2),
            "last_month": round(last_month_total, 2),
            "change_percent": round(change_percent, 1),
            "change_amount": round(current_month_total - last_month_total, 2)
        }
    except Exception as e:
        print(f"Error in monthly-comparison: {e}")
        return {
            "current_month": 0,
            "last_month": 0,
            "change_percent": 0,
            "change_amount": 0
        }


@app.get("/api/profile")
def get_profile(user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    cursor.execute(
        "SELECT email, telegram_chat_id, monthly_budget FROM profiles WHERE id = %s",
        (user["user_id"],)
    )
    profile = cursor.fetchone()
    conn.close()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


@app.put("/api/profile")
def update_profile(sub: dict, user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    cursor.execute(
        "UPDATE profiles SET telegram_chat_id = %s, monthly_budget = %s WHERE id = %s RETURNING *",
        (sub.get('telegram_chat_id'), sub.get('monthly_budget'), user["user_id"])
    )
    updated = cursor.fetchone()
    conn.commit()
    conn.close()
    if not updated:
        raise HTTPException(status_code=404, detail="Profile not found")
    return updated


@app.get("/check_notifications")
async def check_notifications():
    tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)

    cursor.execute("""
        SELECT s.name, s.price, s.next_payment, p.telegram_chat_id, p.email
        FROM subscriptions s
        JOIN profiles p ON s.user_id = p.id
        WHERE s.next_payment = %s AND p.telegram_chat_id IS NOT NULL
    """, (tomorrow,))
    subscriptions = cursor.fetchall()
    conn.close()

    sent = 0
    failed = 0

    for sub in subscriptions:
        chat_id = sub['telegram_chat_id']
        message = f"⏰ Напоминание о подписке\n\n📌 {sub['name']}\n💰 {sub['price']} ₽\n📅 Списание: {sub['next_payment']}"

        url = f"https://api.telegram.org/bot{os.environ.get('TELEGRAM_BOT_TOKEN')}/sendMessage"
        data = {
            "chat_id": chat_id,
            "text": message
        }

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(url, json=data)
                if response.status_code == 200:
                    sent += 1
                else:
                    failed += 1
        except Exception:
            failed += 1

    return {"message": f"Отправлено: {sent}, Ошибок: {failed}"}


@app.get("/api/analyze")
def analyze_subscriptions(user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    cursor.execute(
        "SELECT * FROM subscriptions WHERE user_id = %s",
        (user["user_id"],)
    )
    subs = cursor.fetchall()

    conn2 = get_db_connection()
    cursor2 = conn2.cursor()
    cursor2.execute(
        "INSERT INTO user_actions (user_id, action_type) VALUES (%s, 'ai_analyze')",
        (user["user_id"],)
    )
    conn2.commit()
    conn2.close()

    recommendations = []
    total_savings = 0.0

    categories_count = {}
    for sub in subs:
        cat = sub['category']
        if cat not in categories_count:
            categories_count[cat] = []
        categories_count[cat].append(sub)

    for cat, items in categories_count.items():
        if len(items) >= 2 and cat in ['streaming', 'music']:
            items_sorted = sorted(items, key=lambda x: x['price'])
            keep = items_sorted[0]
            cancel = items_sorted[1:]

            savings = sum(s['price'] for s in cancel)
            total_savings += savings

            names_to_cancel = ', '.join([s['name'] for s in cancel])
            recommendations.append({
                'type': 'save',
                'title': f'🎯 Оптимизация {cat}',
                'message': f'У вас {len(items)} подписок в категории "{cat}". Оставьте {keep.name} ({keep.price}₽), отмените {names_to_cancel}. Экономия: {savings}₽/мес',
                'savings': savings,
                'action': 'cancel',
                'ids_to_cancel': [s['id'] for s in cancel]
            })

    for sub in subs:
        if sub['frequency'] == 'monthly' and sub['price'] > 500:
            annual_price = sub['price'] * 10
            yearly_savings = (sub['price'] * 12) - annual_price
            monthly_equiv = yearly_savings / 12

            if yearly_savings > 0:
                total_savings += monthly_equiv
                recommendations.append({
                    'type': 'optimize',
                    'title': f'💡 Годовой тариф для {sub["name"]}',
                    'message': f'{sub["name"]} стоит {sub["price"]}₽/мес. Годовой тариф обычно дешевле на 20%. Перейдите на год — сэкономите ~{round(yearly_savings)}₽/год ({round(monthly_equiv)}₽/мес)',
                    'savings': monthly_equiv,
                    'action': 'switch_annual',
                    'subscription_id': sub['id']
                })

    old_subs = [s for s in subs if s.get('created_at')]
    if len(old_subs) > 3:
        cheap_old = sorted(old_subs, key=lambda x: x['price'])[:2]
        for sub in cheap_old:
            recommendations.append({
                'type': 'review',
                'title': f'🤔 Проверьте {sub["name"]}',
                'message': f'{sub["name"]} ({sub["price"]}₽/мес) оформлена давно. Вы точно пользуетесь? Если нет — отмена сэкономит {sub["price"]}₽/мес',
                'savings': sub['price'],
                'action': 'review',
                'subscription_id': sub['id']
            })

    recommendations.sort(key=lambda x: x['savings'], reverse=True)

    return {
        'recommendations': recommendations,
        'total_potential_savings': round(total_savings, 2),
        'subscriptions_count': len(subs)
    }


@app.post("/api/log_action")
def log_action(action: dict, user: dict = Depends(get_current_user)):
    action_type = action.get('action_type')
    if not action_type:
        raise HTTPException(status_code=400, detail="action_type required")

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO user_actions (user_id, action_type) VALUES (%s, %s)",
        (user["user_id"], action_type)
    )
    conn.commit()
    conn.close()
    return {"ok": True}


@app.get("/api/achievements")
def get_achievements(user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)

    cursor.execute(
        "SELECT COUNT(*) as count FROM subscriptions WHERE user_id = %s",
        (user["user_id"],)
    )
    sub_count = cursor.fetchone()['count']

    cursor.execute(
        "SELECT COUNT(*) as count FROM user_actions WHERE user_id = %s AND action_type = 'subscription_deleted'",
        (user["user_id"],)
    )
    deleted_count = cursor.fetchone()['count']

    cursor.execute(
        "SELECT action_type, COUNT(*) as count FROM user_actions WHERE user_id = %s GROUP BY action_type",
        (user["user_id"],)
    )
    actions = {row['action_type']: row['count'] for row in cursor.fetchall()}

    cursor.execute(
        "SELECT achievement_key, unlocked_at FROM achievements WHERE user_id = %s",
        (user["user_id"],)
    )
    unlocked = {row['achievement_key']: row['unlocked_at'] for row in cursor.fetchall()}

    conn.close()

    achievements_list = [
        {
            'key': 'first_sub',
            'title': '🎯 Первые шаги',
            'description': 'Добавьте первую подписку',
            'icon': '🎯',
            'condition': sub_count >= 1,
            'progress': min(sub_count, 1),
            'total': 1,
            'unlocked': 'first_sub' in unlocked,
            'unlocked_at': unlocked.get('first_sub')
        },
        {
            'key': 'collector',
            'title': '📚 Коллекционер',
            'description': 'Добавьте 5 подписок',
            'icon': '📚',
            'condition': sub_count >= 5,
            'progress': min(sub_count, 5),
            'total': 5,
            'unlocked': 'collector' in unlocked,
            'unlocked_at': unlocked.get('collector')
        },
        {
            'key': 'pioneer',
            'title': '🚀 Первопроходец',
            'description': 'Добавьте 10 подписок',
            'icon': '🚀',
            'condition': sub_count >= 10,
            'progress': min(sub_count, 10),
            'total': 10,
            'unlocked': 'pioneer' in unlocked,
            'unlocked_at': unlocked.get('pioneer')
        },
        {
            'key': 'economist',
            'title': '💰 Экономный',
            'description': 'Отмените 3 подписки',
            'icon': '💰',
            'condition': deleted_count >= 3,
            'progress': min(deleted_count, 3),
            'total': 3,
            'unlocked': 'economist' in unlocked,
            'unlocked_at': unlocked.get('economist')
        },
        {
            'key': 'ai_user',
            'title': '🤖 AI-аналитик',
            'description': 'Используйте AI-аналитик',
            'icon': '🤖',
            'condition': actions.get('ai_analyze', 0) >= 1,
            'progress': min(actions.get('ai_analyze', 0), 1),
            'total': 1,
            'unlocked': 'ai_user' in unlocked,
            'unlocked_at': unlocked.get('ai_user')
        },
        {
            'key': 'exporter',
            'title': '📊 Экспортёр',
            'description': 'Скачайте Excel отчёт',
            'icon': '📊',
            'condition': actions.get('export_excel', 0) >= 1,
            'progress': min(actions.get('export_excel', 0), 1),
            'total': 1,
            'unlocked': 'exporter' in unlocked,
            'unlocked_at': unlocked.get('exporter')
        },
        {
            'key': 'social',
            'title': '📱 Социальный',
            'description': 'Поделитесь в соцсетях',
            'icon': '📱',
            'condition': actions.get('share_social', 0) >= 1,
            'progress': min(actions.get('share_social', 0), 1),
            'total': 1,
            'unlocked': 'social' in unlocked,
            'unlocked_at': unlocked.get('social')
        },
        {
            'key': 'budget_master',
            'title': '🎯 Мастер бюджета',
            'description': 'Установите бюджет на месяц',
            'icon': '🎯',
            'condition': False,
            'progress': 0,
            'total': 1,
            'unlocked': 'budget_master' in unlocked,
            'unlocked_at': unlocked.get('budget_master')
        }
    ]

    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    cursor.execute(
        "SELECT monthly_budget FROM profiles WHERE id = %s",
        (user["user_id"],)
    )
    profile = cursor.fetchone()
    conn.close()

    if profile and profile.get('monthly_budget'):
        for ach in achievements_list:
            if ach['key'] == 'budget_master':
                ach['condition'] = True
                ach['progress'] = 1

    conn = get_db_connection()
    cursor = conn.cursor()
    newly_unlocked = []
    for ach in achievements_list:
        if ach['condition'] and not ach['unlocked']:
            try:
                cursor.execute(
                    "INSERT INTO achievements (user_id, achievement_key) VALUES (%s, %s) ON CONFLICT DO NOTHING RETURNING achievement_key",
                    (user["user_id"], ach['key'])
                )
                result = cursor.fetchone()
                if result:
                    newly_unlocked.append(ach)
                    ach['unlocked'] = True
                    ach['unlocked_at'] = datetime.now().isoformat()
            except Exception as e:
                print(f"Error unlocking achievement: {e}")
    conn.commit()
    conn.close()

    return {
        'achievements': achievements_list,
        'newly_unlocked': [a['key'] for a in newly_unlocked],
        'total_unlocked': sum(1 for a in achievements_list if a['unlocked']),
        'total_available': len(achievements_list)
    }


@app.get("/api/benchmark")
def get_benchmark(user: dict = Depends(get_current_user)):
    """Анонимное сравнение с другими пользователями"""
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)

    # Статистика текущего пользователя
    cursor.execute(
        "SELECT COUNT(*) as sub_count, SUM(CASE WHEN frequency = 'monthly' THEN price ELSE price / 12 END) as monthly_total FROM subscriptions WHERE user_id = %s",
        (user["user_id"],)
    )
    user_stats = cursor.fetchone()
    user_monthly = float(user_stats['monthly_total'] or 0)
    user_count = int(user_stats['sub_count'] or 0)

    # Анонимная статистика всех пользователей
    cursor.execute("""
        SELECT 
          COUNT(*) as total_users,
          AVG(monthly_total) as avg_monthly,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY monthly_total) as median_monthly,
          PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY monthly_total) as p25_monthly,
          PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY monthly_total) as p75_monthly,
          AVG(sub_count) as avg_sub_count,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY sub_count) as median_sub_count
        FROM anonymous_stats
    """)
    global_stats = cursor.fetchone()

    # Считаем процентиль пользователя
    cursor.execute("""
        SELECT COUNT(*) as users_below
        FROM anonymous_stats
        WHERE monthly_total < %s
    """, (user_monthly,))
    users_below = cursor.fetchone()['users_below']
    total_users = int(global_stats['total_users'] or 1)
    percentile = round((users_below / total_users) * 100) if total_users > 0 else 0

    conn.close()

    # Определяем статус
    if percentile >= 80:
        status = 'high'
        status_text = 'Вы тратите больше, чем 80% пользователей'
        status_color = 'red'
    elif percentile >= 50:
        status = 'medium'
        status_text = 'Вы тратите больше среднего'
        status_color = 'yellow'
    else:
        status = 'low'
        status_text = 'Вы тратите меньше большинства!'
        status_color = 'green'

    return {
        'user_monthly': round(user_monthly, 2),
        'user_count': user_count,
        'global_avg_monthly': round(float(global_stats['avg_monthly'] or 0), 2),
        'global_median_monthly': round(float(global_stats['median_monthly'] or 0), 2),
        'global_p25': round(float(global_stats['p25_monthly'] or 0), 2),
        'global_p75': round(float(global_stats['p75_monthly'] or 0), 2),
        'global_avg_count': round(float(global_stats['avg_sub_count'] or 0), 1),
        'global_median_count': round(float(global_stats['median_sub_count'] or 0), 1),
        'percentile': percentile,
        'status': status,
        'status_text': status_text,
        'status_color': status_color,
        'total_users': total_users
    }