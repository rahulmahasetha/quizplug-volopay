import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { sql } from "./db";
import { getQuiz, getResults, newId } from "./quiz";
import type { User } from "./auth";

const question = z.object({
  text: z.string().describe("The question itself"),
  options: z.array(z.string()).min(2).max(4).describe("2 to 4 answer choices"),
  option_images: z.array(z.string()).max(4).optional()
    .describe("Optional public image URLs, one per option in the same order; use \"\" for options without an image"),
  answer: z.number().int().min(0).describe("Index of the correct option (0-based)"),
  explanation: z.string().optional().describe("Shown to the student after they submit"),
});

const reply = (data: unknown, isError = false) => ({
  content: [{ type: "text" as const, text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }],
  isError,
});

const notFound = () => reply("No quiz with that id in this account. Call list_quizzes to see your quizzes.", true);

export function registerTools(server: McpServer, user: User, site: string) {
  const links = (id: string) => ({ edit_url: `${site}/quiz/${id}`, share_url: `${site}/q/${id}` });

  server.registerTool("create_quiz", {
    description:
      "Save a new quiz to the teacher's QuizPlug account. It starts as a draft: the teacher reviews it at edit_url " +
      "and publishes it, then students take it at share_url. Make sure every answer index is correct.",
    inputSchema: { title: z.string(), questions: z.array(question).min(1), publish: z.boolean().optional() },
  }, async ({ title, questions, publish = false }) => {
    const id = newId();
    await sql`insert into quizzes (id, user_id, title, questions, published)
              values (${id}, ${user.id}, ${title}, ${sql.json(questions)}, ${publish})`;
    return reply({ id, title, published: publish, ...links(id) });
  });

  server.registerTool("list_quizzes", {
    description: "List the teacher's quizzes with their ids, status and number of student responses.",
    inputSchema: {},
  }, async () => {
    const rows = await sql`
      select q.id, q.title, q.published, jsonb_array_length(q.questions) as questions,
             (select count(*)::int from submissions s where s.quiz_id = q.id) as responses
      from quizzes q where q.user_id = ${user.id} order by q.created_at desc`;
    return reply(rows.length ? rows.map((r) => ({ ...r, ...links(r.id) })) : "No quizzes yet.");
  });

  server.registerTool("update_quiz", {
    description: "Change a quiz's title, replace its questions, or publish/unpublish it. Only send the fields to change. " +
      "Sending questions replaces all of them, including any images the teacher uploaded.",
    inputSchema: {
      quiz_id: z.string(),
      title: z.string().optional(),
      questions: z.array(question).min(1).optional(),
      published: z.boolean().optional(),
    },
  }, async ({ quiz_id, title, questions, published }) => {
    const quiz = await getQuiz(quiz_id, user.id);
    if (!quiz) return notFound();
    await sql`update quizzes set
                title = ${title ?? quiz.title},
                questions = ${sql.json(questions ?? quiz.questions)},
                published = ${published ?? quiz.published}
              where id = ${quiz_id}`;
    return reply({ updated: quiz_id, ...links(quiz_id) });
  });

  server.registerTool("get_results", {
    description:
      "Get student results for a quiz: average score, % correct per question and how often each option was picked. " +
      "Use it to spot which ideas the class misunderstood.",
    inputSchema: { quiz_id: z.string() },
  }, async ({ quiz_id }) => {
    const quiz = await getQuiz(quiz_id, user.id);
    if (!quiz) return notFound();
    const { submissions, ...summary } = await getResults(quiz);
    return reply({
      title: quiz.title,
      ...summary,
      students: submissions.map((s) => ({ name: s.name, score: `${s.score}/${s.total}` })),
    });
  });
}
