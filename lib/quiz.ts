import { randomBytes } from "crypto";
import { sql } from "./db";

export type Question = {
  text: string;
  options: string[];
  option_images?: string[];  // same order as options, "" where an option has no image
  answer: number;
  explanation?: string;
};
export type Quiz = { id: string; user_id: number; title: string; questions: Question[]; published: boolean };
export type Submission = { id: number; name: string; answers: number[]; score: number; total: number; created_at: Date };

export const newId = () => randomBytes(5).toString("base64url");

export const grade = (questions: Question[], answers: number[]) =>
  questions.filter((q, i) => answers[i] === q.answer).length;

export async function getQuiz(id: string, userId?: number) {
  const [quiz] = userId
    ? await sql<Quiz[]>`select * from quizzes where id = ${id} and user_id = ${userId}`
    : await sql<Quiz[]>`select * from quizzes where id = ${id}`;
  return quiz;
}

// Everything a teacher (or their Claude) needs to see how a class did.
export async function getResults(quiz: Quiz) {
  const subs = await sql<Submission[]>`
    select * from submissions where quiz_id = ${quiz.id} order by created_at desc`;
  const n = subs.length;
  const avg = n ? subs.reduce((sum, s) => sum + s.score / s.total, 0) / n : 0;

  const perQuestion = quiz.questions.map((q, i) => {
    const picks = q.options.map((_, o) => subs.filter((s) => s.answers[i] === o).length);
    const correct = picks[q.answer] ?? 0;
    return {
      question: q.text,
      correctPct: n ? Math.round((correct / n) * 100) : 0,
      picks: q.options.map((option, o) => ({ option, count: picks[o], correct: o === q.answer })),
    };
  });

  return { responses: n, averagePct: Math.round(avg * 100), perQuestion, submissions: subs };
}
