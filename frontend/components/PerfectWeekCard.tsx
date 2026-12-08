'use client';
import { useEffect, useState } from "react";
import { apiGet, daysAgoISO, type PerfectWeek } from "@/lib/api";
import { Monogram, Segmented, shortDate } from "@/components/ui";

const GAMES = ["Wordle", "Connections", "Krillion"];

type Props = {
    token: string;
    query: string;
    scopeName: string;
    scopes?: { value: string; label: string }[];
    scope?: string;
    onScopeChange?: (scope: string) => void;
    me: string;
};

export default function PerfectWeekCard({ token, query, scopeName, scopes, scope, onScopeChange, me }: Props) {
    const [loaded, setLoaded] = useState<{ key: string; data?: PerfectWeek; error?: string } | null>(null);
    const from = daysAgoISO(7);
    const to = daysAgoISO(1);
    const key = `/leaderboard/perfect/?from=${from}&to=${to}&${query}`;

    useEffect(() => {
        let cancelled = false;
        apiGet<PerfectWeek>(key, token)
            .then((data) => {
                if (!cancelled) setLoaded({ key, data });
            })
            .catch((e: Error) => {
                if (!cancelled) setLoaded({ key, error: e.message });
            });
        return () => {
            cancelled = true;
        };
    }, [key, token]);

    const current = loaded?.key === key ? loaded : null;

    return (
        <div className="card flex flex-col gap-4 px-8 py-7">
            <div className="flex flex-col gap-1">
                <h3 className="text-title text-[22px] leading-7">Perfect week</h3>
                <p className="text-caption text-[14px] text-ink-muted">
                    Solved every puzzle from {shortDate(from)} to {shortDate(to)} in {scopeName}
                </p>
            </div>
            {scopes && scope && onScopeChange && (
                <div className="flex flex-wrap">
                    <Segmented label="Group" options={scopes} value={scope} onChange={onScopeChange} />
                </div>
            )}

            {!current && <p className="text-ink-muted">Loading…</p>}
            {current?.error && <p className="notice notice-danger">{current.error}</p>}

            {current?.data && (
                <ul className="rows">
                    {GAMES.map((game) => {
                        const players = current.data!.players.filter((p) => p.game === game);
                        return (
                            <li key={game} className="flex flex-col gap-2 py-3">
                                <span className="text-label text-ink-muted">{game}</span>
                                {players.length === 0 ? (
                                    <span className="text-[14px] text-ink-muted">Nobody yet</span>
                                ) : (
                                    <span className="flex flex-wrap gap-2">
                                        {players.map((p) => (
                                            <span
                                                key={p.username}
                                                className={`inline-flex items-center gap-2 px-2 py-1 text-[14px] ${
                                                    p.username === me ? "bg-brand-soft text-brand-ink" : "bg-surface-sunken"
                                                }`}
                                            >
                                                <Monogram name={p.username} size={20} />
                                                {p.username}
                                            </span>
                                        ))}
                                    </span>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
