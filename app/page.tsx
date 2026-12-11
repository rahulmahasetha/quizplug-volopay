import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { login, signup } from "./actions";

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentUser()) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <>
      <h1>Your Claude writes the quiz. QuizPlug runs the class.</h1>
      <p className="muted">
        Ask Claude for a quiz on any topic. It lands here, you tweak it, share one link, and students get graded
        instantly. Then ask Claude what your class got wrong.
      </p>

      <form className="card">
        <label>Email</label>
        <input type="email" name="email" required />
        <label>Password</label>
        <input type="password" name="password" required />
        {error && <p className="error">{error}</p>}
        <div className="row" style={{ marginTop: 14 }}>
          <button formAction={login}>Log in</button>
          <button formAction={signup} className="ghost">Create account</button>
        </div>
      </form>
    </>
  );
}
