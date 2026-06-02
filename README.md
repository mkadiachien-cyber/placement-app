# Placement Sheet Generator

AI-powered garment placement specification sheet generator.  
Upload a 2D placement diagram → Claude AI automatically reads all measurements and fills in the sheet.

---

## File Structure

```
placement-vercel/
├── api/
│   └── analyze.js        ← Vercel serverless function (calls Anthropic API)
├── public/
│   ├── index.html        ← Main app
│   ├── style.css         ← All styles
│   ├── app.js            ← Frontend logic
│   └── assets/
│       └── dks_logo.png  ← DICK'S logo (fixed)
├── vercel.json           ← Vercel routing config
├── package.json
└── README.md
```

---

## Deploy to Vercel (Step-by-Step)

### Step 1 — Get Anthropic API Key

1. Go to [console.anthropic.com](https://console.anthropic.com)
2. Sign up / Log in
3. Click **"API Keys"** in the left menu
4. Click **"Create Key"**
5. Copy the key (starts with `sk-ant-...`) — **save it somewhere safe**

---

### Step 2 — Push code to GitHub

1. Go to [github.com](https://github.com) → **New repository**
2. Name it `placement-sheet-app` → **Create repository**
3. Upload all files from this folder (drag & drop in GitHub UI):
   - `api/analyze.js`
   - `public/index.html`
   - `public/style.css`
   - `public/app.js`
   - `public/assets/dks_logo.png`
   - `vercel.json`
   - `package.json`
4. Click **Commit changes**

---

### Step 3 — Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) → Sign up with your GitHub account
2. Click **"Add New Project"**
3. Find and select your `placement-sheet-app` repository → Click **"Import"**
4. Leave all settings as default → Click **"Deploy"**
5. Wait ~1 minute for deployment to complete

---

### Step 4 — Add API Key (IMPORTANT)

Without this step, AI features won't work.

1. In your Vercel project, click **"Settings"** tab
2. Click **"Environment Variables"** in the left menu
3. Click **"Add New"**
4. Fill in:
   - **Name:** `ANTHROPIC_API_KEY`
   - **Value:** paste your API key (`sk-ant-...`)
   - **Environments:** check all three (Production, Preview, Development)
5. Click **"Save"**
6. Go back to **"Deployments"** tab → click **"..."** on latest deployment → **"Redeploy"**

---

### Step 5 — Done!

Your site is live at:
```
https://placement-sheet-app.vercel.app
```

---

## How to Update

Whenever you change files:
1. Upload the updated file to GitHub (same way as Step 2)
2. Vercel automatically redeploys within ~1 minute

---

## How AI Auto-Fill Works

1. User uploads **2D Placement Diagram** image
2. Browser sends image to `/api/analyze` (your Vercel server)
3. Vercel server forwards to **Claude API** with your API key (safe — never exposed to browser)
4. Claude reads the diagram and returns JSON with:
   - Style name
   - Artwork sizes (W × H per size group)
   - All placement measurements per size
5. Frontend updates the sheet automatically with green flash animation

---

## Anthropic API Cost

- ~$0.003 per image analyzed (very cheap)
- 1000 analyses ≈ $3 USD
- Free tier available at console.anthropic.com
