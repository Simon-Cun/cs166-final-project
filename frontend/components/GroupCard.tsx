'use client';
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiGet, type GroupDetail, type GroupSummary } from "@/lib/api";

type State =
    | { kind: "loading" }
    | { kind: "error"; message: string }
    | { kind: "ready"; groups: GroupDetail[] };

    
export default function GroupCard({ token }: { token: string }) {
    const [state, setState] = useState<State>({ kind: "loading" });

    useEffect(() => {
        let cancelled = false;

        apiGet<GroupSummary[]>("/groups/", token)
            .then((groups) =>
                Promise.all(groups.map((g) => apiGet<GroupDetail>(`/groups/${g.group_id}/`, token))),
            )
            .then((groups) => {
                if (!cancelled) setState({ kind: "ready", groups });
            })
            .catch((e: Error) => {
                if (!cancelled) setState({ kind: "error", message: e.message });
            });

        return () => {
            cancelled = true;
        };
    }, [token]);

    return (
        <div className="w-full rounded-xl border-2 border-tileBackground bg-tileBackground/20 p-5 text-white">
            <h2 className="mb-4 text-2xl font-bold">Your Group</h2>

            {state.kind === "loading" && <p className="text-white/60">Loading…</p>}
            {state.kind === "error" && <p className="text-sm text-red-400">{state.message}</p>}

            {state.kind === "ready" && state.groups.length === 0 && (
                <Link href="/Social" className="text-lg font-semibold text-brand hover:underline">
                    Join a group now →
                </Link>
            )}

            {state.kind === "ready" &&
                state.groups.map((group) => (
                    <div key={group.group_id} className="mb-4 last:mb-0">
                        <h3 className="mb-2 text-lg font-semibold text-brand">{group.name}</h3>
                        <ul className="divide-y divide-white/10">
                            {group.members.map((m) => (
                                <li key={m.player_id} className="flex items-center justify-between py-2">
                                    <span>{m.username}</span>
                                    <span
                                        className={`rounded-full px-3 py-0.5 text-xs font-semibold uppercase ${
                                            m.role === "admin"
                                                ? "bg-brand/20 text-brand"
                                                : "bg-white/10 text-white/70"
                                        }`}
                                    >
                                        {m.role}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
        </div>
    );
}
