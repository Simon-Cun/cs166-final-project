'use client';
import { useEffect, useState, useSyncExternalStore } from "react";
import { useSession } from "@/lib/auth";
import {
    apiGet,
    todayISO,
    type GameResult,
    type GameStats,
    type GroupSummary,
} from "@/lib/api";
import GameCard, { type GameData } from "@/components/GameCard";
import GroupBoard from "@/components/GroupBoard";
import PerfectWeekCard from "@/components/PerfectWeekCard";
import StreakCard from "@/components/StreakCard";
import StatCard from "@/components/StatCard";
import Navbar from "@/components/Navbar";
import { shortDate } from "@/components/ui";

const GAMES = ["Wordle", "Connections", "Krillion"];

function greeting(): string {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function todayLong(): string {
    return new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

const noopSubscribe = () => () => {};

export default function Dashboard() {
    const session = useSession();
    const token = session?.token;

    const [games, setGames] = useState<Record<string, GameData>>({});
    const [gameErrors, setGameErrors] = useState<Record<string, string>>({});
    const [groups, setGroups] = useState<GroupSummary[] | null>(null);
    const [scope, setScope] = useState<string | null>(null);
    const [boardError, setBoardError] = useState("");
    const greet = useSyncExternalStore(noopSubscribe, greeting, () => null);
    const dateLine = useSyncExternalStore(noopSubscribe, todayLong, () => null);

    useEffect(() => {
        if (!token) return;
        let cancelled = false;

        for (const game of GAMES) {
            const q = encodeURIComponent(game);
            Promise.all([
                apiGet<GameStats>(`/me/stats/?game=${q}&today=${todayISO(game)}`, token),
                apiGet<GameResult[]>(`/me/results/?game=${q}`, token),
            ])
                .then(([stats, results]) => {
                    if (!cancelled) setGames((g) => ({ ...g, [game]: { stats, results } }));
                })
                .catch((e: Error) => {
                    if (!cancelled) setGameErrors((g) => ({ ...g, [game]: e.message }));
                });
        }

        apiGet<GroupSummary[]>("/groups/", token)
            .then((g) => {
                if (cancelled) return;
                setGroups(g);
                setScope((cur) => cur ?? (g[0] ? `group-${g[0].group_id}` : "global"));
            })
            .catch((e: Error) => {
                if (!cancelled) {
                    setBoardError(e.message);
                    setGroups([]);
                    setScope((cur) => cur ?? "global");
                }
            });

        return () => {
            cancelled = true;
        };
    }, [token]);

    function changeScope(next: string) {
        if (next === scope) return;
        setBoardError("");
        setScope(next);
    }

    const scopeOptions = [
        ...(groups ?? []).map((g) => ({ value: `group-${g.group_id}`, label: g.name })),
        { value: "global", label: "Everyone" },
    ];
    const scopeQuery = scope === null ? null : scope === "global" ? "scope=global" : `group_id=${scope.slice("group-".length)}`;
    const boardName =
        scope === null
            ? "Your group"
            : scope === "global"
              ? "Everyone"
              : groups?.find((g) => `group-${g.group_id}` === scope)?.name ?? "Your group";

    const loaded = GAMES.filter((g) => games[g]);
    const allResults = loaded.flatMap((g) => games[g].results);
    const allLoaded = loaded.length === GAMES.length;

    const solved = allResults.filter((r) => r.completed).length;
    const firstDate = allResults.map((r) => r.puzzle_date).sort()[0];
    const wordleAvg = games.Wordle?.stats.average_score;

    return (
        <div className="flex min-h-screen flex-col bg-paper">
            <Navbar showLinks />
            <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-10 px-4 pb-16 pt-12 sm:px-8">
                {session === null && (
                    <div className="flex flex-col gap-4">
                        <h1 className="text-display-lg text-[44px] leading-[50px]">Today</h1>
                        <p className="notice notice-danger">You need to log in to see your puzzles.</p>
                    </div>
                )}

                {session && (
                    <div className="flex flex-col gap-2">
                        <h1 className="text-display-lg text-[44px] leading-[50px]">
                            {greet ?? "Hello"}, {session.player.username}
                        </h1>
                        <p className="min-h-[26px] text-[17px] text-ink-muted">
                            {dateLine}
                        </p>
                    </div>
                )}

                {session && (
                    <>
                        <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-3">
                            {GAMES.map((game) => (
                                <GameCard key={game} game={game} data={games[game]} error={gameErrors[game]} />
                            ))}
                        </div>

                        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                            <GroupBoard
                                groupName={boardName}
                                token={session.token}
                                query={scopeQuery}
                                scopes={scopeOptions.length > 1 ? scopeOptions : undefined}
                                scope={scope ?? undefined}
                                onScopeChange={changeScope}
                                me={session.player.username}
                                games={GAMES}
                                error={boardError}
                            />
                            <div className="flex flex-col gap-6 lg:pt-[60px]">
                                {allLoaded && <StreakCard games={games} />}
                                {scopeQuery && (
                                    <PerfectWeekCard token={session.token} query={scopeQuery} scopeName={boardName} me={session.player.username} />
                                )}
                            </div>
                        </div>

                        <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-3">
                            <StatCard
                                label="Puzzles played"
                                value={allLoaded ? String(allResults.length) : "…"}
                                sub={firstDate ? `Since ${shortDate(firstDate)}` : "Nothing logged yet"}
                            />
                            <StatCard
                                label="Completion rate"
                                value={allLoaded ? (allResults.length ? String(Math.round((solved / allResults.length) * 100)) : "—") : "…"}
                                unit={allResults.length ? "%" : undefined}
                                sub={`${solved} of ${allResults.length} solved`}
                            />
                            <StatCard
                                label="Avg guesses"
                                value={wordleAvg != null ? wordleAvg.toFixed(1) : allLoaded ? "—" : "…"}
                                unit="Wordle"
                                sub={
                                    <span className="inline-flex items-center gap-1">
                                        Lower is better
                                    </span>
                                }
                            />
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
