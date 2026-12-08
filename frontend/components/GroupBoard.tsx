'use client';
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiGet, daysAgoISO, todayISO, type RankingRow } from "@/lib/api";
import {
    GAME_RULES,
    Monogram,
    RankMedal,
    Segmented,
    shortDate,
} from "@/components/ui";

type Period = "today" | "week" | "all";
const PERIODS: { value: Period; label: string }[] = [
    { value: "today", label: "Today" },
    { value: "week", label: "This week" },
    { value: "all", label: "All time" },
];

type Props = {
    groupName: string | null;
    token: string;
    query: string | null;
    me: string | undefined;
    games: string[];
    error?: string;
    scopes?: { value: string; label: string }[];
    scope?: string;
    onScopeChange?: (scope: string) => void;
};

export default function GroupBoard({ groupName, token, query, me, games, error: scopeError, scopes, scope, onScopeChange }: Props) {
    const [period, setPeriod] = useState<Period>("today");
    const [game, setGame] = useState(games[0]);
    const rule = GAME_RULES[game];

    const [loaded, setLoaded] = useState<{ key: string; rows?: RankingRow[]; error?: string } | null>(null);

    const to = todayISO(game);
    const from = period === "today" ? to : period === "week" ? daysAgoISO(6, game) : null;
    const key = query ? `/leaderboard/ranking/?game=${encodeURIComponent(game)}&to=${to}${from ? `&from=${from}` : ""}&${query}` : null;

    useEffect(() => {
        if (!key) return;
        let cancelled = false;
        apiGet<RankingRow[]>(key, token)
            .then((rows) => {
                if (!cancelled) setLoaded({ key, rows });
            })
            .catch((e: Error) => {
                if (!cancelled) setLoaded({ key, error: e.message });
            });
        return () => {
            cancelled = true;
        };
    }, [key, token]);

    const current = loaded && loaded.key === key ? loaded : null;
    const results = current?.rows ?? null;
    const rows = results ?? [];
    const error = scopeError || current?.error;

    const unitLabel = rule ? rule.unit.charAt(0).toUpperCase() + rule.unit.slice(1) : "Score";
    const fmt = (s: number) =>
        period === "today" && rule ? rule.format(s) : Number.isInteger(s) ? String(s) : s.toFixed(1);

    return (
        <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-heading text-[30px] leading-9">{groupName ?? "Your group"}</h2>
                <div className="flex flex-wrap gap-3">
                    {scopes && scope && onScopeChange && (
                        <Segmented label="Group" options={scopes} value={scope} onChange={onScopeChange} />
                    )}
                    {groupName && (
                        <Segmented label="Time period" options={PERIODS} value={period} onChange={setPeriod} />
                    )}
                </div>
            </div>

            <div className="card p-0">
                {!groupName ? (
                    <div className="flex flex-col gap-2 px-8 py-7">
                        <p className="text-ink-muted">
                            {error ? error : "You're not in a group yet. Make one and see how your friends did today."}
                        </p>
                        <Link href="/Social" className="link">
                            Create or join a group
                        </Link>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-start justify-between gap-3 px-8 pb-5 pt-6">
                            <div className="flex flex-col gap-1">
                                <h3 className="text-title text-[22px] leading-7">
                                    {game}
                                    {period === "today" && (
                                        <span className="ml-2 text-share text-[17px] text-ink-muted">{shortDate(todayISO(game))}</span>
                                    )}
                                </h3>
                                <p className="flex items-center gap-1.5 text-caption text-[14px] text-ink-muted">
                                                                        {period === "today" ? rule?.rule : `${rule?.higherIsBetter ? "Highest" : "Lowest"} average wins, solved puzzles only`}
                                </p>
                            </div>
                            <Segmented
                                label="Game"
                                options={games.map((g) => ({ value: g, label: g }))}
                                value={game}
                                onChange={setGame}
                            />
                        </div>

                        {error && <p className="notice notice-danger mx-8 mb-6">{error}</p>}
                        {!error && !results && <p className="px-8 pb-6 text-ink-muted">Loading…</p>}
                        {results && rows.length === 0 && (
                            <p className="border-t border-line px-8 py-6 text-ink-muted">
                                {period === "today" ? `Nobody has logged ${game} yet today.` : `No ${game} results for this period yet.`}
                            </p>
                        )}

                        {rows.length > 0 && (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="bg-surface-sunken text-label text-[14px] text-ink-muted">
                                            <th className="w-20 px-8 py-3 text-left font-semibold">#</th>
                                            <th className="px-3 py-3 text-left font-semibold">Player</th>
                                            <th className="px-3 py-3 text-right font-semibold">
                                                {period === "today" ? unitLabel : `Avg ${rule?.unit ?? "score"}`}
                                            </th>
                                            <th className="px-8 py-3 text-right font-semibold">Solved</th>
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
                                                    <td className="px-3 py-3.5 text-right">
                                                        {row.score === null ? (
                                                            <span className="badge">Not solved</span>
                                                        ) : (
                                                            <span className="text-score text-[18px]">{fmt(row.score)}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-8 py-3.5 text-right text-share text-ink-muted">
                                                        {row.solved}/{row.played}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </>
                )}
            </div>
        </section>
    );
}
