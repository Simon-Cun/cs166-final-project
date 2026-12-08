'use client';
import { daysAgoISO, todayISO } from "@/lib/api";
import type { GameData } from "@/components/GameCard";
import { DayTile, type TileState } from "@/components/ui";

const DAYS = 14;

export default function StreakCard({ games }: { games: Record<string, GameData> }) {
    const entries = Object.entries(games);
    if (entries.length === 0) return null;

    const [game, data] = entries.reduce((best, cur) => {
        const a = best[1].stats, b = cur[1].stats;
        if (b.current_streak !== a.current_streak) return b.current_streak > a.current_streak ? cur : best;
        return b.days_played > a.days_played ? cur : best;
    });
    const { current_streak: current, longest_streak: longest } = data.stats;
    const byDate = new Map(data.results.map((r) => [r.puzzle_date, r]));
    const today = todayISO(game);

    const tiles: { date: string; state: TileState }[] = [];
    for (let i = DAYS - 1; i >= 0; i--) {
        const date = daysAgoISO(i, game);
        const r = byDate.get(date);
        tiles.push({ date, state: !r ? "empty" : r.completed ? "solved" : "missed" });
    }

    return (
        <div className="card flex flex-col gap-5 px-8 py-7">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-4">
                    <div className="flex flex-col">
                        <p className="flex items-baseline gap-2">
                            <span className="text-stat text-[40px] leading-[44px]">{current}</span>
                            <span className="text-title">day streak</span>
                        </p>
                        <p className="text-caption text-[14px] text-ink-muted">
                            {game}, longest {longest} {longest === 1 ? "day" : "days"}
                        </p>
                    </div>
                </div>
                {current > 0 && current === longest && (
                    <span className="inline-flex items-center bg-streak-soft px-2.5 py-1 text-share font-semibold text-streak-ink">
                        New best
                    </span>
                )}
            </div>

            <div className="flex flex-wrap gap-1">
                {tiles.map((t) => (
                    <DayTile key={t.date} state={t.state} size={20} today={t.date === today} label={`${t.date}: ${t.state}`} />
                ))}
            </div>
            <p className="text-caption text-ink-muted">Last {DAYS} days of {game}</p>
        </div>
    );
}
