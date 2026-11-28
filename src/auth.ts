import NextAuth, { type DefaultSession } from "next-auth";
import Google from "next-auth/providers/google";
import { getDb } from "@/db/client";
import type { Role } from "@/db/schema";
import { authoriseSignIn } from "@/server/users";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
  }
}

/**
 * Google sign-in. Reads AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from
 * the environment (Secret Manager on Cloud Run). Who may sign in is decided by
 * the users table, not by Google: see authoriseSignIn.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  trustHost: true,
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    async signIn({ profile }) {
      const user = await authoriseSignIn(getDb(), {
        email: profile?.email,
        emailVerified: profile?.email_verified === true,
        name: profile?.name,
        bootstrapAdminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL,
      });
      return user !== null;
    },
    async jwt({ token, profile }) {
      if (profile?.email) token.email = profile.email.toLowerCase();
      return token;
    },
  },
});
