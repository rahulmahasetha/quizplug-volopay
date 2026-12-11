import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "./db";

export type User = { id: number; email: string; api_key: string };

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

export function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(Buffer.from(hash, "hex"), scryptSync(password, salt, 32));
}

export const newApiKey = () => "qp_" + randomBytes(18).toString("base64url");

// One key does double duty: the browser session cookie and the Claude connector URL.
export async function userByKey(key?: string | null) {
  if (!key) return null;
  const [user] = await sql<User[]>`select id, email, api_key from users where api_key = ${key}`;
  return user ?? null;
}

export async function currentUser() {
  return userByKey((await cookies()).get("session")?.value);
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/");
  return user;
}

export async function startSession(apiKey: string) {
  (await cookies()).set("session", apiKey, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 60 * 60 * 24 * 30,
  });
}

export async function siteUrl() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}
