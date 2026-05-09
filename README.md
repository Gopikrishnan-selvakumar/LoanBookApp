# 💰 LoanBook Pro

Professional loan management for small lending businesses.

## Quick Setup (20 minutes)

### 1. Supabase (Database)
- Go to [supabase.com](https://supabase.com) → Create free account → New Project
- Go to **SQL Editor** → Paste contents of `supabase/migration.sql` → Click **Run**
- Go to **Settings → Data API** → Copy your **Project URL** and **anon public key**

### 2. Local Setup
```bash
npm install
cp .env.example .env
# Edit .env with your Supabase URL and key
npm run dev
```
Open http://localhost:5173 and sign up.

### 3. Deploy to Vercel
```bash
git init
git add .
git commit -m "LoanBook Pro"
git branch -M main
git remote add origin https://github.com/YOUR_USER/YOUR_REPO.git
git push -u origin main
```
- Go to [vercel.com](https://vercel.com) → Import repo
- Add env vars: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
- Click Deploy

## Features
- Dashboard, Analytics, Loan tracking
- Partial payment recording
- Category organization
- CSV export
- Overdue alerts
- User authentication
- Mobile responsive
