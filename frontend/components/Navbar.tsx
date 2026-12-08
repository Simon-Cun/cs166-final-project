'use client';
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearSession, useSession } from "@/lib/auth";

const NAV_LINKS = [
    { label: "Today", href: "/Dashboard" },
    { label: "Leaderboards", href: "/Leaderboard" },
    { label: "Social", href: "/Social" },
];

type NavbarProps = {
    showLinks?: boolean;
};


export default function Navbar({ showLinks = false }: NavbarProps) {
    const router = useRouter();
    const pathname = usePathname();
    const session = useSession();
    const username = session?.player.username;

    function handleLogout() {
        clearSession();
        router.push("/");
    }

    return (
        <nav className="w-full border-b border-line bg-surface">
            <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
                <div className="flex flex-wrap items-center gap-6">
                    <Link href={showLinks ? "/Dashboard" : "/"} className="flex items-center gap-3">
                        <Image src="/logo.svg" alt="" width={28} height={28} loading="eager" />
                        <span className="text-title">Daily Puzzle Tracker</span>
                    </Link>

                    {showLinks && (
                        <div className="flex flex-wrap items-center gap-1">
                            {NAV_LINKS.map(({ label, href }) => {
                                const active = pathname === href;
                                return (
                                    <Link
                                        key={href}
                                        href={href}
                                        aria-current={active ? "page" : undefined}
                                        className={`px-4 py-2.5 text-[15px] font-semibold transition-colors ${
                                            active ? "bg-brand-soft text-brand-ink" : "text-ink-muted hover:text-ink"
                                        }`}
                                    >
                                        {label}
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </div>

                {showLinks && session === null && (
                    <Link href="/LogIn" className="btn btn-ghost">
                        Log in
                    </Link>
                )}
                {showLinks && session && (
                    <div className="flex items-center gap-2">
                        <button type="button" onClick={handleLogout} className="btn btn-ghost">
                            Log out
                        </button>
                        {username && (
                            <span
                                title={username}
                                className="inline-flex h-10 w-10 items-center justify-center border border-line bg-surface-sunken font-display text-[15px] font-bold text-brand-ink"
                            >
                                {username.charAt(0).toUpperCase()}
                            </span>
                        )}
                    </div>
                )}
            </div>
        </nav>
    );
}
