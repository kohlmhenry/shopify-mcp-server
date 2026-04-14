# Shopify MCP Server

An MCP (Model Context Protocol) server that connects your Shopify store to MCP-compatible clients like Solace, Claude, and others.

## What This Does

This server sits between your Shopify store and any MCP client. It exposes **24 read-only tools** covering:

| Category | Tools |
|----------|-------|
| **Products** | List, get, search, count products |
| **Orders** | List, get, count orders with filters |
| **Customers** | List, get, search, count customers |
| **Inventory** | Items, levels, locations |
| **Fulfillments** | List, get, count per order |
| **Shipping** | Shipping zones |
| **Reports** | List and get reports |
| **Collections** | Custom and smart collections |
| **Store** | General shop info |

---

## Deploy to Railway (Easiest — 5 minutes)

### Step 1: Push to GitHub

1. Create a new repository on [github.com](https://github.com/new)
2. Upload all these files to it (you can drag-and-drop on GitHub)

### Step 2: Deploy on Railway

1. Go to [railway.app](https://railway.app) and sign in with GitHub
2. Click **"New Project"** → **"Deploy from GitHub Repo"**
3. Select your repository
4. Go to **Settings → Variables** and add:
   ```
   SHOPIFY_STORE_URL      = your-store.myshopify.com
   SHOPIFY_ACCESS_TOKEN   = shpat_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```
5. Railway auto-deploys. Once live, go to **Settings → Networking → Generate Domain**
6. Your MCP endpoint is: `https://your-app.railway.app/sse`

### Step 3: Connect to Solace

Use the SSE endpoint URL as your MCP server URL in Solace:
```
https://your-app.railway.app/sse
```

---

## Alternative: Deploy to Render

1. Go to [render.com](https://render.com) → **New → Web Service**
2. Connect your GitHub repo
3. Set **Build Command**: `npm install`
4. Set **Start Command**: `npm start`
5. Add environment variables (same as above)
6. Your MCP endpoint: `https://your-app.onrender.com/sse`

---

## Your 3 Credentials

You need these from your Shopify app (KashV3):

| Variable | Where to Find It |
|----------|-----------------|
| `SHOPIFY_STORE_URL` | Your store domain, e.g. `my-store.myshopify.com` |
| `SHOPIFY_ACCESS_TOKEN` | Shopify Admin → Settings → Apps → KashV3 → **API credentials** → Admin API access token (starts with `shpat_`) |

> **Note:** The API key and secret from your app settings are used for OAuth flows. For this server, you only need the **access token**.

---

## Test It

Once deployed, visit your app's root URL (e.g. `https://your-app.railway.app/`) in a browser. You should see:

```json
{
  "status": "ok",
  "name": "Shopify MCP Server",
  "version": "1.0.0",
  "tools": 24,
  "store": "your-store.myshopify.com"
}
```

---

## Run Locally (Optional)

```bash
npm install
SHOPIFY_STORE_URL=your-store.myshopify.com SHOPIFY_ACCESS_TOKEN=shpat_xxx node server.js
```

Server starts at `http://localhost:3000/sse`
