 "use client";

import { AppShell } from "@/components/app-shell";
import { useState } from "react";

type Hotel = {
  id: string;
  name: string;
  label: string;
  latitude: number | null;
  longitude: number | null;
  providerLinks: {
    googleMaps: string;
    booking: string;
    agoda: string;
    bookme: string;
  };
};

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";

export default function StaysPage() {
  const [query, setQuery] = useState("Naran");
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const response = await fetch(`${apiBaseUrl}/stays/search?q=${encodeURIComponent(query)}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load hotels.");
      }

      setHotels(data.hotels || []);
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "Unable to load hotels.");
      setHotels([]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AppShell
      eyebrow="Stay discovery"
      title="Hotels and Stay Options"
      subtitle="Search hotels in Pakistan and jump to trusted booking or map providers from one clean surface."
      secondaryAction={{ label: "Back to command center", href: "/command-center" }}
      primaryAction={{ label: "Open stress test", href: "/stress-test" }}
    >
      <section className="grid gap-6 lg:grid-cols-[1.02fr_0.98fr]">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-800 dark:text-cyan-100">
              Hotel search
            </p>
            <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-500 dark:border-white/10 dark:text-slate-300">
              Pakistan focused
            </span>
          </div>

          <form onSubmit={handleSearch} className="mt-4 flex gap-3">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search city, place, or area e.g. Naran"
              className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={isLoading || query.trim().length < 2}
              className="rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? "Searching..." : "Search"}
            </button>
          </form>

          {error ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-100">
              {error}
            </div>
          ) : null}

          <div className="mt-5 grid gap-4">
            {hotels.length ? (
              hotels.map((hotel) => (
                <article
                  key={hotel.id}
                  className="rounded-[1.6rem] border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-semibold text-slate-950 dark:text-white">{hotel.name}</h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">{hotel.label}</p>
                    </div>
                    <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-500 dark:border-white/10 dark:text-slate-300">
                      {hotel.id.startsWith("fallback-") ? "Provider search" : "Live result"}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <a
                      href={hotel.providerLinks.booking}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                    >
                      Booking.com
                    </a>
                    <a
                      href={hotel.providerLinks.bookme}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100"
                    >
                      Bookme Hotels
                    </a>
                    <a
                      href={hotel.providerLinks.agoda}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100"
                    >
                      Agoda
                    </a>
                    <a
                      href={hotel.providerLinks.googleMaps}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100"
                    >
                      Open in Maps
                    </a>
                  </div>
                </article>
              ))
            ) : (
              <div className="rounded-[1.6rem] border border-slate-200 bg-white p-5 text-sm text-slate-600 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-300">
                {hasSearched
                  ? `No hotels found for "${query}". Try a nearby city or broader area name.`
                  : "Search a place to load hotel results and booking redirects."}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-800 dark:text-cyan-100">
              Implementation notes
            </p>
            <div className="mt-4 space-y-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              <p>Discover hotels through location search, then redirect users to booking providers.</p>
              <p>This avoids building a heavy OTA backend while still delivering useful booking flow.</p>
              <p>Next step: rank by traveler reports and route relevance.</p>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-amber-700">
              Important limitation
            </p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              No single public API can guarantee every hotel on the internet. The practical MVP
              approach is broad discovery plus trusted provider redirects.
            </p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
