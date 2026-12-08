'use client';
import { useState, type FormEvent } from "react";
import { apiDelete, apiPatch, apiPost, type Friend, type GroupDetail } from "@/lib/api";

type GroupPanelProps = {
    token: string;
    groups: GroupDetail[];
    friends: Friend[];
    onChange: () => void;
};

const PANEL = "card flex w-full flex-col gap-6";
const FIELD = "field";
const PRIMARY_BTN = "btn btn-primary";


export default function GroupPanel({ token, groups, friends, onChange }: GroupPanelProps) {
    return (
        <section className={PANEL}>
            <h2 className="text-heading">{groups.length > 1 ? "Your groups" : "Your group"}</h2>
            {groups.map((g) => (
                <div key={g.group_id} className="border-b border-line pb-6">
                    <GroupSection token={token} group={g} friends={friends} onChange={onChange} />
                </div>
            ))}
            <CreateGroupForm token={token} onCreated={onChange} hasGroups={groups.length > 0} />
        </section>
    );
}


function CreateGroupForm({ token, onCreated, hasGroups }: { token: string; onCreated: () => void; hasGroups: boolean }) {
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
            {hasGroups ? (
                <h3 className="text-label text-ink-muted">Create another group</h3>
            ) : (
                <p className="text-ink-muted">You&apos;re not in a group yet. Create one and add your friends.</p>
            )}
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
            {error && <p className="notice notice-danger">{error}</p>}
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
    const [editing, setEditing] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [confirmingRemove, setConfirmingRemove] = useState<number | null>(null);

    async function handleRemove(playerId: number) {
        setBusy(true);
        setError("");
        try {
            await apiDelete(`/groups/${group.group_id}/members/${playerId}/`, token);
            setConfirmingRemove(null);
            onChange();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    async function handleDelete() {
        setBusy(true);
        setError("");
        try {
            await apiDelete(`/groups/${group.group_id}/`, token);
            onChange();
        } catch (err) {
            setError((err as Error).message);
            setBusy(false);
        }
    }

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
            {isAdmin && editing ? (
                <RenameForm token={token} group={group} onDone={() => setEditing(false)} onChange={onChange} />
            ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-baseline gap-3">
                        <h3 className="text-title text-brand-ink">{group.name}</h3>
                        <span className="text-caption text-ink-muted">
                            {group.members.length} {group.members.length === 1 ? "member" : "members"}
                        </span>
                    </div>
                    {isAdmin && !confirmingDelete && (
                        <div className="flex gap-2">
                            <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>
                                Rename
                            </button>
                            <button type="button" className="btn btn-ghost text-danger-ink" onClick={() => setConfirmingDelete(true)}>
                                Delete
                            </button>
                        </div>
                    )}
                </div>
            )}

            {confirmingDelete && (
                <div className="flex flex-col gap-3 bg-danger-soft px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-[14px] text-danger-ink">
                            Delete <strong>{group.name}</strong>? This can&apos;t be undone.
                        </p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                className="btn btn-secondary"
                                disabled={busy}
                                onClick={() => {
                                    setConfirmingDelete(false);
                                    setError("");
                                }}
                            >
                                Cancel
                            </button>
                            <button type="button" className="btn btn-danger" disabled={busy} onClick={handleDelete}>
                                {busy ? "Deleting…" : "Delete group"}
                            </button>
                        </div>
                    </div>
                    {error && <p className="text-[14px] font-semibold text-danger-ink">{error}</p>}
                </div>
            )}

            <ul className="rows">
                {group.members.map((m) => (
                    <li key={m.player_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <span className="font-semibold">{m.username}</span>
                        {confirmingRemove === m.player_id ? (
                            <span className="flex items-center gap-2">
                                <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setConfirmingRemove(null)}>
                                    Cancel
                                </button>
                                <button type="button" className="btn btn-danger" disabled={busy} onClick={() => handleRemove(m.player_id)}>
                                    {busy ? "Removing…" : "Remove"}
                                </button>
                            </span>
                        ) : (
                            <span className="flex items-center gap-2">
                                {isAdmin && m.role !== "admin" && (
                                    <button
                                        type="button"
                                        className="btn btn-ghost px-2 py-1 text-danger-ink"
                                        onClick={() => setConfirmingRemove(m.player_id)}
                                    >
                                        Remove
                                    </button>
                                )}
                                <span className={`badge ${m.role === "admin" ? "badge-brand" : ""}`}>{m.role}</span>
                            </span>
                        )}
                    </li>
                ))}
            </ul>

            {isAdmin && (
                <div className="flex flex-col gap-2">
                    <h4 className="text-label text-ink-muted">Add a member</h4>
                    {addable.length === 0 ? (
                        <p className="text-caption text-ink-muted">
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
                                className={`min-w-0 flex-1 ${FIELD} ${selected ? "" : "text-ink-muted"}`}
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
                    {error && !confirmingDelete && <p className="notice notice-danger">{error}</p>}
                </div>
            )}
        </div>
    );
}


function RenameForm({
    token,
    group,
    onDone,
    onChange,
}: {
    token: string;
    group: GroupDetail;
    onDone: () => void;
    onChange: () => void;
}) {
    const [name, setName] = useState(group.name);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        if (trimmed === group.name) return onDone();
        setBusy(true);
        setError("");
        try {
            await apiPatch(`/groups/${group.group_id}/`, token, { name: trimmed });
            onDone();
            onChange();
        } catch (err) {
            setError((err as Error).message);
            setBusy(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
                <input
                    aria-label="New group name"
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`min-w-0 flex-1 ${FIELD}`}
                />
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={onDone}>
                    Cancel
                </button>
                <button type="submit" className={PRIMARY_BTN} disabled={busy || !name.trim()}>
                    {busy ? "Saving…" : "Save"}
                </button>
            </div>
            {error && <p className="notice notice-danger">{error}</p>}
        </form>
    );
}
