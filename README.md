# QuizPlug

**Your Claude writes the quiz. QuizPlug runs the class.**

**Live app:** [https://quizplug-volopay.vercel.app](https://quizplug-volopay.vercel.app/)

QuizPlug is a lightweight quiz platform built for teachers who already use Claude. Instead of building yet another AI wrapper with its own API keys and billing, QuizPlug connects directly to the teacher's own Claude account over MCP (Model Context Protocol).

You ask Claude to draft a quiz, Claude saves it straight into QuizPlug, you review or tweak it in the browser, share the link with your students, and they get instant grading with explanations. Afterwards, you can ask Claude to pull the class results and break down what students struggled with.

There's no AI inside QuizPlug and no AI keys to configure—QuizPlug just handles storage, editing, sharing, and grading.

---

## Screenshots

| Teacher dashboard | Quiz editor (Claude's draft, editable) |
|---|---|
| ![Dashboard](docs/screenshots/02-dashboard.png) | ![Quiz editor](docs/screenshots/03-quiz-editor.png) |

| Picture answer options | What students see |
|---|---|
| ![Option images in the editor](docs/screenshots/04-option-images.png) | ![Student quiz](docs/screenshots/05-student-quiz.png) |

| Instant score with explanations | Class results |
|---|---|
| ![Student score](docs/screenshots/06-student-score.png) | ![Class results](docs/screenshots/07-class-results.png) |

| Sign in | On a phone |
|---|---|
| ![Sign in](docs/screenshots/01-sign-in.png) | ![Mobile](docs/screenshots/08-mobile.png) |

---

## How it works

1. **Teacher signs up** on QuizPlug and gets a personal MCP connector URL from the dashboard.
2. **Teacher connects Claude** using that URL in **Settings → Connectors → Add custom connector**.
3. **Claude creates a draft quiz** via MCP (`create_quiz`), returning an edit link and a student share link.
4. **Teacher reviews & publishes** the quiz at `/quiz/[id]` (optionally editing questions, explanations, or option images).
5. **Students take the quiz** at `/q/[id]`, submit their answers, and see their score and explanations right away.
6. **Claude analyzes results** (`get_results`) so the teacher can see average scores, per-question accuracy, and common wrong picks.

---

## Tech stack

- **Framework:** Next.js 16 (App Router + Server Actions)
- **Database:** Postgres (`postgres` client, works with Supabase Transaction Pooler or local Postgres)
- **MCP:** `@modelcontextprotocol/sdk` (stateless per-teacher API key auth)
- **Validation:** `zod`
- **Deployment:** Vercel

---

## Project layout

```text
app/
  api/mcp/route.ts     Stateless MCP endpoint authenticated per teacher
  page.tsx             Teacher sign-up / log-in page
  dashboard/page.tsx   Quiz list + personal Claude connector URL
  quiz/[id]/page.tsx   Quiz editor, publish toggle, and results breakdown
  q/[id]/page.tsx      Public student quiz page with instant grading
  actions.ts           Server actions for auth, quiz editing, and submissions
lib/
  tools.ts             MCP tool definitions (create_quiz, list_quizzes, update_quiz, get_results)
  quiz.ts              Quiz types, grading logic, and results aggregation
  auth.ts              Password hashing, cookie sessions, and API key lookup
  db.ts                Postgres connection setup
schema.sql             Database tables (users, quizzes, submissions)
docs/screenshots/      Product screenshots used in this README
```

---

## MCP tools exposed to Claude

| Tool | Purpose |
|---|---|
| `create_quiz` | Saves a new quiz (draft by default) and returns the edit and share links |
| `list_quizzes` | Lists the teacher's quizzes with publish status and response counts |
| `update_quiz` | Updates the title, replaces questions, or publishes/unpublishes a quiz |
| `get_results` | Returns average score, % correct per question, option pick counts, and student scores |

---

## Running locally

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure your database**

   Copy `.env.example` to `.env.local` and add your Postgres connection string:

   ```bash
   cp .env.example .env.local
   ```

   ```env
   DATABASE_URL=postgres://user:password@host:6543/postgres
   ```

3. **Create the tables**

   Run `schema.sql` against your Postgres database (for example, in the Supabase SQL Editor or via `psql`):

   ```bash
   psql "$DATABASE_URL" -f schema.sql
   ```

4. **Start the dev server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Connecting to Claude

1. Sign in at [quizplug-volopay.vercel.app](https://quizplug-volopay.vercel.app/) (or your own deployment) and copy your personal MCP URL from the dashboard.
2. In Claude, go to **Settings → Connectors → Add custom connector**.
3. Name it `QuizPlug` and paste your connector URL.
   > **Note:** Claude's web connectors require a public `https://` URL. If you're testing locally, expose port `3000` with a tunnel (`ngrok http 3000` or `cloudflared tunnel --url http://localhost:3000`) and use the `https://` tunnel URL, or deploy the app to Vercel first.
4. Try a prompt in a new Claude chat:
   - *"Create a 5-question quiz on fractions for class 6 in QuizPlug."*
   - *"Publish it."*
   - *"How did my class do on the fractions quiz? What did they get wrong?"*

---

## Testing the MCP endpoint directly

You can verify the MCP server without Claude using `curl`:

```bash
curl -X POST "https://quizplug-volopay.vercel.app/api/mcp?key=<your-key>" \
  -H "content-type: application/json" \
  -H "accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Or inspect it interactively with the MCP Inspector:

```bash
npx @modelcontextprotocol/inspector
```

---

## Deploying to Vercel

1. **Database:** Create a free Supabase project, run `schema.sql` in the SQL Editor, and copy the **Transaction pooler** connection string from **Project Settings → Database**.
2. **App:** Push this repository to GitHub and import it in Vercel.
3. Add `DATABASE_URL` in Vercel's environment variables and deploy.
4. Open your deployed site, create a teacher account, and copy your connector URL from the dashboard.

---

## Ideas for later

- OAuth for the MCP connector instead of passing a key in the URL
- Timed quizzes and per-class rosters
- Google Classroom export
