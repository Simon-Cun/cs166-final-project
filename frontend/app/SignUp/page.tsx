'use client';
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthShell, { Field } from "@/components/AuthShell";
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
        <AuthShell
            title="Every daily puzzle, one scoreboard."
            subtitle="Make an account to keep your streaks, see your history and compare with friends."
        >
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                    <h2 className="text-heading">Create an account</h2>
                    <p className="text-caption text-[13px] text-ink-muted">Your username is what friends will see.</p>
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
                    id="email"
                    label="Email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setError(""); }}
                />

                <Field
                    id="password"
                    label="Password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(""); }}
                />

                <Field
                    id="confirmPassword"
                    label="Confirm password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); setError(""); }}
                    hint={passwordsMismatch && <p className="text-caption text-danger-ink">Passwords do not match.</p>}
                />

                {error && <p className="notice notice-danger">{error}</p>}

                <button
                    type="submit"
                    disabled={loading || passwordsMismatch}
                    className="btn btn-primary w-full py-3 text-[15px]"
                >
                    {loading ? "Signing up…" : "Sign up"}
                </button>

                <p className="border-t border-line pt-5 text-center text-[14px] text-ink-muted">
                    Already have an account?{" "}
                    <Link href="/LogIn" className="link">
                        Log in
                    </Link>
                </p>
            </form>
        </AuthShell>
    );
}
