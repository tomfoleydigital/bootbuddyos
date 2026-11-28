import { signOut } from "@/auth";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const tiles = ["Revenue inc VAT", "Revenue ex VAT", "Orders", "Average order value"];

export default async function Home() {
  const user = await requireUser();
  const firstName = user.name?.split(" ")[0] ?? user.email;

  return (
    <main className="home">
      <header>
        <h1>Morning, {firstName}</h1>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/signin" });
          }}
        >
          <button type="submit" className="link">Sign out</button>
        </form>
      </header>
      <section className="tiles" aria-label="Today's numbers">
        {tiles.map((label) => (
          <div key={label} className="tile">
            <span className="label">{label}</span>
            <span className="value">–</span>
            <span className="hint">Arrives in R1</span>
          </div>
        ))}
      </section>
      <section className="columns">
        <div><h2>Needs you</h2><p className="empty">Nothing yet.</p></div>
        <div><h2>Due</h2><p className="empty">Nothing yet.</p></div>
        <div><h2>Coming up</h2><p className="empty">Nothing yet.</p></div>
      </section>
    </main>
  );
}
