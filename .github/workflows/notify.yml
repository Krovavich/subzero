name: Daily Subscription Notifications

on:
  workflow_dispatch:
  schedule:
    - cron: '0 6 * * *'

jobs:
  notify:
    runs-on: ubuntu-latest
    
    steps:
      - name: Send notifications
        run: |
          echo "🔔 Проверяем подписки..."
          RESPONSE=$(curl -s -w "\n%{http_code}" https://subzero-production-e39e3fe3.up.railway.app/check_notifications)
          HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
          BODY=$(echo "$RESPONSE" | head -n1)
          
          echo "Response: $BODY"
          echo "HTTP Code: $HTTP_CODE"
          
          if [ "$HTTP_CODE" != "200" ]; then
            echo "❌ Error: HTTP $HTTP_CODE"
            exit 1
          fi
          
          echo "✅ Уведомления отправлены!"