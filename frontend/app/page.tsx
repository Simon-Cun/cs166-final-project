'use client';
import {useRouter} from "next/navigation";
import {clearSession, useSession} from "@/lib/auth";
import Navbar from "@/components/Navbar";

const TILES = ["solved", "solved", "missed", "solved", "solved", "solved", "empty"] as const;

export default function Home() {
  const router = useRouter();
  const session = useSession();

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <Navbar />
      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col justify-center gap-8 px-4 py-16 sm:px-6">
        <div className="flex gap-1" aria-hidden>
          {TILES.map((t, i) => (
            <span
              key={i}
              className={`h-6 w-6 ${
                t === "solved"
                  ? "bg-tile-solved"
                  : t === "missed"
                    ? "border border-line-strong bg-tile-missed"
                    : "border border-dashed border-line-strong bg-tile-empty"
              }`}
            />
          ))}
        </div>

        {session === undefined ? null : session ? (
          <>
            <h1 className="font-display text-5xl font-bold leading-tight tracking-tight sm:text-[56px] sm:leading-[60px]">
              Welcome back, {session.player.username}
            </h1>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => router.push("/Dashboard")} className="btn btn-primary px-5 py-3">
                Go to today
              </button>
              <button onClick={clearSession} className="btn btn-secondary px-5 py-3">
                Log out
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex max-w-2xl flex-col gap-4">
              <h1 className="font-display text-5xl font-bold leading-tight tracking-tight sm:text-[56px] sm:leading-[60px]">
                Every daily puzzle, one scoreboard.
              </h1>
              <p className="text-ink-muted">
                Wordle, Connections and Krillion results in one place: streaks, history and a
                leaderboard for you and your friends.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => router.push("/SignUp")} className="btn btn-primary px-5 py-3">
                Create an account
              </button>
              <button onClick={() => router.push("/LogIn")} className="btn btn-secondary px-5 py-3">
                Log in
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
