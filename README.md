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

## Deploy frontend on Vercel and API on Render

The root [`vercel.json`](vercel.json) builds the Next.js frontend only. The [`render.yaml`](render.yaml) blueprint builds and runs the NestJS API as a Render web service. Both projects use the repository root because they share the workspace and `packages/shared`.

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint**, select this repository, and apply `render.yaml`. Set `CORS_ORIGINS` to `https://tracklyn-3.vercel.app` (plus any custom domain, comma separated). Enter the Supabase and Razorpay values requested by the blueprint. Wait for the service URL, such as `https://tracklyn-api.onrender.com`.
3. In Vercel, import the same repository. Keep **Root Directory** at the repository root and **Framework Preset** as Next.js. Add the frontend variables below for Production, then deploy. Set `NEXT_PUBLIC_API_URL` to the Render URL from step 2, without a trailing slash.
4. Add the Vercel site URL to Supabase Auth's allowed redirect URLs, including `https://tracklyn-3.vercel.app/auth/callback`.
5. Verify `https://tracklyn-api.onrender.com/health` returns JSON with status `ok`, then open the Vercel site and test sign-in and the dashboard.

### Render API environment variables

`render.yaml` prompts for these values when creating the service:

```env
CORS_ORIGINS=https://tracklyn-3.vercel.app
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
SUPABASE_SECRET_KEY=<server-only-supabase-secret-key>
RAZORPAY_KEY_ID=<razorpay-key-id>
RAZORPAY_KEY_SECRET=<razorpay-secret>
RAZORPAY_WEBHOOK_SECRET=<razorpay-webhook-secret>
IOT_SENSOR_API_KEY=<sensor-secret>
```

Render supplies `PORT`; leave it unset. The health check path is `/health`. Swagger is available at `/api/docs` on the Render URL.

### Vercel frontend environment variables

```env
NEXT_PUBLIC_API_URL=https://tracklyn-api.onrender.com
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SECRET_KEY=<server-only-supabase-secret-key>
NEXT_PUBLIC_RAZORPAY_KEY_ID=<razorpay-key-id>
RAZORPAY_KEY_SECRET=<razorpay-secret>
```

The secret Supabase key and Razorpay secret stay server-only, without a `NEXT_PUBLIC_` prefix. `SUPABASE_SECRET_KEY` and `RAZORPAY_KEY_SECRET` are needed on Vercel because existing Next.js admin and payment route handlers also use them. If you change a Vercel environment variable, redeploy so Next.js rebuilds with the new public API URL.

---
