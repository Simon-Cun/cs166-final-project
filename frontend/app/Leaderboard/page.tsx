'use client';
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { getSession, useSession } from "@/lib/auth";
import { apiGet, todayISO, type GroupSummary, type LeaderboardResult } from "@/lib/api";

type Board = "Overall" | "Wordle" | "Krillion" | "Connections";
type Period = "today" | "week" | "all";

const BOARDS: Board[] = ["Overall", "Wordle", "Krillion", "Connections"];
const PERIODS: { value: Period; label: string }[] = [
    { value: "today", label: "Today" },
    { value: "week", label: "Last 7 days" },
    { value: "all", label: "Overall" },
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

function daysAgoISO(days: number): string {
    const d = new Date();
    d.setDate(d.getDate() - days);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function buildRows(results: LeaderboardResult[], board: Board, period: Period): Row[] {
    const today = todayISO();
    const start = period === "today" ? today : period === "week" ? daysAgoISO(6) : null;
    const inPeriod = results.filter(
        (r) => (start === null || r.puzzle_date >= start) && r.puzzle_date <= today,
    );

    // username -> game -> normalized scores in the period
    const byPlayer = new Map<string, Map<string, number[]>>();
    for (const r of inPeriod) {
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
    const [groupId, setGroupId] = useState<number | null>(null);
    const [results, setResults] = useState<LeaderboardResult[] | null>(null);
    const [error, setError] = useState("");
    const [board, setBoard] = useState<Board>("Overall");
    const [period, setPeriod] = useState<Period>("today");

    // Load my groups, and show the first one by default
    useEffect(() => {
        const session = getSession();
        if (!session) return;
        let cancelled = false;
        apiGet<GroupSummary[]>("/groups/", session.token)
            .then((g) => {
                if (cancelled) return;
                setGroups(g);
                setGroupId(g.length > 0 ? g[0].group_id : null);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    // Load the selected group's results
    useEffect(() => {
        const session = getSession();
        if (!session || groupId === null) return;
        let cancelled = false;
        apiGet<LeaderboardResult[]>(`/leaderboard/results/?group_id=${groupId}`, session.token)
            .then((r) => {
                if (!cancelled) setResults(r);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => {
            cancelled = true;
        };
    }, [groupId]);

    const rows = useMemo(
        () => (results ? buildRows(results, board, period) : []),
        [results, board, period],
    );
    const session = useSession();
    const me = session?.player.username;
    const message = session === null ? "You need to log in to see the leaderboard." : error;

    return (
        <div className="flex min-h-screen flex-col bg-background">
            <Navbar showLinks />
            <div className="flex w-full flex-col items-center gap-6 p-6 text-white">
                <div className="flex w-full max-w-3xl flex-col gap-4 rounded-xl border-2 border-tileBackground bg-tileBackground/20 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <h1 className="text-3xl font-bold">Leaderboard</h1>
                        <div className="flex flex-wrap gap-3">
                            {groups && groups.length > 1 && (
                                <select
                                    aria-label="Group"
                                    value={groupId ?? ""}
                                    onChange={(e) => {
                                        setResults(null);
                                        setGroupId(Number(e.target.value));
                                    }}
                                    className="rounded-md border border-tileBackground bg-background px-3 py-2 font-semibold"
                                >
                                    {groups.map((g) => (
                                        <option key={g.group_id} value={g.group_id}>
                                            {g.name}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <select
                                aria-label="Leaderboard"
                                value={board}
                                onChange={(e) => setBoard(e.target.value as Board)}
                                className="rounded-md border border-tileBackground bg-background px-3 py-2 font-semibold"
                            >
                                {BOARDS.map((b) => (
                                    <option key={b} value={b}>
                                        {b === "Overall" ? "Overall" : `${b} only`}
                                    </option>
                                ))}
                            </select>
                            <select
                                aria-label="Time period"
                                value={period}
                                onChange={(e) => setPeriod(e.target.value as Period)}
                                className="rounded-md border border-tileBackground bg-background px-3 py-2 font-semibold"
                            >
                                {PERIODS.map((p) => (
                                    <option key={p.value} value={p.value}>
                                        {p.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {groups && groups.length === 1 && (
                        <p className="-mt-2 font-semibold text-brand">{groups[0].name}</p>
                    )}

                    {message && <p className="text-sm text-red-400">{message}</p>}
                    {!message && groups && groups.length === 0 && (
                        <p className="text-white/70">
                            You&apos;re not in a group yet.{" "}
                            <Link href="/Social" className="font-semibold text-brand hover:underline">
                                Create or join one →
                            </Link>
                        </p>
                    )}
                    {!message && !results && groups?.length !== 0 && <p className="text-white/60">Loading…</p>}
                    {results && rows.length === 0 && (
                        <p className="text-white/60">No results for this period yet.</p>
                    )}

                    {rows.length > 0 && (
                        <table className="w-full table-fixed text-center">
                            <thead>
                                <tr className="border-b border-tileBackground text-sm uppercase tracking-wide text-white/70">
                                    <th className="py-2">Rank</th>
                                    <th className="py-2">Player</th>
                                    <th className="py-2">Puzzles</th>
                                    <th className="py-2">Score</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row) => {
                                    const isMe = row.username === me;
                                    return (
                                        <tr
                                            key={row.username}
                                            className={`border-b border-tileBackground/40 ${isMe ? "bg-brand/15" : ""}`}
                                        >
                                            <td className="py-2 font-bold">{row.rank}</td>
                                            <td className={`py-2 ${isMe ? "font-bold text-brand" : ""}`}>
                                                {row.username}
                                            </td>
                                            <td className="py-2 text-white/70">{row.played}</td>
                                            <td
                                                className={`py-2 font-bold ${
                                                    row.rank === 1 ? "text-streak" : "text-white"
                                                }`}
                                            >
                                                {row.score.toFixed(2)}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}

