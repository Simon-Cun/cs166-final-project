'use client';
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { saveSession, useSession } from "@/lib/auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default function SignUp() {
    const router = useRouter();
    const session = useSession();
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    // Already signed in from a previous visit: skip the form.
    useEffect(() => {
        if (session) router.replace("/");
    }, [session, router]);

    const passwordsMismatch =confirmPassword.length > 0 && password !== confirmPassword;

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/api/auth/register/`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: username.trim(), email: email.trim(), password }),
            });
            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                setError(data.error ?? "Sign up failed. Please try again.");
                return;
            }

            saveSession({ token: data.token, player: data.player });
            router.push("/");
        } catch {
            setError("Could not reach the server. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="flex min-h-screen flex-col bg-background">
            <Navbar />
            <div className="flex flex-1 items-center justify-center p-6">
            <form
                onSubmit={handleSubmit}
                className="w-full max-w-sm space-y-4 rounded-xl bg-tileBackground/20 p-8 shadow-lg"
            >
                <h1 className="text-2xl font-bold text-white">Create an account</h1>

                <div className="space-y-1">
                    <label htmlFor="username" className="text-sm text-white/80">Username</label>
                    <input
                        id="username"
                        type="text"
                        autoComplete="username"
                        required
                        value={username}
                        onChange={(e) => { setUsername(e.target.value); setError(""); }}
                        className="w-full rounded-md border border-white/20 bg-white/5 px-3 py-2 text-white placeholder-white/40 outline-none focus:border-brand"
                    />
                </div>

                <div className="space-y-1">
                    <label htmlFor="email" className="text-sm text-white/80">Email</label>
                    <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => { setEmail(e.target.value); setError(""); }}
                        className="w-full rounded-md border border-white/20 bg-white/5 px-3 py-2 text-white placeholder-white/40 outline-none focus:border-brand"
                    />
                </div>

                <div className="space-y-1">
                    <label htmlFor="password" className="text-sm text-white/80">Password</label>
                    <input
                        id="password"
                        type="password"
                        autoComplete="new-password"
                        required
                        value={password}
                        onChange={(e) => { setPassword(e.target.value); setError(""); }}
                        className="w-full rounded-md border border-white/20 bg-white/5 px-3 py-2 text-white placeholder-white/40 outline-none focus:border-brand"
                    />
                </div>

                <div className="space-y-1">
                    <label htmlFor="confirmPassword" className="text-sm text-white/80">Confirm Password</label>
                    <input
                        id="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => { setConfirmPassword(e.target.value); setError(""); }}
                        className="w-full rounded-md border border-white/20 bg-white/5 px-3 py-2 text-white placeholder-white/40 outline-none focus:border-brand"
                    />
                    {passwordsMismatch && (
                        <p className="text-sm text-red-400">Passwords do not match.</p>
                    )}
                </div>

                {error && <p className="text-sm text-red-400">{error}</p>}

                <button
                    type="submit"
                    disabled={loading || passwordsMismatch}
                    className="w-full rounded-md bg-brand py-2 font-semibold text-white disabled:opacity-50"
                >
                    {loading ? "Signing up..." : "Sign Up"}
                </button>

                <p className="text-center text-sm text-white/70">
                    Already have an account?{" "}
                    <Link href="/LogIn" className="font-semibold text-brand hover:underline">
                        Log in
                    </Link>
                </p>
            </form>
            </div>
        </div>
    );
}
