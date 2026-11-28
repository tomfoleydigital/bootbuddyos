import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDb } from "@/db/client";
import type { User } from "@/db/schema";
import { findActiveUserByEmail } from "@/server/users";

/**
 * The signed-in person, checked against the database on every request, so
 * removing someone from the allow-list takes effect straight away rather than
 * when their session expires. Redirects to sign-in if there is no valid user.
 */
export async function requireUser(): Promise<User> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) redirect("/signin");
  const user = await findActiveUserByEmail(getDb(), email);
  if (!user) redirect("/signin?error=AccessDenied");
  return user;
}
