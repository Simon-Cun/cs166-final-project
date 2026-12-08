'use client';
import { useEffect, useState } from "react";
import { apiGet, todayISO, type GameResult, type GameStats } from "@/lib/api";
import StatusTick, { type TodayStatus } from "@/components/StatusTick";

type Props = {
    game: string;
    token: string;
};

type State =
    | { kind: "loading" }
    | { kind: "error"; message: string }
    | { kind: "ready"; stats: GameStats; today: GameResult | null };

export default function GameCard({ game, token }: Props) {
    const [state, setState] = useState<State>({ kind: "loading" });

    useEffect(() => {
        let cancelled = false;
        const today = todayISO(game);
        const q = encodeURIComponent(game);

        Promise.all([
            apiGet<GameStats>(`/me/stats/?game=${q}&today=${today}`, token),
            apiGet<GameResult[]>(`/me/results/?game=${q}`, token),
        ])
            .then(([stats, results]) => {
                if (cancelled) return;
                const todays = results.find((r) => r.puzzle_date === today) ?? null;
                setState({ kind: "ready", stats, today: todays });
            })
            .catch((e: Error) => {
                if (!cancelled) setState({ kind: "error", message: e.message });
            });

        return () => {
            cancelled = true;
        };
    }, [game, token]);

    const status: TodayStatus =
        state.kind !== "ready" || !state.today
            ? "not-attempted"
            : state.today.completed
              ? "completed"
              : "failed";

    return (
        <div className="flex flex-1 flex-col gap-4 rounded-xl border-2 border-tileBackground bg-tileBackground/20 p-5 text-white">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">{game}</h2>
                <StatusTick status={status} />
            </div>

            {state.kind === "loading" && <p className="text-white/60">Loading…</p>}
            {state.kind === "error" && <p className="text-sm text-red-400">{state.message}</p>}

            {state.kind === "ready" && (
                <>
                    <div className="flex gap-6">
                        <div>
                            <p className="text-3xl font-bold text-streak">{state.stats.current_streak}</p>
                            <p className="text-sm text-white/70">Current streak</p>
                        </div>
                        <div>
                            <p className="text-3xl font-bold">{state.stats.longest_streak}</p>
                            <p className="text-sm text-white/70">Longest streak</p>
                        </div>
                    </div>

                    <p className="text-sm text-white/80">
                        Today:{" "}
                        {state.today
                            ? `#${state.today.puzzle_number} · ${state.today.completed ? "Solved" : "Failed"}${
                                  state.today.score !== null ? ` · score ${state.today.score}` : ""
                              }`
                            : "Not played yet"}
                    </p>
                </>
            )}
        </div>
    );
}
