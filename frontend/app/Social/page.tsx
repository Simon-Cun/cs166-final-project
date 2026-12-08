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
        <div className="flex min-h-screen flex-col bg-background">
            <Navbar showLinks />
            <div className="flex w-full flex-col items-center gap-6 p-6 text-white">
                <h1 className="w-full max-w-6xl text-3xl font-bold">Social</h1>

                {message && <p className="w-full max-w-6xl text-sm text-red-400">{message}</p>}
                {session && !data && !error && <p className="w-full max-w-6xl text-white/60">Loading…</p>}

                {session && data && (
                    <div className="grid w-full max-w-6xl grid-cols-1 items-start gap-6 md:grid-cols-2">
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
            </div>
        </div>
    );
}
