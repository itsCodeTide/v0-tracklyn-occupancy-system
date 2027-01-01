<div align="center">

# 🚀 Tracklyn
### AI-Powered Real-Time Occupancy Monitoring & Analytics Platform

Tracklyn is an intelligent occupancy tracking platform that enables organizations to monitor, analyze, and optimize space utilization in real time. It provides live occupancy visualization, historical analytics, capacity monitoring, and actionable insights through an intuitive dashboard.

---

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)]()
[![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)]()
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-06B6D4?logo=tailwindcss&logoColor=white)]()
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)]()
[![License](https://img.shields.io/badge/License-MIT-green)]()

</div>

---

# 📖 Overview

Modern campuses, offices, malls, libraries, and public spaces often struggle with inefficient space utilization due to the lack of real-time occupancy visibility.

**Tracklyn** solves this problem by providing a modern dashboard that continuously tracks occupancy levels, visualizes trends, and helps organizations make informed operational decisions.

Whether it's preventing overcrowding, improving resource allocation, or analyzing visitor behavior, Tracklyn delivers meaningful occupancy intelligence through an elegant web interface.

---

# ✨ Features

## 📊 Real-Time Occupancy Dashboard

- Live occupancy monitoring
- Current capacity utilization
- Occupancy percentage
- Available space calculation
- Interactive statistics cards

---

## 📈 Analytics

- Historical occupancy trends
- Daily analytics
- Weekly reports
- Monthly reports
- Peak hours identification
- Average occupancy calculation

---

## 🏢 Multi-Space Monitoring

Track multiple locations simultaneously.

Example:

- Library
- Cafeteria
- Auditorium
- Classroom
- Conference Room
- Office Floor

---

## 📉 Interactive Charts

Beautiful visualizations including:

- Line Charts
- Bar Charts
- Area Charts
- Pie Charts
- Occupancy Timeline
- Capacity Comparison

---

## 🚨 Capacity Alerts

Automatically detect:

- Near full occupancy
- Over-capacity conditions
- Low utilization
- Peak traffic periods

---

## 📱 Responsive Design

Optimized for:

- Desktop
- Tablet
- Mobile

---

## ⚡ Modern UI

- Glassmorphism
- Smooth animations
- Clean dashboard
- Responsive layout
- Fast loading

---

# 🛠 Tech Stack

## Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS

## UI Components

- shadcn/ui
- Lucide Icons

## Charts

- Recharts

## Deployment

- Vercel

## Architecture documentation

The current system design, frontend/API responsibilities, database model, core workflows, and operational guidance are documented in the [`architecture/`](architecture/README.md) folder.

---

# 📂 Project Structure

```
Tracklyn
│
├── app/
│   ├── dashboard/
│   ├── analytics/
│   ├── settings/
│   └── page.tsx
│
├── components/
│   ├── charts/
│   ├── dashboard/
│   ├── layout/
│   └── ui/
│
├── lib/
│
├── hooks/
│
├── public/
│
├── styles/
│
└── README.md
```

---

# 🚀 Getting Started

## Clone Repository

```bash
git clone https://github.com/itsCodeTide/v0-tracklyn-occupancy-system.git

cd v0-tracklyn-occupancy-system
```

---

## Install Dependencies

```bash
npm install
```

or

```bash
pnpm install
```

---

## Start Development Server

```bash
npm run dev
```

Open

```
http://localhost:3000
```

---

## Build Production

```bash
npm run build
```

Run production server

```bash
npm start
```

---

# 📊 Dashboard Includes

✔ Live Occupancy

✔ Capacity Usage

✔ Occupancy Percentage

✔ Historical Data

✔ Peak Hour Analysis

✔ Utilization Reports

✔ Interactive Charts

✔ Responsive Dashboard

---

# 🎯 Use Cases

### 🏫 Universities

Monitor classrooms and study areas.

### 🏢 Offices

Track workspace utilization.

### 🛍 Shopping Malls

Monitor visitor density.

### 📚 Libraries

Avoid overcrowding.

### 🏥 Hospitals

Manage waiting areas.

### 🎤 Event Venues

Monitor audience capacity.

---

# 🔥 Future Improvements

- AI occupancy prediction
- Computer Vision integration
- CCTV support
- Heatmaps
- Multi-building support
- Role-based authentication
- Notifications
- Mobile application
- IoT sensor integration
- REST API
- Export analytics
- Dark mode
- Cloud database
- Real-time WebSocket updates

---

# 📸 Screenshots

Add screenshots here.

```
screenshots/

dashboard.png

analytics.png

reports.png

mobile.png
```

---

# ⚙ Environment Variables

Create

```
.env.local
```

Example

```env
NEXT_PUBLIC_APP_NAME=Tracklyn
```

---

# 📈 Performance Goals

- ⚡ Fast page load
- 📱 Fully responsive
- ♿ Accessible UI
- 🚀 Optimized production build
- 🎨 Modern user experience

---

# 🤝 Contributing

Contributions are welcome!

1. Fork the repository

2. Create a new branch

```bash
git checkout -b feature/new-feature
```

3. Commit changes

```bash
git commit -m "Add new feature"
```

4. Push

```bash
git push origin feature/new-feature
```

5. Open a Pull Request

---

# 📄 License

Distributed under the MIT License.

---

# 👨‍💻 Author

**Labh Jethe**

Backend Engineer • Cloud Native Developer • AI Enthusiast

GitHub

https://github.com/itsCodeTide

Portfolio

https://labhjethe.vercel.app

---

## Deploy frontend and API on Vercel

The repository-level [`vercel.json`](vercel.json) builds the Next.js app and NestJS API, routes the API through a Vercel serverless function, and exposes it at `/backend/*`. Deploy both from one Vercel project with the project root set to the repository root. The API client uses `/backend` automatically in production.

In **Project Settings → Environment Variables**, add these values for Production (and Preview if needed). Vercel cannot create provider credentials, so get these values from Supabase and Razorpay:

```env
NEXT_PUBLIC_API_URL=/backend
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
SUPABASE_SECRET_KEY=<server-only-supabase-secret-key>
CORS_ORIGINS=https://<your-project>.vercel.app,https://<your-custom-domain>
NEXT_PUBLIC_SITE_URL=https://<your-project>.vercel.app
NEXT_PUBLIC_RAZORPAY_KEY_ID=<razorpay-key-id>
RAZORPAY_KEY_ID=<razorpay-key-id>
RAZORPAY_KEY_SECRET=<razorpay-secret>
RAZORPAY_WEBHOOK_SECRET=<razorpay-webhook-secret>
```

Set `CORS_ORIGINS` to the exact frontend origin(s), comma separated. Preview deployments' `VERCEL_URL` is allowed automatically. Keep secret values server-only; never add a `NEXT_PUBLIC_` prefix to them. Import the repo in Vercel, keep the default Next.js framework, enter the environment variables, and deploy. Add the deployment and custom domain URLs to Supabase Auth's allowed redirect URLs. The API health endpoint is `/backend/health`; Swagger is `/backend/api/docs`.

Vercel functions are request based, so the Nest API does not keep a permanent process or WebSocket connection alive. Use Supabase Realtime for live subscriptions.

---
