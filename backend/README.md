```markdown
# Pre-Run Setup Guide

## Overview
This project requires environment variables for external services (Telegram notifications).  
**The backend must be configured before running the application.**

---

## Prerequisites
- Python 3.9+
- Node.js 18+
- Telegram account

---

## 1. Create a Telegram Bot
1. Open Telegram
2. Start **@BotFather**
3. Run `/newbot`
4. Save the **Bot Token**

---

## 2. Get Telegram Chat ID
1. Send any message to your bot
2. Open the following URL in a browser:
```

[https://api.telegram.org/bot](https://api.telegram.org/bot)<YOUR_BOT_TOKEN>/getUpdates

````
3. Copy the value of `chat.id`

---

## 3. Set Required Environment Variables

These variables **must be set before starting the backend**.

### Linux / macOS
```bash
export TELEGRAM_BOT_TOKEN="YOUR_BOT_TOKEN"
export TELEGRAM_CHAT_ID="YOUR_CHAT_ID"
````

### Windows (PowerShell)

```powershell
setx TELEGRAM_BOT_TOKEN "YOUR_BOT_TOKEN"
setx TELEGRAM_CHAT_ID "YOUR_CHAT_ID"
```

---

## 4. Install Backend Dependencies

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

---

## 5. Run Backend

```bash
python app.py
```

---

## Important Notes

* Never hardcode tokens in source files
* Environment variables must be set in the same terminal session
* Regenerate tokens if they are exposed

---

## Result

Once configured, a Telegram notification is sent automatically when a freelancer submits work.

```
```
