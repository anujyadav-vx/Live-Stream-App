# LiveStreamApp (MERN + Agora + Stripe)

Simple MERN app with:
- User login and register (JWT + bcrypt)
- Live streaming using Agora RTC SDK (`agora-rtc-sdk-ng` + `agora-token`)
- Stripe Checkout payments with verify, cancel, and webhook callback

## Setup

### 1. Backend
```bash
cd backend
npm install
```
Check `backend/.env` and fill in:
- `MONGO_URI` (local MongoDB or MongoDB Atlas URL)
- `AGORA_APP_ID` (from Agora Console)
- `AGORA_APP_CERTIFICATE` (optional if your Agora project is in testing mode)
- `STRIPE_PUBLISHABLE_KEY` and `STRIPE_SECRET_KEY` (already added for test mode)
- `STRIPE_WEBHOOK_SECRET` (optional for local webhook testing via Stripe CLI)

Run backend:
```bash
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### 3. Testing Stripe Webhook locally (optional)
If you have Stripe CLI installed:
```bash
stripe listen --forward-to localhost:5000/api/payments/webhook
```
Copy the printed `whsec_...` value into `STRIPE_WEBHOOK_SECRET` in `backend/.env` and restart the backend.
