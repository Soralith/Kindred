# Kindred

A WhatsApp-inspired chat for making AI characters who feel like your people. Your profile, characters, photos, settings, and conversations are stored in a local SQLite database. There is no account or cloud database.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app creates `data/kindred.sqlite` automatically and keeps your data when you stop and restart the server. Existing data in browser `localStorage` is migrated into SQLite the first time the app starts after this update. Back up `data/kindred.sqlite` to keep a copy of your profile and conversations.

## AI providers

The sidebar settings button controls the theme, AI provider, and model. Without an API key, Gemini mode uses a small demo reply generator.

### Google Gemini

Gemini uses a server-side key. Copy `.env.example` to `.env.local` and add your key:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

Restart the dev server after changing environment variables. The Gemini key is only used by the server-side `/api/chat` route. When you chat with Gemini, the current conversation and the character/profile details needed for its reply are sent to Google’s Gemini API.

### OpenRouter

Choose **OpenRouter** in Settings, paste your OpenRouter API key, then browse or enter a model ID. The model catalog is loaded from OpenRouter. The key is saved in the local SQLite database and sent to the server with chat requests. OpenRouter receives the conversation and character/profile context to generate each reply.

Kindred is a single-user personal app: all browsers connected to this server use the same local database. It does not currently have accounts or per-user data separation. Supabase environment variables are ignored; Kindred does not connect to Supabase.

## Local data

- Profile, character details, profile photos, AI settings, and conversations are saved in `data/kindred.sqlite` on the machine running the app.
- Profile and character images are stored as data URLs in the database.
- Set `KINDRED_DATABASE_NAME` to change the SQLite filename (it remains inside the `data` directory).

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run typecheck` — TypeScript checks
