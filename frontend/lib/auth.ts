import { useMemo, useSyncExternalStore } from "react";

const STORAGE_KEY = "session";
const CHANGE_EVENT = "session-change";

export type Player = {
    player_id: number;
    username: string;
    email: string;
    date_joined: string;
};

export type Session = {
    token: string;
    player: Player;
};

export function saveSession(session: Session) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearSession() {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function getSession(): Session | null {
    return parse(localStorage.getItem(STORAGE_KEY));
}

function parse(raw: string | null): Session | null {
    if (!raw) return null;
    try {
        const session = JSON.parse(raw);
        return session?.token && session?.player ? session : null;
    } catch {
        return null;
    }
}

function subscribe(onChange: () => void) {
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener("storage", onChange); // other tabs
    return () => {
        window.removeEventListener(CHANGE_EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
}

/**
 * The stored session, or null if signed out.
 * `undefined` during server render / before hydration, so pages can avoid flashing the wrong state.
 */
export function useSession(): Session | null | undefined {
    const raw = useSyncExternalStore(
        subscribe,
        () => localStorage.getItem(STORAGE_KEY),
        () => undefined,
    );
    return useMemo(() => (raw === undefined ? undefined : parse(raw)), [raw]);
}
