import os
import httpx

BOT_TOKEN = os.environ.get('TELEGRAM_BOT_TOKEN')
CHAT_ID = os.environ.get('TELEGRAM_CHAT_ID')

async def send_notification(subscription_name, price, next_payment):
    if not BOT_TOKEN or not CHAT_ID:
        print("Telegram переменные не настроены")
        return False
    
    url = f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage"
    message = (
        f"🔔 <b>Напоминание о подписке</b>\n\n"
        f"📱 <b>{subscription_name}</b>\n"
        f"💰 Сумма: {price} ₽\n"
        f"📅 Дата списания: {next_payment}\n\n"
        f"Не забудьте проверить подписку!"
    )
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json={
                'chat_id': CHAT_ID,
                'text': message,
                'parse_mode': 'HTML'
            })
            return response.status_code == 200
    except Exception as e:
        print(f"Ошибка: {e}")
        return False