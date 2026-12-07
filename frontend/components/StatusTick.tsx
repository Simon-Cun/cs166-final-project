'use client';
import Image from "next/image";
import { useState } from "react";

export type TodayStatus = "completed" | "failed" | "not-attempted";

// Drop the PNGs into frontend/public/icons/ with these names and they'll be picked up automatically.
const TICK_SRC = {
    completed: "/icons/tick-blue.png",
    failed: "/icons/tick-red.png",
} as const;

/** Blue tick = solved today, red tick = failed today, blank = not attempted. */
export default function StatusTick({ status, size = 40 }: { status: TodayStatus; size?: number }) {
    const [missing, setMissing] = useState(false);

    if (status === "not-attempted") {
        return <div style={{ width: size, height: size }} aria-label="Not attempted today" />;
    }

    const label = status === "completed" ? "Completed today" : "Failed today";

    // Fallback until the PNGs are uploaded.
    if (missing) {
        return (
            <div
                style={{ width: size, height: size }}
                aria-label={label}
                className={`flex items-center justify-center rounded-full text-xl font-bold text-white ${
                    status === "completed" ? "bg-blue-500" : "bg-red-500"
                }`}
            >
                {status === "completed" ? "✓" : "✗"}
            </div>
        );
    }

    return (
        <Image
            src={TICK_SRC[status]}
            alt={label}
            width={size}
            height={size}
            onError={() => setMissing(true)}
        />
    );
}
