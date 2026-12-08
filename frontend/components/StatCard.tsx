import type { ReactNode } from "react";

/** A simple tile showing one big number with a label. */
export default function StatCard({
    label,
    value,
    unit,
    sub,
}: {
    label: string;
    value: string;
    unit?: string;
    sub?: ReactNode;
}) {
    return (
        <div className="card flex flex-1 flex-col gap-1.5 px-8 py-7">
            <p className="text-label text-[15px] text-ink-muted">{label}</p>
            <p className="flex items-baseline gap-2">
                <span className="text-stat text-[40px] leading-[44px]">{value}</span>
                {unit && <span className="text-[17px] text-ink-muted">{unit}</span>}
            </p>
            {sub && <div className="text-caption text-[13px] text-ink-muted">{sub}</div>}
        </div>
    );
}
