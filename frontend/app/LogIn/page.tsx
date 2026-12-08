'use client';
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthShell, { Field } from "@/components/AuthShell";
import { saveSession, useSession } from "@/lib/auth";


const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default function LogIn() {
    const router = useRouter();
    const session = useSession();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (session) router.replace("/Dashboard");

    }, [session, router]);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");


        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/api/auth/login/`, {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({username: username.trim(), password}),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                setError(data.error ?? "Log in failed. Please try again.");
                return;
            }

            saveSession({token: data.token, player: data.player});
            router.push("/Dashboard");
        } catch {
            setError("Could not reach server. Please try again");
        } finally {
            setLoading(false);
        }
    }

    return (
        <AuthShell
            title="Welcome back."
            subtitle="Log in to see today's puzzles, your streaks and how your group is doing."
        >
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                    <h2 className="text-heading">Log in</h2>
                    <p className="text-caption text-[13px] text-ink-muted">Use the username you signed up with.</p>
                </div>

                <Field
                    id="username"
                    label="Username"
                    type="text"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => { setUsername(e.target.value); setError(""); }}
                />

                <Field
                    id="password"
                    label="Password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(""); }}
                />

                {error && <p className="notice notice-danger">{error}</p>}

                <button type="submit" disabled={loading} className="btn btn-primary w-full py-3 text-[15px]">
                    {loading ? "Logging in…" : "Log in"}
                </button>

                <p className="border-t border-line pt-5 text-center text-[14px] text-ink-muted">
                    Don&apos;t have an account?{" "}
                    <Link href="/SignUp" className="link">
                        Sign up
                    </Link>
                </p>
            </form>
        </AuthShell>
    );

}