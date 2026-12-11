import { requireUser, siteUrl } from "@/lib/auth";
import { sql } from "@/lib/db";
import { logout, newQuiz } from "../actions";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const user = await requireUser();
  const connector = `${await siteUrl()}/api/mcp?key=${user.api_key}`;
  const quizzes = await sql`
    select q.id, q.title, q.published, jsonb_array_length(q.questions) as count,
           (select count(*)::int from submissions s where s.quiz_id = q.id) as responses
    from quizzes q where q.user_id = ${user.id} order by q.created_at desc`;

  return (
    <>
      <div className="row spread">
        <h1>Your quizzes</h1>
        <form className="row">
          <button formAction={newQuiz} className="ghost">+ Blank quiz</button>
          <button formAction={logout} className="ghost">Log out</button>
        </form>
      </div>
      <p className="muted">Signed in as {user.email}</p>

      {quizzes.length === 0 && (
        <div className="card muted">No quizzes yet. Connect Claude below and ask: “Make a 5-question quiz on photosynthesis.”</div>
      )}
      {quizzes.map((q) => (
        <a key={q.id} href={`/quiz/${q.id}`} className="card row spread" style={{ textDecoration: "none", color: "inherit" }}>
          <div>
            <strong>{q.title}</strong>
            <div className="muted">{q.count} questions · {q.responses} responses</div>
          </div>
          <span className={`pill ${q.published ? "live" : ""}`}>{q.published ? "Live" : "Draft"}</span>
        </a>
      ))}

      <h2>Connect your Claude</h2>
      <div className="card">
        <ol style={{ margin: 0, paddingLeft: 20 }}>
          <li>In Claude, open <b>Settings → Connectors → Add custom connector</b>.</li>
          <li>Name it <b>QuizPlug</b> and paste this URL (keep it private, it acts as your password):</li>
        </ol>
        <p><code>{connector}</code></p>
        <p className="muted">Then try: “Create a 5-question quiz on fractions for class 6 in QuizPlug.”</p>
      </div>
    </>
  );
}
