import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { startSession } from "@/lib/auth";

/**
 * Starts a demo visit, no account needed, and opens the inbox on a real restaurant's reviews.
 * /demo?go=any opens Try any restaurant instead. It sets a cookie, so link to it with <a>:
 * next/link would fetch it ahead of the click.
 */
export async function GET(req: Request) {
  await startSession({ kind: "demo", id: randomUUID() });
  redirect(new URL(req.url).searchParams.get("go") === "any" ? "/dashboard/any-restaurant" : "/dashboard");
}
