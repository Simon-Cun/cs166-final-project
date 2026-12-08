'use client';
import { useState, type FormEvent } from "react";
import { apiPost, type Friend, type GroupDetail } from "@/lib/api";

type GroupPanelProps = {
    token: string;
    groups: GroupDetail[];
    friends: Friend[];
    onChange: () => void;
};

const PANEL = "flex w-full flex-col gap-5 rounded-xl border-2 border-tileBackground bg-tileBackground/20 p-5 text-white";
const FIELD = "rounded-md border border-tileBackground bg-background px-3 py-2 text-white placeholder:text-white/40";
const PRIMARY_BTN =
    "rounded-md bg-brand px-3 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50";


export default function GroupPanel({ token, groups, friends, onChange }: GroupPanelProps) {
    return (
        <section className={PANEL}>
            <h2 className="text-2xl font-bold">{groups.length > 1 ? "Your Groups" : "Your Group"}</h2>
            {groups.length === 0 ? (
                <CreateGroupForm token={token} onCreated={onChange} />
            ) : (
                groups.map((g) => (
                    <GroupSection key={g.group_id} token={token} group={g} friends={friends} onChange={onChange} />
                ))
            )}
        </section>
    );
}


function CreateGroupForm({ token, onCreated }: { token: string; onCreated: () => void }) {
    const [name, setName] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        setBusy(true);
        setError("");
        try {
            await apiPost("/groups/", token, { name: trimmed });
            setName("");
            onCreated();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <p className="text-white/70">You&apos;re not in a group yet. Create one and add your friends.</p>
            <form onSubmit={handleSubmit} className="flex gap-2">
                <input
                    aria-label="Group name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Group name"
                    className={`flex-1 ${FIELD}`}
                />
                <button type="submit" disabled={busy || !name.trim()} className={PRIMARY_BTN}>
                    {busy ? "Creating…" : "Create group"}
                </button>
            </form>
            {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
    );
}


type GroupSectionProps = {
    token: string;
    group: GroupDetail;
    friends: Friend[];
    onChange: () => void;
};

function GroupSection({ token, group, friends, onChange }: GroupSectionProps) {
    const [selected, setSelected] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const memberIds = new Set(group.members.map((m) => m.player_id));
    const addable = friends.filter((f) => !memberIds.has(f.player_id));
    const isAdmin = group.my_role === "admin";

    async function handleAdd(e: FormEvent) {
        e.preventDefault();
        if (!selected) return;
        setBusy(true);
        setError("");
        try {
            await apiPost(`/groups/${group.group_id}/members/`, token, { player_id: Number(selected) });
            setSelected("");
            onChange();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-semibold text-brand">{group.name}</h3>
                <span className="text-sm text-white/50">{group.members.length} members</span>
            </div>

            <ul className="divide-y divide-white/10">
                {group.members.map((m) => (
                    <li key={m.player_id} className="flex items-center justify-between py-2">
                        <span>{m.username}</span>
                        <span
                            className={`rounded-full px-3 py-0.5 text-xs font-semibold uppercase ${
                                m.role === "admin" ? "bg-brand/20 text-brand" : "bg-white/10 text-white/70"
                            }`}
                        >
                            {m.role}
                        </span>
                    </li>
                ))}
            </ul>

            {isAdmin && (
                <div className="flex flex-col gap-2">
                    <h4 className="text-sm font-semibold uppercase tracking-wide text-white/70">Add a member</h4>
                    {addable.length === 0 ? (
                        <p className="text-sm text-white/60">
                            {friends.length === 0
                                ? "Add some friends first. Only friends can be added to your group."
                                : "All your friends are already in this group."}
                        </p>
                    ) : (
                        <form onSubmit={handleAdd} className="flex gap-2">
                            <select
                                aria-label={`Friend to add to ${group.name}`}
                                value={selected}
                                onChange={(e) => setSelected(e.target.value)}
                                className={`flex-1 ${FIELD}`}
                            >
                                <option value="">Choose a friend…</option>
                                {addable.map((f) => (
                                    <option key={f.player_id} value={f.player_id}>
                                        {f.username}
                                    </option>
                                ))}
                            </select>
                            <button type="submit" disabled={busy || !selected} className={PRIMARY_BTN}>
                                {busy ? "Adding…" : "Add"}
                            </button>
                        </form>
                    )}
                    {error && <p className="text-sm text-red-400">{error}</p>}
                </div>
            )}
        </div>
    );
}
