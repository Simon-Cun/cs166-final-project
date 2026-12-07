'use client';
import {useRouter} from "next/navigation";
import {clearSession, useSession} from "@/lib/auth";
import { useEffect } from "react";
import GameCard from "@/components/GameCard";
import GroupCard from "@/components/GroupCard";
import OverallStats from "@/components/OverallStats";

const GAMES = ["Wordle", "Krillion", "Connections"];

export default function Dashboard() {
    const router = useRouter();
    const session = useSession();

    // useEffect(() => {
    //     if (!session) router.replace("/");
    // }, [session, router]);

    return (
        <div className="flex min-h-screen min-w-screen flex-col items-center gap-6 bg-background p-6">

            <div className="flex w-full text-white border-2 border-tileBackground">
                <h1 className="flex h-full p-4 text-4xl">Hello, {session?.player?.username}</h1>
            </div>

            {session && (
                <>
                    <div className="flex w-full flex-col gap-4 md:flex-row">
                        {GAMES.map((game) => (
                            <GameCard key={game} game={game} token={session.token} />
                        ))}
                    </div>

                    <GroupCard token={session.token} />

                    <OverallStats token={session.token} />
                </>
            )}

        </div>
    );
};
