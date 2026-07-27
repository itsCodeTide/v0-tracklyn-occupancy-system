# Tracklyn

Tracklyn is a Next.js gamezone occupancy and booking app with Firebase Authentication and Firestore.

## Key Features

🎮 Game library management   
👤 User authentication and account management   
📊 Dashboard with game statistics and tracking   
💾 Database-backed storage for player and game data   

☁️ Cloud deployment with backend integration      
🔒 Secure login and user management   
💳 Billing-ready architecture for SaaS deployments (if needed)   

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env.local` from `.env.example` and fill your Firebase values.

3. Run locally:

```bash
npm run dev
```

## Deploy to Vercel

1. Push this project to GitHub.
2. Import the repo in Vercel.
3. In Vercel project settings, add these environment variables:

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` (optional)

4. Deploy.

## Firebase checklist for working signup/login

In Firebase Console:

1. **Authentication > Sign-in method**
   - Enable `Email/Password`.
   - Enable `Google` if you use Google login.

2. **Authentication > Settings > Authorized domains**
   - Add `localhost` for local development.
   - Add your Vercel production domain (for example `your-app.vercel.app`).
   - Add your custom domain too if used.

3. **Firestore Database > Rules**
   - Ensure authenticated users can create/read their own profile document in `users/{uid}`.

Example rules:

```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, create, update: if request.auth != null && request.auth.uid == userId;
      allow delete: if false;
    }
  }
}
```

## Production verification

This project builds successfully with:

```bash
npm run build
```
