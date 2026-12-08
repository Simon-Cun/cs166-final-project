export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";


export async function apiGet<T>(path: string, token: string): Promise<T> {
    const res = await fetch(`${API_URL}/api${path}`, {
        headers: { Authorization: `Token ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
    return data as T;
}


export function apiPost<T>(path: string, token: string, body?: unknown): Promise<T> {
    return apiSend<T>("POST", path, token, body);
}

export function apiPatch<T>(path: string, token: string, body?: unknown): Promise<T> {
    return apiSend<T>("PATCH", path, token, body);
}

export function apiDelete<T>(path: string, token: string): Promise<T> {
    return apiSend<T>("DELETE", path, token);
}

async function apiSend<T>(method: string, path: string, token: string, body?: unknown): Promise<T> {
    const res = await fetch(`${API_URL}/api${path}`, {
        method,
        headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
    return data as T;
}

const GAME_TIME_ZONES: Record<string, string> = {
    Krillion: "America/New_York",
};

/** The current puzzle day for `game` as YYYY-MM-DD, minus `days` days. */
export function daysAgoISO(days: number, game?: string): string {
    const timeZone = game ? GAME_TIME_ZONES[game] : undefined;
    // en-CA formats as YYYY-MM-DD; timeZone undefined means the browser's own.
    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    }).format(new Date());
    if (days === 0) return today;
    const [y, m, d] = today.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

export function todayISO(game?: string): string {
    return daysAgoISO(0, game);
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

export type RankingRow = {
    rank: number | null;
    username: string;
    score: number | null;
    solved: number;
    played: number;
};

export type PerfectWeek = {
    from: string;
    to: string;
    players: { game: string; username: string; solved: number }[];
};
