import { createHash } from "crypto";
import { notFound } from "next/navigation";
import { requireUser, siteUrl } from "@/lib/auth";
import { getQuiz, getResults } from "@/lib/quiz";
import { deleteQuiz, saveQuiz, setPublished } from "../../actions";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> };

// Thumbnail + file picker + "remove" tick box. The server keeps the old image unless told otherwise.
function ImageInput({ name, src }: { name: string; src?: string }) {
  return (
    <div className="img-input">
      {src && <img src={src} alt="" className="thumb" />}
      <input type="file" name={`${name}_file`} accept="image/*" className="file" />
      {src && <label className="check"><input type="checkbox" name={`${name}_rm`} /> Remove image</label>}
    </div>
  );
}

export default async function EditQuiz({ params, searchParams }: Props) {
  const { id } = await params;
  const { error, saved } = await searchParams;
  const user = await requireUser();
  const quiz = await getQuiz(id, user.id);
  if (!quiz) notFound();

  const results = await getResults(quiz);
  const shareUrl = `${await siteUrl()}/q/${id}`;
  // Re-mount the form whenever the saved quiz changes so inputs show fresh values.
  const version = createHash("md5").update(JSON.stringify(quiz)).digest("hex");

  return (
    <>
      <p><a href="/dashboard">← All quizzes</a></p>

      <div className="card row spread">
        <div>
          <span className={`pill ${quiz.published ? "live" : ""}`}>{quiz.published ? "Live" : "Draft"}</span>
          <div style={{ marginTop: 6 }}>
            {quiz.published
              ? <>Share: <a href={shareUrl} target="_blank">{shareUrl}</a></>
              : <span className="muted">Publish to get a student link.</span>}
          </div>
        </div>
        <form className="row">
          <button formAction={setPublished.bind(null, id, !quiz.published)} className={quiz.published ? "ghost" : ""}>
            {quiz.published ? "Unpublish" : "Publish"}
          </button>
          <button formAction={deleteQuiz.bind(null, id)} className="danger">Delete</button>
        </form>
      </div>

      {error && <p className="notice error">{error}</p>}
      {saved && !error && <p className="notice ok">Saved.</p>}

      <form action={saveQuiz.bind(null, id)} key={version}>
        <label>Quiz title</label>
        <input type="text" name="title" defaultValue={quiz.title} />

        {quiz.questions.map((q, i) => (
          <div className="card" key={i}>
            <div className="row spread">
              <strong>Question {i + 1}</strong>
              <label className="check"><input type="checkbox" name={`q${i}_del`} /> Delete question</label>
            </div>

            <textarea name={`q${i}_text`} defaultValue={q.text} rows={2} />

            <label>Options · select the correct one, leave text and image empty to drop</label>
            {[0, 1, 2, 3].map((o) => (
              <div className="option" key={o}>
                <input type="radio" name={`q${i}_a`} value={o} defaultChecked={q.answer === o} aria-label="Correct answer" />
                <div className="option-body">
                  <input type="text" name={`q${i}_o${o}`} defaultValue={q.options[o] ?? ""} placeholder={`Option ${o + 1}`} />
                  <ImageInput name={`q${i}_o${o}_img`} src={q.option_images?.[o] || undefined} />
                </div>
              </div>
            ))}

            <label>Explanation (shown after submitting)</label>
            <input type="text" name={`q${i}_exp`} defaultValue={q.explanation ?? ""} />
          </div>
        ))}

        <div className="row">
          <button name="intent" value="save">Save changes</button>
          <button name="intent" value="add" className="ghost">+ Add question</button>
          <span className="muted">Images up to 1 MB each</span>
        </div>
      </form>

      <h2>
        Results · {results.responses} {results.responses === 1 ? "response" : "responses"} · average {results.averagePct}%
      </h2>
      {results.responses === 0 ? (
        <p className="muted">No responses yet.</p>
      ) : (
        <>
          {results.perQuestion.map((q, i) => (
            <div className="card" key={i}>
              <div className="row spread"><span>{i + 1}. {q.question}</span><strong>{q.correctPct}%</strong></div>
              <div className="bar"><i style={{ width: `${q.correctPct}%` }} /></div>
            </div>
          ))}
          <table>
            <thead><tr><th>Student</th><th>Score</th><th>When</th></tr></thead>
            <tbody>
              {results.submissions.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td><td>{s.score}/{s.total}</td>
                  <td className="muted">{new Date(s.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
