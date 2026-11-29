from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from telegram_notifier import send_notification
from datetime import datetime, timedelta
from pydantic import BaseModel
import sqlite3
from typing import List, Optional

app = FastAPI(title="SubZero API")

from fastapi.middleware.cors import CORSMiddleware
from telegram_notifier import send_notification
from datetime import datetime, timedelta
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://subzero-six-theta.vercel.app",
        "https://krovavich.github.io",  # <-- ДОБАВЛЕН GitHub Pages
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class Subscription(BaseModel):
    id: Optional[int] = None
    name: str
    price: float
    next_payment: str
    frequency: str
    category: str = "other"

def init_db():
    conn = sqlite3.connect("subscriptions.db")
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS subscriptions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            next_payment TEXT NOT NULL,
            frequency TEXT NOT NULL,
            category TEXT DEFAULT 'other'
        )
    """)
    conn.commit()
    conn.close()

init_db()

@app.get("/api/subscriptions", response_model=List[Subscription])
def get_subscriptions():
    conn = sqlite3.connect("subscriptions.db")
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM subscriptions ORDER BY next_payment")
    rows = cursor.fetchall()
    conn.close()
    return [
        Subscription(
            id=row[0], name=row[1], price=row[2],
            next_payment=row[3], frequency=row[4], category=row[5]
        )
        for row in rows
    ]

@app.post("/api/subscriptions", response_model=Subscription)
def create_subscription(sub: Subscription):
    conn = sqlite3.connect("subscriptions.db")
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO subscriptions (name, price, next_payment, frequency, category) VALUES (?, ?, ?, ?, ?)",
        (sub.name, sub.price, sub.next_payment, sub.frequency, sub.category)
    )
    conn.commit()
    sub.id = cursor.lastrowid
    conn.close()
    return sub

@app.delete("/api/subscriptions/{sub_id}")
def delete_subscription(sub_id: int):
    conn = sqlite3.connect("subscriptions.db")
    cursor = conn.cursor()
    cursor.execute("DELETE FROM subscriptions WHERE id = ?", (sub_id,))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    if affected == 0:
        raise HTTPException(status_code=404, detail="Подписка не найдена")
    return {"ok": True}

@app.get("/api/stats")
def get_stats():
    conn = sqlite3.connect("subscriptions.db")
    cursor = conn.cursor()
    cursor.execute("SELECT price, frequency FROM subscriptions")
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
    tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
    conn = sqlite3.connect("subscriptions.db")
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM subscriptions WHERE next_payment = ?", (tomorrow,))
    subscriptions = cursor.fetchall()
    conn.close()

    sent = 0
    for sub in subscriptions:
        if await send_notification(sub[1], sub[2], sub[3]):
            sent += 1

    return {"message": f"Отправлено {sent} уведомлений"}