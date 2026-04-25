import { AppShell } from "@/components/app-shell";

const principles = [
  "Validate real trips against live constraints.",
  "Show evidence and limitations clearly.",
  "Reduce friction before introducing auth.",
  "Keep the UX premium, calm, and decision-focused.",
];

export default function AboutPage() {
  return (
    <AppShell
      eyebrow="About Ramble"
      title="Why Ramble Exists"
      subtitle="Ramble is being designed as a real-time pivot engine for uncertain travel, not another generic itinerary generator."
      secondaryAction={{ label: "Back to command center", href: "/command-center" }}
      primaryAction={{ label: "Open stress test", href: "/stress-test" }}
    >
      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-800 dark:text-cyan-100">
            Core idea
          </p>
          <p className="mt-4 text-sm leading-8 text-slate-600 dark:text-slate-300">
            Ramble should help travelers understand when a real plan is about to break, why it is
            risky, and what to do next. The product is strongest when it behaves like a calm,
            trustworthy decision surface rather than a noisy booking marketplace.
          </p>
        </div>

        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-amber-700">
            Product principles
          </p>
          <div className="mt-4 space-y-3">
            {principles.map((item) => (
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
