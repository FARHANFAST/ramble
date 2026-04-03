"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth-provider";

type AppShellProps = {
  title: string;
  subtitle: string;
  eyebrow?: string;
  primaryAction?: {
    label: string;
    href: string;
  };
  secondaryAction?: {
    label: string;
    href: string;
  };
  children: React.ReactNode;
};

const navItems = [
  { label: "Command Center", href: "/command-center" },
  { label: "Community", href: "/community" },
  { label: "Stays", href: "/stays" },
  { label: "About", href: "/about" },
  { label: "Account", href: "/account" },
];

function isActive(pathname: string, href: string) {
  return pathname === href;
}

export function AppShell({
  title,
  subtitle,
  eyebrow = "Ramble Workspace",
  primaryAction,
  secondaryAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const { user, isLoading, signOut } = useAuth();

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(103,232,249,0.18),_transparent_26%),radial-gradient(circle_at_top_right,_rgba(251,191,36,0.20),_transparent_20%),linear-gradient(180deg,_#f5fbff_0%,_#ecf5ff_48%,_#f7fbff_100%)] px-4 py-4 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[1600px] gap-4">
        <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] w-[330px] shrink-0 rounded-[2rem] border border-white/80 bg-white/78 p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] backdrop-blur-xl xl:flex xl:flex-col">
          <a
            href="/"
            className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3"
          >
            <div className="relative h-12 w-12 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <Image
                src="/ramble-logo.png"
                alt="Ramble logo"
                fill
                className="object-cover"
                priority
              />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-900">
                Ramble
              </p>
              <p className="text-xs text-slate-500">App Workspace</p>
            </div>
          </a>

          <nav className="mt-6 flex-1 space-y-2">
            {navItems.map((item) => {
              const active = isActive(pathname, item.href);

              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition ${
                    active
                      ? "border-sky-200 bg-sky-50 text-sky-950"
                      : "border-transparent text-slate-700 hover:border-slate-200 hover:bg-white hover:text-slate-950"
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="text-xs text-slate-400">{active ? "Open" : "View"}</span>
                </a>
              );
            })}
          </nav>

          <div className="mt-4 rounded-[1.5rem] border border-slate-200 bg-white px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-slate-500">Session</p>
                <p className="mt-2 text-sm font-semibold text-slate-950">
                  {isLoading ? "Loading account..." : user ? user.name : "Guest user"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {user ? user.email : "Sign in to save trips and post in community"}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {user ? (
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Log out
                </button>
              ) : (
                <>
                  <a
                    href="/sign-in"
                    className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Sign in
                  </a>
                  <a
                    href="/sign-up"
                    className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    Sign up
                  </a>
                </>
              )}
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-4 z-30 rounded-[1.75rem] border border-white/70 bg-white/75 px-5 py-4 shadow-[0_20px_60px_rgba(15,23,42,0.10)] backdrop-blur-xl">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-900">
                  {eyebrow}
                </p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                  {title}
                </h1>
                <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600">{subtitle}</p>
              </div>

              <div className="flex flex-wrap gap-3">
                {secondaryAction ? (
                  <a
                    href={secondaryAction.href}
                    className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    {secondaryAction.label}
                  </a>
                ) : null}
                {primaryAction ? (
                  <a
                    href={primaryAction.href}
                    className="inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800"
                  >
                    {primaryAction.label}
                  </a>
                ) : null}
              </div>
            </div>
          </header>

          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}
