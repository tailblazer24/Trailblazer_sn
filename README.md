# Career Compass — Trailblazer

An AI-powered job market intelligence platform built with **React + TypeScript + Vite**, backed by **Supabase** for authentication and data, and powered by AI for real-time career insights.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Shadcn UI
- **Backend**: Supabase (PostgreSQL + Auth + Edge Functions)
- **AI**: Gemini via AI gateway (job market analysis)
- **Data Viz**: Recharts
- **State**: TanStack React Query
- **Routing**: React Router DOM v6
- **Forms**: React Hook Form + Zod

## Getting Started

```bash
npm install
npm run dev
```

Add a `.env` file with:
```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_anon_key
```

## Features

- 🔍 Location-based job market analysis
- 📊 Real-time salary, skills & domain charts
- 🌙 Dark / Light theme toggle
- 🧭 Personalized onboarding flow
- 🔐 Supabase authentication
