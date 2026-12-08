'use client';
import { useEffect, useMemo, useState } from "react";
import Navbar from "@/components/Navbar";
import { Monogram, RankMedal, Segmented } from "@/components/ui";
import { getSession, useSession } from "@/lib/auth";
import { apiGet, daysAgoISO, todayISO, type GroupSummary, type LeaderboardResult } from "@/lib/api";

type Board = "Overall" | "Wordle" | "Krillion" | "Connections";
type Period = "today" | "week" | "all";

const BOARDS: Board[] = ["Overall", "Wordle", "Krillion", "Connections"];
const PERIODS: { value: Period; label: string }[] = [
    { value: "today", label: "Today" },
    { value: "week", label: "This week" },
    { value: "all", label: "All time" },
];
const GAMES = ["Wordle", "Krillion", "Connections"] as const;

type Row = { rank: number; username: string; score: number; played: number };


function normalize(r: LeaderboardResult): number {
    const score = r.score ?? 0;
    switch (r.game) {
        case "Wordle":
            return r.completed ? ((7 - score) / 6) * 100 : 0;
        case "Connections":
            return r.completed ? ((4 - score) / 4) * 100 : 0;
        case "Krillion":
            return (score / 700) * 100;
        default:
            return 0;
    }
}

function round2(n: number): number {
    return Number(n.toFixed(2));
}

function inPeriod(r: LeaderboardResult, period: Period): boolean {
    const today = todayISO(r.game);
    const start = period === "today" ? today : period === "week" ? daysAgoISO(6, r.game) : null;
    return (start === null || r.puzzle_date >= start) && r.puzzle_date <= today;
}

function buildRows(results: LeaderboardResult[], board: Board, period: Period): Row[] {
    const periodResults = results.filter((r) => inPeriod(r, period));


    const byPlayer = new Map<string, Map<string, number[]>>();
    for (const r of periodResults) {
        if (!byPlayer.has(r.username)) byPlayer.set(r.username, new Map());
        const games = byPlayer.get(r.username)!;
        if (!games.has(r.game)) games.set(r.game, []);
        games.get(r.game)!.push(normalize(r));
    }

    const avg = (xs: number[] | undefined) =>
        xs && xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;

    const rows: Omit<Row, "rank">[] = [];
    for (const [username, games] of byPlayer) {
        if (board === "Overall") {
            const total = GAMES.reduce((sum, g) => sum + avg(games.get(g)), 0);
            const played = GAMES.reduce((n, g) => n + (games.get(g)?.length ?? 0), 0);
            rows.push({ username, score: round2(total / GAMES.length), played });
        } else {
            const scores = games.get(board);
            if (!scores) continue;
            rows.push({ username, score: round2(avg(scores)), played: scores.length });
        }
    }

    rows.sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));

    let rank = 0;
    return rows.map((row, i) => {
        if (i === 0 || row.score !== rows[i - 1].score) rank = i + 1;
        return { ...row, rank };
    });
}

export default function Leaderboard() {
    const [groups, setGroups] = useState<GroupSummary[] | null>(null);
    const [scope, setScope] = useState<string>("global");
    const [results, setResults] = useState<LeaderboardResult[] | null>(null);
    const [error, setError] = useState("");
    const [board, setBoard] = useState<Board>("Overall");
    const [period, setPeriod] = useState<Period>("today");


    useEffect(() => {
        const session = getSession();
        if (!session) return;
        let cancelled = false;
        apiGet<GroupSummary[]>("/groups/", session.token)
            .then((g) => {
                if (cancelled) return;
                setGroups(g);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        const session = getSession();
        if (!session) return;
        let cancelled = false;
        const query = scope === "global" ? "scope=global" : `group_id=${scope.slice("group-".length)}`;
        apiGet<LeaderboardResult[]>(`/leaderboard/results/?${query}`, session.token)
            .then((r) => {
                if (!cancelled) setResults(r);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => {
            cancelled = true;
        };
    }, [scope]);

    const rows = useMemo(
        () => (results ? buildRows(results, board, period) : []),
        [results, board, period],
    );
    const session = useSession();
    const me = session?.player.username;
    const message = session === null ? "You need to log in to see the leaderboard." : error;
    const scopeName =
        scope === "global" ? "Everyone" : groups?.find((g) => `group-${g.group_id}` === scope)?.name ?? "Your group";
    const scopeOptions = [
        { value: "global", label: "Everyone" },
        ...(groups ?? []).map((g) => ({ value: `group-${g.group_id}`, label: g.name })),
    ];
    function changeScope(next: string) {
        if (next === scope) return;
        setResults(null);
        setError("");
        setScope(next);
    }

    return (
        <div className="flex min-h-screen flex-col bg-paper">
            <Navbar showLinks />
            <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 pb-16 pt-12 sm:px-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="flex flex-col gap-2">
                        <h1 className="text-display-lg text-[44px] leading-[50px]">Leaderboard</h1>
                        <p className="text-[17px] text-ink-muted">
                            {scope === "global" ? "Every player on Daily Puzzle Tracker" : scopeName}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Segmented label="Who" options={scopeOptions} value={scope} onChange={changeScope} />
                        <Segmented label="Time period" options={PERIODS} value={period} onChange={setPeriod} />
                    </div>
                </div>
                <div className="card flex w-full flex-col gap-0 p-0">
                    <div className="flex flex-wrap items-start justify-between gap-4 px-8 pb-5 pt-6">
                        <div className="flex flex-col gap-1">
                            <h2 className="text-title text-[22px] leading-7">{board === "Overall" ? "All games" : board}</h2>
                            <p className="flex items-center gap-1.5 text-caption text-[14px] text-ink-muted">
                                Highest average wins, each game scored out of 100
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <Segmented
                                label="Leaderboard"
                                options={BOARDS.map((b) => ({ value: b, label: b }))}
                                value={board}
                                onChange={setBoard}
                            />
                        </div>
                    </div>
                    {message && <p className="notice notice-danger mx-8 mb-6">{message}</p>}
                    {!message && !results && <p className="px-8 pb-6 text-ink-muted">Loading…</p>}
                    {results && rows.length === 0 && (
                        <p className="border-t border-line px-8 py-6 text-ink-muted">No results for this period yet.</p>
                    )}

                    {rows.length > 0 && (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-surface-sunken text-label text-[14px] text-ink-muted">
                                        <th className="w-20 px-8 py-3 text-left font-semibold">#</th>
                                        <th className="px-3 py-3 text-left font-semibold">Player</th>
                                        <th className="px-3 py-3 text-right font-semibold">Puzzles</th>
                                        <th className="px-8 py-3 text-right font-semibold">Score</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => {
                                        const isMe = row.username === me;
                                        return (
                                            <tr
                                                key={row.username}
                                                className={`border-t border-line transition-colors ${
                                                    isMe ? "bg-brand-soft" : "hover:bg-surface-sunken"
                                                }`}
                                            >
                                                <td className="px-8 py-3.5">
                                                    <RankMedal rank={row.rank} />
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <span className="flex items-center gap-3">
                                                        <Monogram name={row.username} />
                                                        <span className="text-[17px]">
                                                            {row.username}
                                                            {isMe && <span className="text-ink-muted"> (you)</span>}
                                                        </span>
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3.5 text-right text-share text-ink-muted">{row.played}</td>
                                                <td className="px-8 py-3.5 text-right text-score text-[18px]">{row.score.toFixed(2)}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

