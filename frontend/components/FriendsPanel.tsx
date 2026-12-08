'use client';
import { useState, type FormEvent } from "react";
import { apiGet, apiPost, type Friend, type FriendRequests, type PlayerSummary } from "@/lib/api";

type FriendsPanelProps = {
    token: string;
    friends: Friend[];
    requests: FriendRequests;
    onChange: () => void;
};

const PANEL = "flex w-full flex-col gap-5 rounded-xl border-2 border-tileBackground bg-tileBackground/20 p-5 text-white";
const INPUT = "flex-1 rounded-md border border-tileBackground bg-background px-3 py-2 text-white placeholder:text-white/40";
const PRIMARY_BTN =
    "rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50";
const SECONDARY_BTN =
    "rounded-md border border-white/30 px-3 py-1.5 text-sm font-semibold text-white/80 transition-colors hover:bg-white/10 disabled:opacity-50";
const TAG = "rounded-full bg-white/10 px-3 py-0.5 text-xs font-semibold uppercase text-white/70";


export default function FriendsPanel({ token, friends, requests, onChange }: FriendsPanelProps) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<PlayerSummary[] | null>(null);
    const [searching, setSearching] = useState(false);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [error, setError] = useState("");

    const friendIds = new Set(friends.map((f) => f.player_id));
    const incomingIds = new Set(requests.incoming.map((p) => p.player_id));
    const outgoingIds = new Set(requests.outgoing.map((p) => p.player_id));

    async function handleSearch(e: FormEvent) {
        e.preventDefault();
        const q = query.trim();
        if (!q) return;
        setSearching(true);
        setError("");
        try {
            setResults(await apiGet<PlayerSummary[]>(`/players/?search=${encodeURIComponent(q)}`, token));
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setSearching(false);
        }
    }

    async function run(playerId: number, path: string, body?: unknown) {
        setBusyId(playerId);
        setError("");
        try {
            await apiPost(path, token, body);
            onChange();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusyId(null);
        }
    }

    const sendRequest = (id: number) => run(id, "/friends/requests/", { player_id: id });
    const accept = (id: number) => run(id, `/friends/requests/${id}/accept/`);
    const decline = (id: number) => run(id, `/friends/requests/${id}/decline/`);

    function searchAction(p: PlayerSummary) {
        const busy = busyId === p.player_id;
        if (friendIds.has(p.player_id)) return <span className={TAG}>Friends ✓</span>;
        if (outgoingIds.has(p.player_id)) return <span className={TAG}>Pending</span>;
        if (incomingIds.has(p.player_id))
            return (
                <button type="button" disabled={busy} onClick={() => accept(p.player_id)} className={PRIMARY_BTN}>
                    Accept
                </button>
            );
        return (
            <button type="button" disabled={busy} onClick={() => sendRequest(p.player_id)} className={PRIMARY_BTN}>
                Add friend
            </button>
        );
    }

    return (
        <section className={PANEL}>
            <h2 className="text-2xl font-bold">Friends</h2>

            <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-white/70">Find players</h3>
                <form onSubmit={handleSearch} className="flex gap-2">
                    <input
                        aria-label="Search usernames"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search by username"
                        className={INPUT}
                    />
                    <button type="submit" disabled={searching || !query.trim()} className={PRIMARY_BTN}>
                        {searching ? "Searching…" : "Search"}
                    </button>
                </form>
                {results && results.length === 0 && <p className="text-sm text-white/60">No players found.</p>}
                {results && results.length > 0 && (
                    <ul className="divide-y divide-white/10">
                        {results.map((p) => (
                            <li key={p.player_id} className="flex items-center justify-between py-2">
                                <span>{p.username}</span>
                                {searchAction(p)}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {error && <p className="text-sm text-red-400">{error}</p>}

            {requests.incoming.length > 0 && (
                <div className="flex flex-col gap-2">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-white/70">
                        Incoming requests ({requests.incoming.length})
                    </h3>
                    <ul className="divide-y divide-white/10">
                        {requests.incoming.map((p) => (
                            <li key={p.player_id} className="flex items-center justify-between py-2">
                                <span>{p.username}</span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        disabled={busyId === p.player_id}
                                        onClick={() => accept(p.player_id)}
                                        className={PRIMARY_BTN}
                                    >
                                        Accept
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busyId === p.player_id}
                                        onClick={() => decline(p.player_id)}
                                        className={SECONDARY_BTN}
                                    >
                                        Decline
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {requests.outgoing.length > 0 && (
                <div className="flex flex-col gap-2">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-white/70">Sent requests</h3>
                    <ul className="divide-y divide-white/10">
                        {requests.outgoing.map((p) => (
                            <li key={p.player_id} className="flex items-center justify-between py-2">
                                <span>{p.username}</span>
                                <span className={TAG}>Pending</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-white/70">
                    Your friends ({friends.length})
                </h3>
                {friends.length === 0 ? (
                    <p className="text-white/60">No friends yet. Search for players above.</p>
                ) : (
                    <ul className="divide-y divide-white/10">
                        {friends.map((f) => (
                            <li key={f.player_id} className="flex items-center justify-between py-2">
                                <span>{f.username}</span>
                                <span className="text-sm text-white/50">since {f.since}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}
