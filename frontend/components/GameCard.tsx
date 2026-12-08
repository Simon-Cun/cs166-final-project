'use client';
import { todayISO, type GameResult, type GameStats } from "@/lib/api";
import { GAME_RULES, StreakBadge, shortDate } from "@/components/ui";

export type GameData = { stats: GameStats; results: GameResult[] };

type Props = {
    game: string;
    data: GameData | undefined;
    error?: string;
};

export default function GameCard({ game, data, error }: Props) {
    const rule = GAME_RULES[game];
    const today = todayISO(game);
    const todays = data?.results.find((r) => r.puzzle_date === today) ?? null;
    const streak = data?.stats.current_streak ?? 0;
    const betterWord = rule?.higherIsBetter ? "higher is better" : "lower is better";

    return (
        <div className="card flex min-h-[220px] flex-col gap-5 px-8 py-7">
            <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <h2 className="text-title text-[22px] leading-7">{game}</h2>
                    <p className="text-share tracking-wide text-ink-muted">
                        {todays && <span className="mr-3">#{todays.puzzle_number}</span>}
                        {shortDate(today)}
                    </p>
                </div>
                {streak > 0 && <StreakBadge count={streak} />}
            </div>

            {!data && !error && <p className="text-ink-muted">Loading…</p>}
            {error && <p className="notice notice-danger">{error}</p>}

            {data && (
                <div>
                    {todays && todays.completed && todays.score !== null ? (
                        <div className="flex flex-col">
                            <span className="text-stat">{rule ? rule.format(todays.score) : todays.score}</span>
                            <span className="text-caption text-[13px] text-ink-muted">
                                {rule?.unit ?? "score"}, {betterWord}
                            </span>
                        </div>
                    ) : todays ? (
                        <div className="flex flex-col gap-0.5">
                            <span className="text-title font-medium">Not solved</span>
                            <span className="text-caption text-[13px] text-ink-muted">Streak resets</span>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-0.5">
                            <span className="text-title font-medium">Not played yet</span>
                            <span className="text-caption text-[13px] text-ink-muted">
                                {rule ? rule.rule.split(", ")[0] : ""}
                            </span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
