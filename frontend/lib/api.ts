export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";


export async function apiGet<T>(path: string, token: string): Promise<T> {
    const res = await fetch(`${API_URL}/api${path}`, {
        headers: { Authorization: `Token ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
    return data as T;
}


export async function apiPost<T>(path: string, token: string, body?: unknown): Promise<T> {
    const res = await fetch(`${API_URL}/api${path}`, {
        method: "POST",
        headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
    return data as T;
}


export function todayISO(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}


export type GameStats = {
    game: string;
    days_played: number;
    completion_rate: number | null;
    current_streak: number;
    longest_streak: number;
    average_score: number | null;
    best_score: number | null;
};

export type GameResult = {
    result_id: number;
    game: string;
    puzzle_number: number;
    puzzle_date: string;
    completed: boolean;
    score: number | null;
    time_logged: string;
};

export type GroupSummary = {
    group_id: number;
    name: string;
    role: "admin" | "member";
    member_count: number;
};

export type GroupMember = {
    player_id: number;
    username: string;
    role: "admin" | "member";
    joined_on: string;
};

export type GroupDetail = {
    group_id: number;
    name: string;
    date_created: string;
    my_role: "admin" | "member";
    members: GroupMember[];
};

export type LeaderboardResult = {
    username: string;
    game: string;
    puzzle_date: string;
    completed: boolean;
    score: number | null;
};

export type PlayerSummary = {
    player_id: number;
    username: string;
};

export type Friend = PlayerSummary & {
    since: string;
};

export type FriendRequests = {
    incoming: PlayerSummary[];
    outgoing: PlayerSummary[];
};
