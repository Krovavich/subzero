import os
import httpx

BOT_TOKEN = os.environ.get('TELEGRAM_BOT_TOKEN')
CHAT_ID = os.environ.get('TELEGRAM_CHAT_ID')

async def send_notification(name: str, price: float, next_payment: str) -> bool:
    if not BOT_TOKEN or not CHAT_ID:
        return False
    
    message = f"⏰ Напоминание о подписке\n\n📌 {name}\n💰 {price} ₽\n📅 Списание: {next_payment}"
    
    url = f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage"
    data = {
        "chat_id": CHAT_ID,
        "text": message,
        "parse_mode": "HTML"
    }
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json=data)
            return response.status_code == 200
    except Exception:
        return False