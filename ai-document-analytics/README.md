# DocuAnalytica (DataPulse AI) — AI-Powered Data Analysis SaaS

A production-ready, $500+ value turnkey SaaS web application to upload, parse, and analyze multi-format documentation (including CSVs, Excel worksheets, PDFs, and Word documents). It delivers instant executive summaries, lists major trends or anomalies, plots beautiful responsive SVG telemetry charts, and spawns interactive document-chat Q&A sidecars.

## ✨ Core Product Capabilities

-   📁 **Multi-Format Datasets Parsing**: Directly extracts and maps text values from CSV tables, multi-tab Excel workbooks, plain text files, and binary characters.
-   📊 **Interactive Dynamic Charts**: Pure React responsive SVG visual engines representing Line charts with area color gradients, rounded column Bar charts, and percentage Donut charts.
-   💬 **Doc-Chat Conversation**: Real-time context-attached sidecar dialogue powered by `gemini-3.5-flash` with full English/Arabic dual translations.
-   🌍 **Dual Language RTL Config**: Instant Right-To-Left direction rendering and custom Arabic translation grids.
-   🔒 **API Key Security**: Server-side proxy routing (`/api/*`) utilizing `@google/genai` to completely hide user secrets from client browsers.
-   💳 **Bespoke Paywalls & Multi-Tiers**: Dual database structures enforcing a strict 5 free analyses limit for Standard users, prompting Pro upgrade options.
-   📥 **Boardroom-Ready Exports**: Formatted dynamic print templates and instant CSV reports downloading.
-   ⚡ **Robust Hybrid Database**: Full-scale dynamic JSON Database automatically saving to server files, enabling 100% turnkey operation out-of-the-box before cloud configuration.

---

## 🛠️ Step-by-Step Local Setup

### 1. Prerequisite Installations
Ensure Node.js (v18+) is installed on your development machine.

### 2. Configure Environment Variables
Copy `.env.example` into a new `.env` file at the root:
```env
# Gemini API Configuration (Obtained from Google AI Studio)
GEMINI_API_KEY="AIzaSyYourGeminiApiKeyHere"

# Base Application Host URL
APP_URL="http://localhost:3000"
```

### 3. Run Development Server
Install native dependencies and boot up the hot-reload environment:
```bash
npm install
npm run dev
```
The active interface mounts instantly on `http://localhost:3000`.

---

## 📂 Project Architecture

```
├── server.ts                  # express full-stack entry point & Gemini API proxy routing
├── src/
│   ├── main.tsx              # React client bootstrapping
│   ├── App.tsx               # Workspace dashboards, uploads, landers, and bilingual configurations
│   ├── types.ts              # Unified TS interfaces and structures
│   ├── index.css             # Entry css containing high-contrast light/dark font palettes
│   └── components/
│       ├── ThemeContext.tsx  # Dual dark-mode states and LTR/RTL Arabic locale dictionary
│       └── AnalyticsCharts.tsx # High-fidelity responsive SVG chart visualizations
├── supabase-schema.sql        # Turnkey PostgreSQL tables schema for Supabase integration
└── package.json               # Development dependency chains and server run commands
```

---

## 🛢️ Supabase Integration Guide

To migrate the app's standard fallback JSON engine to your live cloud **Supabase** instance:

1. Create a free account on [Supabase.com](https://supabase.com).
2. Create a new PostgreSQL Project.
3. Open the **SQL Editor** tab inside Supabase dashboard, copy the contents of `/supabase-schema.sql` from this root folder, and click **Run** to provision the database schema instantly.
4. Mount your Supabase environment variables into the backend project settings to sync registration sessions.

---

## 🚀 Deployment Guide for Vercel

To deploy your copy of this SaaS to production on **Vercel** in 2 minutes:

1. Push your codebase files to your personal **GitHub** repository.
2. Sign in to [Vercel.com](https://vercel.com) and click **Add New > Project**.
3. Import your repository.
4. Expand the **Build and Output Settings** and ensure:
   - **Build Command**: `npm run build`
   - **Install Command**: `npm install`
5. Expand the **Environment Variables** panel and input:
   - `GEMINI_API_KEY` = *[Your Google Gemini API Key]*
   - `APP_URL` = *[Your Vercel URL, populated after deploy]*
6. Click **Deploy**. Vercel will bundle and spin up your serverless endpoints instantly!
