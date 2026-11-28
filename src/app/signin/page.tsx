import { signIn } from "@/auth";

export const metadata = { title: "Sign in · BootBuddy OS" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="signin">
      <h1>BootBuddy OS</h1>
      {error === "AccessDenied" ? (
        <p className="notice">That Google account isn&apos;t on the list. Ask an admin to add you.</p>
      ) : error ? (
        <p className="notice">Sign-in didn&apos;t work. Please try again.</p>
      ) : null}
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
      >
        <button type="submit">Sign in with Google</button>
      </form>
    </main>
  );
}
