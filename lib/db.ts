import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Add it to .env.local (local) or Vercel env vars (production).");

// prepare: false keeps it compatible with Supabase's transaction pooler.
export const sql = postgres(url, { prepare: false });
