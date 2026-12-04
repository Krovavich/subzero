from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer
import os
import psycopg2
from psycopg2.extras import RealDictCursor
from datetime import datetime, timedelta
from telegram_notifier import send_notification
from auth import get_current_user

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db_connection():
    conn = psycopg2.connect(
        os.environ.get('DATABASE_URL'),
        prepare_threshold=0
    )
    return conn

# ============ AUTH ENDPOINTS ============

@app.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    """Вернуть информацию о текущем пользователе"""
    return user

# ============ SUBSCRIPTIONS ============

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
        """INSERT INTO subscriptions 
           (name, price, next_payment, frequency, category, user_id) 
           VALUES (%s, %s, %s, %s, %s, %s) 
           RETURNING *""",
        (sub['name'], sub['price'], sub['next_payment'], 
         sub['frequency'], sub['category'], user["user_id"])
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
        """UPDATE subscriptions 
           SET name = %s, price = %s, next_payment = %s, frequency = %s, category = %s
           WHERE id = %s AND user_id = %s
           RETURNING *""",
        (sub['name'], sub['price'], sub['next_payment'], 
         sub['frequency'], sub['category'], sub_id, user["user_id"])
    )
    updated_sub = cursor.fetchone()
    conn.commit()
    conn.close()
    if not updated_sub:
        raise HTTPException(status_code=404, detail="Подписка не найдена")
    return updated_sub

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
        raise HTTPException(status_code=404, detail="Подписка не найдена")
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
    
    monthly_total = 0
    for price, frequency in rows:
        if frequency == "monthly":
            monthly_total += price
        else:
            monthly_total += price / 12
    
    return {
        "monthly": round(monthly_total, 2),
        "yearly": round(monthly_total * 12, 2),
        "count": len(rows)
    }

@app.get("/check_notifications")
async def check_notifications():
    """Эндпоинт для GitHub Actions — без авторизации"""
    tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    cursor.execute("SELECT * FROM subscriptions WHERE next_payment = %s", (tomorrow,))
    subscriptions = cursor.fetchall()
    conn.close()

    sent = 0
    for sub in subscriptions:
        if await send_notification(sub['name'], sub['price'], sub['next_payment']):
            sent += 1

    return {"message": f"Отправлено {sent} уведомлений"}