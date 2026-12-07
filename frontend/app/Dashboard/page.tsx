'use client';
import {useRouter} from "next/navigation";
import {clearSession, useSession} from "@/lib/auth";
import { useEffect } from "react";
import GameCard from "@/components/GameCard";
import GroupCard from "@/components/GroupCard";
import OverallStats from "@/components/OverallStats";
import Navbar from "@/components/Navbar";

const GAMES = ["Wordle", "Krillion", "Connections"];

export default function Dashboard() {
    const router = useRouter();
    const session = useSession();

    // useEffect(() => {
    //     if (!session) router.replace("/");
    // }, [session, router]);

    return (
        <div className="flex min-h-screen flex-col bg-background">
        <Navbar showLinks />
        <div className="flex w-full flex-col items-center gap-6 p-6">

            <div className="flex w-full text-white ">
                <h1 className="flex h-full p-4 text-6xl">Hello, {session?.player?.username}</h1>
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
        </div>
    );
};
