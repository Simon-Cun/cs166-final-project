'use client';
import type { ReactNode } from "react";

export type GameRule = {
    unit: string;
    higherIsBetter: boolean;
    rule: string;
    format: (score: number) => string;
};

export const GAME_RULES: Record<string, GameRule> = {
    Wordle: {
        unit: "guesses",
        higherIsBetter: false,
        rule: "Fewest guesses wins, unsolved ranked last",
        format: (s) => `${s}/6`,
    },
    Connections: {
        unit: "mistakes",
        higherIsBetter: false,
        rule: "Fewest mistakes wins, unsolved ranked last",
        format: (s) => `${s}`,
    },
    Krillion: {
        unit: "points",
        higherIsBetter: true,
        rule: "Most points wins",
        format: (s) => `${s}`,
    },
};

export function shortDate(iso: string): string {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export type TileState = "solved" | "missed" | "empty";

export function DayTile({ state, size = 16, today = false, label }: { state: TileState; size?: number; today?: boolean; label?: string }) {
    const look =
        state === "solved"
            ? "bg-tile-solved text-on-tile"
            : state === "missed"
              ? "bg-tile-missed text-ink-muted border border-line-strong"
              : `bg-tile-empty ${today ? "border border-dashed border-line-strong" : ""}`;
    const ring = today && state !== "empty" ? "outline outline-2 outline-offset-2 outline-ink" : "";
    return (
        <span
            role="img"
            aria-label={label ?? (state === "solved" ? "Solved" : state === "missed" ? "Not solved" : "Nothing logged")}
            style={{ width: size, height: size }}
            className={`inline-flex shrink-0 ${look} ${ring}`}
        />
    );
}

export function StreakBadge({ count }: { count: number }) {
    return (
        <span className="inline-flex items-center bg-streak-soft px-2.5 py-1 text-score text-streak-ink" aria-label={`${count} day streak`}>
            {count} day streak
        </span>
    );
}

export function Monogram({ name, size = 28 }: { name: string; size?: number }) {
    return (
        <span
            aria-hidden
            style={{ width: size, height: size }}
            className="inline-flex shrink-0 items-center justify-center border border-line bg-surface-sunken font-display text-[12px] font-bold text-brand-ink"
        >
            {name.charAt(0).toUpperCase()}
        </span>
    );
}

export function RankMedal({ rank }: { rank: number | null }) {
    if (rank === null) return <span className="inline-flex h-7 w-7 items-center justify-center text-score text-ink-muted">–</span>;
    const medal = rank === 1 ? "bg-rank-1" : rank === 2 ? "bg-rank-2" : rank === 3 ? "bg-rank-3" : "";
    return (
        <span className={`inline-flex h-7 w-7 items-center justify-center text-score ${medal ? `${medal} text-on-rank` : "text-ink-muted"}`}>
            {rank}
        </span>
    );
}

export function Segmented<T extends string>({
    options,
    value,
    onChange,
    label,
}: {
    options: { value: T; label: ReactNode }[];
    value: T;
    onChange: (v: T) => void;
    label: string;
}) {
    return (
        <div role="radiogroup" aria-label={label} className="inline-flex border border-line bg-surface-sunken p-0.5">
            {options.map((o) => {
                const active = o.value === value;
                return (
                    <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onChange(o.value)}
                        className={`px-3 py-1.5 text-label transition-colors ${
                            active ? "bg-surface text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]" : "text-ink-muted hover:text-ink"
                        }`}
                    >
                        {o.label}
                    </button>
                );
            })}
        </div>
    );
}
