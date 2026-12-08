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
        "INSERT INTO subscriptions (name, price, next_payment, frequency, category, user_id) VALUES (%s, %s, %s, %s, %s, %s) RETURNING *",
        (sub['name'], sub['price'], sub['next_payment'], sub['frequency'], sub['category'], user["user_id"])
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
        "UPDATE subscriptions SET name=%s, price=%s, next_payment=%s, frequency=%s, category=%s WHERE id=%s AND user_id=%s RETURNING *",
        (sub['name'], sub['price'], sub['next_payment'], sub['frequency'], sub['category'], sub_id, user["user_id"])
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


@app.get("/check_notifications")
async def check_notifications():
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