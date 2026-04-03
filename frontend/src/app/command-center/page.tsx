import { AppShell } from "@/components/app-shell";

const quickActions = [
  {
    title: "Run stress test",
    description: "Open the live route validation workflow.",
    href: "/stress-test",
    accent: "from-cyan-400/20 to-slate-900/30",
  },
  {
    title: "Open community",
    description: "See field updates, traveler reports, and messaging surfaces.",
    href: "/community",
    accent: "from-amber-400/20 to-slate-900/30",
  },
  {
    title: "Explore stays",
    description: "Review stay cards and booking handoff options.",
    href: "/stays",
    accent: "from-emerald-400/20 to-slate-900/30",
  },
];

const topCards = [
  {
    label: "Routing",
    value: "Connected",
  },
  {
    label: "Weather",
    value: "Grounded",
  },
  {
    label: "Decisions",
    value: "Proceed / Wait / Reroute",
  },
  {
    label: "Community",
    value: "Auth-ready",
  },
];

const centerPanels = [
  {
    title: "Live route operations",
    body: "Validate where the user is, where they are going, and whether the path still makes sense.",
    href: "/stress-test",
  },
  {
    title: "Traveler community",
    body: "Field reports, hotel notes, and traveler-to-traveler context should live in one clean workspace.",
    href: "/community",
  },
  {
    title: "Stay discovery",
    body: "Surface hotels and booking options through partner handoff instead of building a full OTA engine.",
    href: "/stays",
  },
];

const sideNotes = [
  "Keep the command center light.",
  "Move detailed features to separate pages.",
  "Add auth before real user messaging.",
];

export default function CommandCenterPage() {
  return (
    <AppShell
      eyebrow="Main app page"
      title="Ramble Command Center"
      subtitle="A clean overview surface for the app. Open a focused workflow from here instead of reading through one giant page."
      secondaryAction={{ label: "Back to landing", href: "/" }}
      primaryAction={{ label: "Open stress test", href: "/stress-test" }}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {topCards.map((card) => (
          <div key={card.label} className="rounded-[1.7rem] border border-white/80 bg-white/85 p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
            <p className="text-xs uppercase tracking-[0.22em] text-slate-500">{card.label}</p>
            <p className="mt-3 text-2xl font-semibold text-slate-950">{card.value}</p>
          </div>
        ))}
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-800">
                Workspace shortcuts
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-950">
                Open the right tool fast
              </h2>
            </div>
            <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">
              Less text, more action
            </span>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {quickActions.map((action) => (
              <a
                key={action.title}
                href={action.href}
                className={`rounded-[1.6rem] border border-slate-200 bg-gradient-to-br ${action.accent} p-5 transition hover:-translate-y-0.5`}
              >
                <h3 className="text-lg font-semibold text-slate-950">{action.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{action.description}</p>
              </a>
            ))}
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)]">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-amber-700">
            Product notes
          </p>
          <div className="mt-4 space-y-3">
            {sideNotes.map((note) => (
              <div key={note} className="rounded-[1.4rem] border border-slate-200 bg-white px-4 py-3">
                <p className="text-sm text-slate-600">{note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        {centerPanels.map((panel) => (
          <a
            key={panel.title}
            href={panel.href}
            className="rounded-[1.8rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] transition hover:-translate-y-0.5"
          >
            <p className="text-lg font-semibold text-slate-950">{panel.title}</p>
            <p className="mt-3 text-sm leading-6 text-slate-600">{panel.body}</p>
          </a>
        ))}
      </section>
    </AppShell>
  );
}
