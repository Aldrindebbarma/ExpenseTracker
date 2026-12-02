# ExpenseFlow — Full-Stack Expense Tracker

A production-ready, mobile-responsive Expense Tracker web application built with **React, Tailwind CSS, Recharts, Node.js, Express, and MongoDB (Mongoose)**.

## Features
- **Authentication & User Profile**: JWT authentication with `bcryptjs` password hashing, protected routes, profile editing, and multi-currency support (`INR` default, `USD`, `EUR`, `GBP`).
- **Transaction Management (CRUD)**: Add, edit, and delete income/expense transactions with category, payment method (`UPI`, `Card`, `Cash`, `Bank Transfer`), date, and notes.
- **Filter & Search**: Date range pills (`daily`, `weekly`, `monthly`, `yearly`, `all`), category & type filters, and keyword search across notes/categories/payment methods.
- **Budgets & Live Alerts**: Set monthly category budgets, track progress bars, and view automatic warnings when spending reaches `>= 80%` or exceeds `100%`.
- **Dashboard & Analytics**: Total available balance card, monthly income/expense cards, savings rate, category spending breakdown donut chart, 6-month income vs. expense bar chart, and CSV / Excel export.

## Prerequisites
- Node.js v18+
- MongoDB (local instance or MongoDB Atlas connection URI)

## 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Update MONGO_URI and JWT_SECRET in .env
npm install
npm run dev
```

## 2. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## 3. Running Tests & Production Build
```bash
# Backend unit tests
cd backend && npm test

# Frontend production build
cd frontend && npm run build
```

## 4. Access the Web App
- **Frontend**: `http://localhost:5173`
- **Backend Health Check**: `http://localhost:5000/api/health`

## 5. Mobile App — Option A: React Native (Expo Go)
Run the native mobile app directly on your Android phone or iPhone without installing Android Studio or Xcode:
```bash
cd mobile
npm install
npx expo start
```
- Install **Expo Go** on your phone (same Wi-Fi as your PC) and scan the QR code printed in the terminal.
- The mobile app auto-detects your PC's IP on Expo Go (`http://<PC-IP>:5000/api`), or you can edit the **Server Connection Settings** right on the login/profile screen.

## 6. Mobile App — Option B: Capacitor (Android & iOS + Cloud APK)
Native Capacitor projects live in `frontend/android` and `frontend/ios`.
- **Cloud APK via GitHub Actions**: Push to GitHub and run the **Build Android APK** workflow (`.github/workflows/android-apk.yml`) under the **Actions** tab to download `expenseflow-android-debug` (`.apk`).
- **Local native build**:
  1. Point `frontend/.env` `VITE_API_URL` to a reachable backend URL (`http://10.0.2.2:5000/api` for Android Emulator, `http://localhost:5000/api` for iOS Simulator, or `http://<YOUR_PC_LAN_IP>:5000/api` for a physical phone).
  2. Run `cd frontend && npm run cap:sync`.
  3. Open in Android Studio (`npm run cap:android`) or Xcode on macOS (`npm run cap:ios`).
