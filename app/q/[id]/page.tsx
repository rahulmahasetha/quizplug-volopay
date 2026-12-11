import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { getQuiz, type Submission } from "@/lib/quiz";
import { submitAnswers } from "../../actions";
import { SubmitButton } from "./submit-button";

export const dynamic = "force-dynamic";

function OptionContent({ text, image }: { text: string; image?: string }) {
  return (
    <span className="option-content">
      {image && <img src={image} alt={text} className="opt-pic" />}
      {text}
    </span>
  );
}

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string; error?: string }> };

export default async function TakeQuiz({ params, searchParams }: Props) {
  const { id } = await params;
  const { s, error } = await searchParams;
  const quiz = await getQuiz(id);
  if (!quiz?.published) notFound();

  const [sub] = s && /^\d+$/.test(s)
    ? await sql<Submission[]>`select * from submissions where id = ${Number(s)} and quiz_id = ${id}`
    : [];

  // After submitting: show the score and walk through each answer.
  if (sub) {
    return (
      <>
        <h1>{quiz.title}</h1>
        <div className="card"><h2 style={{ margin: 0 }}>{sub.name}, you scored {sub.score}/{sub.total}</h2></div>
        {quiz.questions.map((q, i) => (
          <div className="card" key={i}>
            <strong>{i + 1}. {q.text}</strong>
            {q.options.map((opt, o) => (
              <div key={o} className={`choice ${o === q.answer ? "right" : sub.answers[i] === o ? "wrong" : ""}`}>
                <OptionContent text={opt} image={q.option_images?.[o]} />
                {sub.answers[i] === o && <span className="muted">(your answer)</span>}
              </div>
            ))}
            {q.explanation && <p className="muted">{q.explanation}</p>}
          </div>
        ))}
      </>
    );
  }

  return (
    <form action={submitAnswers.bind(null, id)}>
      <h1>{quiz.title}</h1>
      <p className="muted">{quiz.questions.length} {quiz.questions.length === 1 ? "question" : "questions"}</p>
      {error && <p className="notice error">{error}</p>}
      <label>Your name</label>
      <input type="text" name="name" required />
      {quiz.questions.map((q, i) => (
        <div className="card" key={i}>
          <strong>{i + 1}. {q.text}</strong>
          {q.options.map((opt, o) => (
            <label className="choice" key={o}>
              <input type="radio" name={`a${i}`} value={o} required />
              <OptionContent text={opt} image={q.option_images?.[o]} />
            </label>
          ))}
        </div>
      ))}
      <SubmitButton />
    </form>
  );
}
