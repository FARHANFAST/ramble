"use client";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";

const accountItems = [
  "Saved trips and route history",
  "Message identity and moderation",
  "Traveler profile and trust score",
  "Notifications and hotel/community updates",
];

export default function AccountPage() {
  const { user, isLoading, signOut } = useAuth();

  return (
    <AppShell
      eyebrow="Account"
      title="Account and Authentication"
      subtitle="This page makes the next step explicit: auth should be introduced before real community posting, saved state, and personal history."
      secondaryAction={{ label: "Back to command center", href: "/command-center" }}
      primaryAction={{ label: "Open stress test", href: "/stress-test" }}
    >
      <section className="grid gap-6 lg:grid-cols-[0.98fr_1.02fr]">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-amber-700">
            Current state
          </p>
          <div className="mt-4 rounded-[1.5rem] border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-950/50">
            <p className="text-lg font-semibold text-slate-950 dark:text-white">
              {isLoading ? "Loading account..." : user ? user.name : "Guest session"}
            </p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              {user
                ? `Signed in as ${user.email}. Your account can now be used for saved trips, identity, and future community posting.`
                : "The app remains public-first for MVP speed, but real user messaging and persistent data should not go live without authentication."}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {user ? (
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100 dark:hover:bg-slate-950/60"
                >
                  Log out
                </button>
              ) : (
                <>
                  <a
                    href="/sign-in"
                    className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    Sign in
                  </a>
                  <a
                    href="/sign-up"
                    className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100 dark:hover:bg-slate-950/60"
                  >
                    Create account
                  </a>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-800 dark:text-cyan-100">
            Why auth matters
          </p>
          <div className="mt-4 space-y-3">
            {accountItems.map((item) => (
              <div
                key={item}
                className="rounded-[1.4rem] border border-slate-200 bg-white px-4 py-3 dark:border-white/10 dark:bg-slate-950/50"
              >
                <p className="text-sm text-slate-600 dark:text-slate-300">{item}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
