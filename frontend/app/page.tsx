'use client';
import {useRouter} from "next/navigation";
import {clearSession, useSession} from "@/lib/auth";

export default function Home() {
  const router = useRouter();
  const session = useSession();

  return (
    <div className="flex min-h-screen flex-col items-center justify-between p-24  bg-background">
      {session === undefined ? null : session ? (
        <>
          <h1>Welcome back, {session.player.username}</h1>
          <button onClick={clearSession} className="text-white">Log Out</button>
        </>
      ) : (
        <>
          <h1>Welcome to the Home Page</h1>
          <button onClick={() => router.push("/SignUp")} className="text-white">Go to Sign Up</button>
        </>
      )}
    </div>
  );
}
