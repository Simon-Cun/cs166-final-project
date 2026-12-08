import type { ReactNode } from "react";
import Navbar from "@/components/Navbar";
import { DayTile, type TileState } from "@/components/ui";

const STRIP: TileState[] = ["solved", "solved", "missed", "solved", "solved", "solved", "solved", "empty"];

export default function AuthShell({
    title,
    subtitle,
    children,
}: {
    title: string;
    subtitle: string;
    children: ReactNode;
}) {
    return (
        <div className="flex min-h-screen flex-col bg-paper">
            <Navbar />
            <main className="mx-auto grid w-full max-w-[1280px] flex-1 grid-cols-1 items-center gap-12 px-4 py-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-20">
                <div className="flex flex-col gap-6">
                    <div className="flex gap-1" aria-hidden>
                        {STRIP.map((s, i) => (
                            <DayTile key={i} state={s} size={28} today={i === STRIP.length - 1} />
                        ))}
                    </div>
                    <div className="flex max-w-xl flex-col gap-3">
                        <h1 className="font-display text-[44px] font-bold leading-[50px] tracking-tight">{title}</h1>
                        <p className="text-[17px] text-ink-muted">{subtitle}</p>
                    </div>
                </div>

                <div className="card w-full px-8 py-8">{children}</div>
            </main>
        </div>
    );
}

export function Field({
    id,
    label,
    hint,
    ...input
}: { id: string; label: string; hint?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-label text-ink-muted">
                {label}
            </label>
            <input id={id} className="field w-full" {...input} />
            {hint}
        </div>
    );
}
