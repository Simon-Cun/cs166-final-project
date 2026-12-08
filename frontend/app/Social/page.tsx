'use client';
import { useCallback, useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import FriendsPanel from "@/components/FriendsPanel";
import GroupPanel from "@/components/GroupPanel";
import { useSession } from "@/lib/auth";
import {
    apiGet,
    type Friend,
    type FriendRequests,
    type GroupDetail,
    type GroupSummary,
} from "@/lib/api";

type SocialData = {
    friends: Friend[];
    requests: FriendRequests;
    groups: GroupDetail[];
};

async function loadSocial(token: string): Promise<SocialData> {
    const [friends, requests, summaries] = await Promise.all([
        apiGet<Friend[]>("/friends/", token),
        apiGet<FriendRequests>("/friends/requests/", token),
        apiGet<GroupSummary[]>("/groups/", token),
    ]);
    const groups = await Promise.all(
        summaries.map((g) => apiGet<GroupDetail>(`/groups/${g.group_id}/`, token)),
    );
    return { friends, requests, groups };
}


export default function Social() {
    const session = useSession();
    const token = session?.token;
    const [data, setData] = useState<SocialData | null>(null);
    const [error, setError] = useState("");
    const [version, setVersion] = useState(0);

    // Re-fetch everything after any change, so both panels stay in sync
    // (e.g. accepting a request makes that friend addable to your group).
    const refresh = useCallback(() => setVersion((v) => v + 1), []);

    useEffect(() => {
        if (!token) return;
        let cancelled = false;
        loadSocial(token)
            .then((d) => {
                if (!cancelled) {
                    setData(d);
                    setError("");
                }
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => {
            cancelled = true;
        };
    }, [token, version]);

    const message = session === null ? "You need to log in to see your friends and groups." : error;

    return (
        <div className="flex min-h-screen flex-col bg-paper">
            <Navbar showLinks />
            <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 pb-16 pt-12 sm:px-8">
                <div className="flex flex-col gap-2">
                    <h1 className="text-display-lg text-[44px] leading-[50px]">Social</h1>
                    <p className="text-[17px] text-ink-muted">Friends and groups</p>
                </div>

                {message && <p className="notice notice-danger">{message}</p>}
                {session && !data && !error && <p className="text-ink-muted">Loading…</p>}

                {session && data && (
                    <div className="grid w-full grid-cols-1 items-start gap-6 md:grid-cols-2">
                        <FriendsPanel
                            token={session.token}
                            friends={data.friends}
                            requests={data.requests}
                            onChange={refresh}
                        />
                        <GroupPanel
                            token={session.token}
                            groups={data.groups}
                            friends={data.friends}
                            onChange={refresh}
                        />
                    </div>
                )}
            </main>
        </div>
    );
}
