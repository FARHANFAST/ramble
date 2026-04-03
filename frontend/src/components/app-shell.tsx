"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { ThemeToggle } from "@/components/theme-toggle";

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
  { label: "Stress Test", href: "/stress-test" },
  { label: "Community", href: "/community" },
  { label: "Stays", href: "/stays" },
  { label: "About", href: "/about" },
  { label: "Account", href: "/account" },
];

const SIDEBAR_COLLAPSE_STORAGE_KEY = "ramble-sidebar-collapsed";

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
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY);
      setIsSidebarCollapsed(stored === "1");
    } catch {
      setIsSidebarCollapsed(false);
    }
  }, []);

  function toggleSidebar() {
    setIsSidebarCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  return (
    <main className="min-h-screen px-4 py-4 text-slate-900 dark:text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[1600px] gap-4">
        <aside
          className={`sticky top-4 hidden h-[calc(100vh-2rem)] shrink-0 rounded-[2rem] border border-white/80 bg-white/78 p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-all duration-300 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.72),rgba(2,6,23,0.62))] xl:flex xl:flex-col ${
            isSidebarCollapsed ? "w-[96px]" : "w-[330px]"
          }`}
        >
          <div className={`flex items-center gap-2 ${isSidebarCollapsed ? "flex-col" : "flex-row"}`}>
            <a
              href="/"
              className={`flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-slate-950/40 ${
                isSidebarCollapsed ? "justify-center" : "flex-1"
              }`}
            >
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-950/40">
                <Image
                  src="/ramble-logo.png"
                  alt="Ramble logo"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              {!isSidebarCollapsed ? (
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold uppercase tracking-[0.24em] text-sky-900 dark:text-cyan-100">
                    Ramble
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-300">App Workspace</p>
                </div>
              ) : null}
            </a>

            <button
              type="button"
              onClick={toggleSidebar}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:bg-slate-950/70"
              aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <span aria-hidden="true" className="text-base leading-none">
                {isSidebarCollapsed ? "›" : "‹"}
              </span>
            </button>
          </div>

        <nav className="mt-6 flex-1 space-y-2">
            {navItems.map((item) => {
              const active = isActive(pathname, item.href);

              return (
                <a
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition ${
                    active
                      ? "border-sky-200 bg-sky-50 text-sky-950 dark:border-cyan-200/30 dark:bg-cyan-200/10 dark:text-cyan-50"
                      : "border-transparent text-slate-700 hover:border-slate-200 hover:bg-white hover:text-slate-950 dark:text-slate-200 dark:hover:border-white/10 dark:hover:bg-slate-950/60 dark:hover:text-white"
                  }`}
                >
                  <span className={`min-w-0 truncate ${isSidebarCollapsed ? "sr-only" : ""}`}>
                    {item.label}
                  </span>
                  {isSidebarCollapsed ? (
                    <span className="text-lg leading-none">{active ? "●" : "○"}</span>
                  ) : (
                    <span className="text-xs text-slate-400 dark:text-slate-400">
                      {active ? "Open" : "View"}
                    </span>
                  )}
                </a>
              );
            })}
          </nav>

          <div className="mt-4 rounded-[1.5rem] border border-slate-200 bg-white px-4 py-4 dark:border-white/10 dark:bg-slate-950/40">
            {!isSidebarCollapsed ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.22em] text-slate-500 dark:text-slate-300">
                    Session
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-950 dark:text-white">
                    {isLoading ? "Loading account..." : user ? user.name : "Guest user"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
                    {user ? user.email : "Sign in to save trips and post in community"}
                  </p>
                </div>
              </div>
            ) : null}

            <div className={`mt-4 flex flex-col gap-3 ${isSidebarCollapsed ? "items-center" : ""}`}>
              <ThemeToggle compact={isSidebarCollapsed} />
              {user ? (
                <button
                  type="button"
                  onClick={signOut}
                  className={`rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:bg-slate-950/70 ${
                    isSidebarCollapsed ? "w-10 px-0" : ""
                  }`}
                >
                  {isSidebarCollapsed ? "↩" : "Log out"}
                </button>
              ) : (
                <>
                  <a
                    href="/sign-in"
                    className={`rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:bg-slate-950/70 ${
                      isSidebarCollapsed ? "w-10 px-0 text-center" : ""
                    }`}
                  >
                    {isSidebarCollapsed ? "→" : "Sign in"}
                  </a>
                  <a
                    href="/sign-up"
                    className={`rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 ${
                      isSidebarCollapsed ? "w-10 px-0 text-center" : ""
                    }`}
                  >
                    {isSidebarCollapsed ? "+" : "Sign up"}
                  </a>
                </>
              )}
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-4 z-30 rounded-[1.75rem] border border-white/70 bg-white/75 px-5 py-4 shadow-[0_20px_60px_rgba(15,23,42,0.10)] backdrop-blur-xl dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.72),rgba(2,6,23,0.62))]">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4">
                <button
                  type="button"
                  onClick={() => setIsNavOpen(true)}
                  className="mt-1 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:bg-slate-950/70 xl:hidden"
                  aria-label="Open navigation"
                >
                  <span aria-hidden="true">☰</span>
                </button>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-900 dark:text-cyan-100">
                    {eyebrow}
                  </p>
                  <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                    {title}
                  </h1>
                  <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600 dark:text-slate-300">
                    {subtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <ThemeToggle className="sm:hidden" />
                {secondaryAction ? (
                  <a
                    href={secondaryAction.href}
                    className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:bg-slate-950/70"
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

      {isNavOpen ? (
        <div className="fixed inset-0 z-[60] xl:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/60"
            onClick={() => setIsNavOpen(false)}
            aria-label="Close navigation"
          />
          <div className="absolute left-4 top-4 w-[min(92vw,420px)] rounded-[2rem] border border-white/10 bg-slate-950/85 p-5 text-slate-100 shadow-[0_40px_120px_rgba(0,0,0,0.55)] backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3">
              <a
                href="/"
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/60 p-3"
              >
                <div className="relative h-12 w-12 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40">
                  <Image
                    src="/ramble-logo.png"
                    alt="Ramble logo"
                    fill
                    className="object-cover"
                    priority
                  />
                </div>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-100">
                    Ramble
                  </p>
                  <p className="text-xs text-slate-300">Navigation</p>
                </div>
              </a>
              <button
                type="button"
                onClick={() => setIsNavOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-slate-950/60 text-slate-100 hover:bg-slate-950/70"
                aria-label="Close"
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Theme</p>
                <p className="mt-1 font-semibold text-white">Display</p>
              </div>
              <ThemeToggle />
            </div>

            <div className="mt-4 rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Session</p>
              <p className="mt-2 text-sm font-semibold text-white">
                {isLoading ? "Loading account..." : user ? user.name : "Guest user"}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                {user ? user.email : "Sign in to save trips and post in community"}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      signOut();
                      setIsNavOpen(false);
                    }}
                    className="rounded-full border border-white/10 bg-slate-950/60 px-4 py-2 text-sm font-medium text-slate-100 hover:bg-slate-950/70"
                  >
                    Log out
                  </button>
                ) : (
                  <>
                    <a
                      href="/sign-in"
                      onClick={() => setIsNavOpen(false)}
                      className="rounded-full border border-white/10 bg-slate-950/60 px-4 py-2 text-sm font-medium text-slate-100 hover:bg-slate-950/70"
                    >
                      Sign in
                    </a>
                    <a
                      href="/sign-up"
                      onClick={() => setIsNavOpen(false)}
                      className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-slate-100"
                    >
                      Sign up
                    </a>
                  </>
                )}
              </div>
            </div>

            <nav className="mt-5 space-y-2">
              {navItems.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsNavOpen(false)}
                    className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition ${
                      active
                        ? "border-cyan-200/30 bg-cyan-200/10 text-cyan-50"
                        : "border-white/10 bg-slate-950/40 text-slate-100 hover:bg-slate-950/60"
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="text-xs text-slate-400">{active ? "Open" : "View"}</span>
                  </a>
                );
              })}
            </nav>
          </div>
        </div>
      ) : null}
    </main>
  );
}
