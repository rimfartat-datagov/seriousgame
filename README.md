# Data office: the data governance game

**Play it:** https://rimfartat-datagov.github.io/seriousgame/

A five-minute 3D serious game about data governance, set in a comic-style Dubai office at dusk.
Players pick a suited persona, walk through three rooms (Foundations, Platform floor, Value lab)
and make twelve decisions across the DAMA-DMBOK knowledge areas. A live board tracks quality,
trust, compliance, speed, budget and AI readiness against rival companies, and a debrief explains
the lesson behind every choice.

- `index.html` and `config.js` – the game (static, no build step)
- `google-sheets/Code.gs` – Google Apps Script that stores scores in a Google Sheet and emails results
- `supabase/schema.sql` – leaderboard and email opt-in tables, with row-level security
- `supabase/functions/send-results` – edge function that emails a player their results (via Resend)
- `.github/workflows/pages.yml` – deploys the game to GitHub Pages on every push to `main`
- `v1.py` – the first version, a Streamlit quiz prototype (`pip install -r requirements.txt && streamlit run v1.py`)

## Product design

| | |
|---|---|
| **Problem** | Data governance training is slide-heavy; people learn the DAMA vocabulary but not the trade-offs. |
| **Users** | Data teams, business data owners and stewards, leaders starting a governance programme. |
| **Core loop** | Pick a persona → 12 timed decisions in 3 rooms → live KPI impact → debrief with one lesson per choice. |
| **Design principle** | No "obviously right" answers: every option costs something, and shortcuts return later as incidents. |
| **Learning transfer** | The debrief maps every decision to its DAMA-DMBOK knowledge area, ready for a facilitated discussion. |

```mermaid
flowchart LR
  L[Lobby: choose persona] --> R1[Room 1 · Foundations<br/>governance, metadata, privacy, content]
  R1 --> R2[Room 2 · Platform floor<br/>architecture, modeling, ops, integration]
  R2 --> R3[Room 3 · Value lab<br/>quality, master data, BI, AI]
  R3 --> D[Debrief and leaderboard]
  D -. optional .-> E[Results by email]
```

**Scoring.** Six KPIs (quality, trust, compliance, speed, budget, AI readiness) roll up into a data-driven
index and a maturity stage, from *Data chaos* to *AI-native*. The player's own areas carry 30% more impact,
and four simulated rival companies set the pace.

**Stack.** One static HTML page with Three.js (cel-shaded 3D, no build step), GitHub Pages for hosting,
Supabase (Postgres with row-level security) for the leaderboard, and a Supabase Edge Function with Resend
for result emails.

## 1. Publish the game (GitHub Pages)

1. Repository **Settings → Pages → Source: Deploy from a branch, `main`, `/ (root)`** (or GitHub Actions; both work).
2. Push to `main`. The game goes live at
   `https://<your-user>.github.io/<repo>/`.

The game works straight away. Until step 2 is done, the leaderboard is per device only.

## 2. Turn on the shared leaderboard: Google Sheets (simplest)

1. Create a Google Sheet, then **Extensions → Apps Script**. Replace the code with `google-sheets/Code.gs` and save.
2. **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**. Authorise when asked.
3. Copy the web app URL (ends in `/exec`) into `sheetsUrl` in `config.js`, then push.

Scores land in the **Scores** tab. Opted-in emails land in the **Emails** tab, are never shown on the
leaderboard, and players who opt in get their results from your Gmail (about 100 emails a day on a free account).
The sheet itself stays private to you.

## 2b. Or use Supabase (free tier)

1. Create a project at supabase.com.
2. In **SQL editor**, run `supabase/schema.sql`.
3. In **Project settings → API**, copy the project URL and the `anon` public key into `config.js`, then push.

Names and scores are public; emails are stored in a separate table that only the edge function can read.

## 3. Turn on result emails (Resend)

1. Create a Resend account, verify a sending domain, and create an API key.
2. Install the Supabase CLI, then from this folder:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase secrets set RESEND_API_KEY=<key> FROM_EMAIL="Data office <results@yourdomain.com>" ALLOWED_ORIGIN=https://<your-user>.github.io
supabase functions deploy send-results
```

Each score can trigger at most one email, and only within 15 minutes of being saved.

## Notes

- Scores are computed in the browser, so a determined player could submit a fake score.
  For a workshop that's usually fine; for a public competition, move scoring server-side.
- Collecting emails: add your privacy notice link next to the email field if you run this for an organisation.
