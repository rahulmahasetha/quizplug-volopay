"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { checkPassword, hashPassword, newApiKey, requireUser, startSession } from "@/lib/auth";
import { getQuiz, grade, newId, type Question } from "@/lib/quiz";

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function signup(form: FormData) {
  const email = field(form, "email").toLowerCase();
  const password = field(form, "password");
  if (!email || password.length < 6) redirect("/?error=Use an email and a password of 6+ characters");

  const key = newApiKey();
  const rows = await sql`insert into users (email, password, api_key)
                         values (${email}, ${hashPassword(password)}, ${key})
                         on conflict (email) do nothing returning id`;
  if (!rows.length) redirect("/?error=That email already has an account. Log in instead.");
  await startSession(key);
  redirect("/dashboard");
}

export async function login(form: FormData) {
  const [user] = await sql`select password, api_key from users where email = ${field(form, "email").toLowerCase()}`;
  if (!user || !checkPassword(field(form, "password"), user.password)) redirect("/?error=Wrong email or password");
  await startSession(user.api_key);
  redirect("/dashboard");
}

export async function logout() {
  (await cookies()).delete("session");
  redirect("/");
}

const MAX_IMAGE = 1024 * 1024; // 1 MB per image, stored inline as a data URL

// An image slot keeps its current image unless a new file is chosen or "remove" is ticked.
async function readImage(form: FormData, name: string, current?: string) {
  if (form.get(`${name}_rm`)) return undefined;
  const file = form.get(`${name}_file`);
  if (!(file instanceof File) || file.size === 0) return current || undefined;
  if (!file.type.startsWith("image/")) throw new Error(`"${file.name}" isn't an image.`);
  if (file.size > MAX_IMAGE) throw new Error(`"${file.name}" is over 1 MB. Please use a smaller image.`);
  return `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
}

// The editor posts each question as q{i}_text, q{i}_o{0-3}, q{i}_o{0-3}_img, q{i}_a, q{i}_exp, q{i}_del.
async function readQuestions(form: FormData, previous: Question[]) {
  const questions: Question[] = [];
  for (let i = 0; form.has(`q${i}_text`); i++) {
    if (form.get(`q${i}_del`)) continue;
    const old = previous[i];

    const options = [];
    for (const o of [0, 1, 2, 3]) {
      const text = field(form, `q${i}_o${o}`);
      const image = await readImage(form, `q${i}_o${o}_img`, old?.option_images?.[o]);
      if (text || image) options.push({ o, text, image });
    }
    const text = field(form, `q${i}_text`);
    if (!text || options.length < 2) continue;

    questions.push({
      text,
      options: options.map((x) => x.text),
      option_images: options.some((x) => x.image) ? options.map((x) => x.image ?? "") : undefined,
      answer: Math.max(options.findIndex((x) => x.o === Number(form.get(`q${i}_a`))), 0),
      explanation: field(form, `q${i}_exp`) || undefined,
    });
  }
  return questions;
}

export async function saveQuiz(id: string, form: FormData) {
  const user = await requireUser();
  const quiz = await getQuiz(id, user.id);
  if (!quiz) redirect("/dashboard");

  let questions: Question[];
  try {
    questions = await readQuestions(form, quiz.questions);
  } catch (e) {
    redirect(`/quiz/${id}?error=${encodeURIComponent((e as Error).message)}`);
  }
  if (form.get("intent") === "add") questions.push({ text: "New question", options: ["Option A", "Option B"], answer: 0 });

  await sql`update quizzes set title = ${field(form, "title") || quiz.title}, questions = ${sql.json(questions)}
            where id = ${id}`;
  redirect(`/quiz/${id}?saved=1`);
}

export async function newQuiz() {
  const user = await requireUser();
  const id = newId();
  const starter: Question[] = [{ text: "New question", options: ["Option A", "Option B"], answer: 0 }];
  await sql`insert into quizzes (id, user_id, title, questions) values (${id}, ${user.id}, 'Untitled quiz', ${sql.json(starter)})`;
  redirect(`/quiz/${id}`);
}

export async function setPublished(id: string, published: boolean) {
  const user = await requireUser();
  await sql`update quizzes set published = ${published} where id = ${id} and user_id = ${user.id}`;
  revalidatePath(`/quiz/${id}`);
}

export async function deleteQuiz(id: string) {
  const user = await requireUser();
  await sql`delete from quizzes where id = ${id} and user_id = ${user.id}`;
  redirect("/dashboard");
}

export async function submitAnswers(id: string, form: FormData) {
  const quiz = await getQuiz(id);
  if (!quiz?.published) redirect(`/q/${id}`);

  const answers = quiz.questions.map((_, i) => (form.has(`a${i}`) ? Number(form.get(`a${i}`)) : -1));
  const name = field(form, "name").slice(0, 80) || "Anonymous";
  // The unique index on (quiz_id, lower(name)) also stops double-clicks from saving twice.
  const [sub] = await sql`insert into submissions (quiz_id, name, answers, score, total)
                          values (${id}, ${name}, ${sql.json(answers)}, ${grade(quiz.questions, answers)}, ${quiz.questions.length})
                          on conflict (quiz_id, lower(name)) do nothing
                          returning id`;
  if (!sub) redirect(`/q/${id}?error=${encodeURIComponent(`"${name}" has already submitted this quiz.`)}`);
  redirect(`/q/${id}?s=${sub.id}`);
}
