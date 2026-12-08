'use client';
import { useEffect, useState } from "react";
import { apiGet, todayISO, type AllGamesToday } from "@/lib/api";
import { Monogram, Segmented, shortDate } from "@/components/ui";

type Props = {
    token: string;
    query: string;
    scopeName: string;
    scopes?: { value: string; label: string }[];
    scope?: string;
    onScopeChange?: (scope: string) => void;
    me: string;
};

export default function AllGamesCard({ token, query, scopeName, scopes, scope, onScopeChange, me }: Props) {
    const [loaded, setLoaded] = useState<{ key: string; data?: AllGamesToday; error?: string } | null>(null);
    const today = todayISO();
    const key = `/leaderboard/all-games/?date=${today}&${query}`;

    useEffect(() => {
        let cancelled = false;
        apiGet<AllGamesToday>(key, token)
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
    const players = current?.data?.players ?? [];

    return (
        <div className="card flex flex-col gap-4 px-8 py-7">
            <div className="flex flex-col gap-1">
                <h3 className="text-title text-[22px] leading-7">Played every game</h3>
                <p className="text-caption text-[14px] text-ink-muted">
                    Logged Wordle, Connections and Krillion on {shortDate(today)} in {scopeName}
                </p>
            </div>
            {scopes && scope && onScopeChange && (
                <div className="flex flex-wrap">
                    <Segmented label="Group" options={scopes} value={scope} onChange={onScopeChange} />
                </div>
            )}

            {!current && <p className="text-ink-muted">Loading…</p>}
            {current?.error && <p className="notice notice-danger">{current.error}</p>}

            {current?.data &&
                (players.length === 0 ? (
                    <p className="text-[14px] text-ink-muted">Nobody yet today</p>
                ) : (
                    <span className="flex flex-wrap gap-2">
                        {players.map((username) => (
                            <span
                                key={username}
                                className={`inline-flex items-center gap-2 px-2 py-1 text-[14px] ${
                                    username === me ? "bg-brand-soft text-brand-ink" : "bg-surface-sunken"
                                }`}
                            >
                                <Monogram name={username} size={20} />
                                {username}
                            </span>
                        ))}
                    </span>
                ))}
        </div>
    );
}
