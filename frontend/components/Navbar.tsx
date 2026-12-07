'use client';
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearSession } from "@/lib/auth";

const NAV_LINKS = [
    { label: "Today", href: "/Dashboard" },
    { label: "Leaderboards", href: "/Leaderboards" },
    { label: "Social", href: "/Social" },
];

type NavbarProps = {
    showLinks?: boolean;
};


export default function Navbar({ showLinks = false }: NavbarProps) {
    const router = useRouter();
    const pathname = usePathname();

    function handleLogout() {
        clearSession();
        router.push("/");
    }

    return (
        <nav className="flex w-full items-center justify-between border-b-2 border-tileBackground bg-background px-6 py-3 text-white">
            <Link href={showLinks ? "/Dashboard" : "/"} className="flex items-center gap-3">
                <Image src="/logo.svg" alt="Daily Puzzle Tracker logo" width={40} height={40} loading="eager" />
                <span className="text-xl font-bold">Daily Puzzle Tracker</span>
            </Link>

            {showLinks && (
                <div className="flex items-center gap-2">
                    {NAV_LINKS.map(({ label, href }) => {
                        const active = pathname === href;
                        return (
                            <Link
                                key={href}
                                href={href}
                                aria-current={active ? "page" : undefined}
                                className={`rounded-md px-4 py-2 font-semibold transition-colors ${
                                    active ? "bg-tileBackground text-white" : "text-white/80 hover:bg-tileBackground/30"
                                }`}
                            >
                                {label}
                            </Link>
                        );
                    })}
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="ml-2 rounded-md border border-brand px-4 py-2 font-semibold text-brand transition-colors hover:bg-brand hover:text-background"
                    >
                        Logout
                    </button>
                </div>
            )}
        </nav>
    );
}
