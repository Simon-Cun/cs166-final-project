'use client';
import { useEffect, useState } from "react";
import { apiGet, type GameResult } from "@/lib/api";
import StatCard from "@/components/StatCard";

export default function OverallStats({ token }: { token: string }) {
    const [results, setResults] = useState<GameResult[] | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        apiGet<GameResult[]>("/me/results/", token)
            .then((r) => {
                if (!cancelled) setResults(r);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => {
            cancelled = true;
        };
    }, [token]);

    if (error) return <p className="text-sm text-red-400">{error}</p>;

    const solved = results?.filter((r) => r.completed).length;
    const rate =
        results && results.length > 0 ? `${Math.round((solved! / results.length) * 100)}%` : "—";

    return (
        <div className="flex w-full flex-col gap-4 md:flex-row">
            <StatCard label="Total puzzles solved" value={results ? String(solved) : "…"} />
            <StatCard label="Completion rate" value={results ? rate : "…"} />
        </div>
    );
}
