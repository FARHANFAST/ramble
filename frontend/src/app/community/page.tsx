"use client";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

const rightRail = [
  {
    title: "Posting quality",
    body: "Share concrete details: hotel name, timing, access condition, and what changed.",
  },
  {
    title: "Useful updates",
    body: "Prioritize route condition, stay quality, pricing surprises, and safety notices.",
  },
  {
    title: "Moderation-ready",
    body: "Signed-in posting helps keep threads searchable, accountable, and cleaner.",
  },
];

type Thread = {
  id: string;
  title: string;
  placeLabel: string;
  category: string;
  createdAt: string;
  updatedAt: string;
  latestMessagePreview: string;
  latestMessageAt: string;
  messageCount: number;
  createdBy?: {
    id: string;
    name: string;
  };
};

type Message = {
  id: string;
  threadId: string;
  text: string;
  kind: string;
  createdAt: string;
  author: {
    id: string;
    name: string;
  };
};

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";
const categoryOptions = [
  { id: "all", label: "All" },
  { id: "stays", label: "Stays" },
  { id: "roads", label: "Roads" },
  { id: "weather", label: "Weather" },
  { id: "safety", label: "Safety" },
  { id: "general", label: "General" },
];

function formatRelativeDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recent";
  }

  return new Intl.DateTimeFormat("en-PK", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function CommunityPageInner() {
  const { user, token } = useAuth();
  const searchParams = useSearchParams();
  const threadIdFromQuery = searchParams.get("threadId");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(threadIdFromQuery);
  const [messages, setMessages] = useState<Message[]>([]);
  const [threadSearch, setThreadSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [threadTitle, setThreadTitle] = useState("");
  const [placeLabel, setPlaceLabel] = useState("");
  const [threadCategory, setThreadCategory] = useState("general");
  const [openingMessage, setOpeningMessage] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isCreatingThread, setIsCreatingThread] = useState(false);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();

    if (threadSearch.trim()) {
      params.set("search", threadSearch.trim());
    }
    if (category !== "all") {
      params.set("category", category);
    }

    setIsLoadingThreads(true);
    setError(null);

    fetch(`${apiBaseUrl}/community/threads?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load community threads.");
        }

        setThreads(data.threads || []);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load community threads.");
          setThreads([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingThreads(false);
        }
      });

    return () => controller.abort();
  }, [threadSearch, category]);

  useEffect(() => {
    if (!threadIdFromQuery && !selectedThreadId && threads.length) {
      setSelectedThreadId(threads[0].id);
    }

    if (
      !threadIdFromQuery &&
      selectedThreadId &&
      !threads.some((thread) => thread.id === selectedThreadId)
    ) {
      setSelectedThreadId(threads[0]?.id || null);
    }
  }, [threads, selectedThreadId, threadIdFromQuery]);

  useEffect(() => {
    if (!selectedThreadId) {
      setMessages([]);
      return;
    }

    const controller = new AbortController();
    setIsLoadingMessages(true);

    fetch(`${apiBaseUrl}/community/threads/${selectedThreadId}/messages`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load messages.");
        }

        setMessages(data.messages || []);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load messages.");
          setMessages([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingMessages(false);
        }
      });

    return () => controller.abort();
  }, [selectedThreadId]);

  const selectedThread = useMemo(
    () => threads.find((thread) => thread.id === selectedThreadId) || null,
    [threads, selectedThreadId],
  );

  async function handleCreateThread(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token) {
      setError("Sign in before creating a community thread.");
      return;
    }

    setIsCreatingThread(true);
    setError(null);

    try {
      const response = await fetch(`${apiBaseUrl}/community/threads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: threadTitle,
          placeLabel,
          category: threadCategory,
          text: openingMessage,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create thread.");
      }

      const createdThread = data.thread as Thread;
      setThreads((current) => [createdThread, ...current.filter((item) => item.id !== createdThread.id)]);
      setSelectedThreadId(createdThread.id);
      setThreadTitle("");
      setPlaceLabel("");
      setThreadCategory("general");
      setOpeningMessage("");
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Unable to create thread.");
    } finally {
      setIsCreatingThread(false);
    }
  }

  async function handleSendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || !selectedThreadId) {
      setError("Sign in and select a thread before posting.");
      return;
    }

    setIsSendingMessage(true);
    setError(null);

    try {
      const response = await fetch(`${apiBaseUrl}/community/threads/${selectedThreadId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: messageInput,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to post message.");
      }

      const newMessage = data.message as Message;
      setMessages((current) => [...current, newMessage]);
      setThreads((current) =>
        current.map((thread) =>
          thread.id === selectedThreadId
            ? {
                ...thread,
                latestMessagePreview: newMessage.text,
                latestMessageAt: newMessage.createdAt,
                messageCount: thread.messageCount + 1,
              }
            : thread,
        ),
      );
      setMessageInput("");
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Unable to post message.");
    } finally {
      setIsSendingMessage(false);
    }
  }

  return (
    <AppShell
      eyebrow="Community and messaging"
      title="Traveler Field Updates"
      subtitle="A proper in-app messaging surface is the right long-term choice for Ramble. It should become real once auth is in place."
      secondaryAction={{ label: "Back to command center", href: "/command-center" }}
      primaryAction={{ label: "Open stress test", href: "/stress-test" }}
    >
      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr_0.85fr]">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-800 dark:text-cyan-100">
                Threads
              </p>
              <p className="mt-2 text-xl font-semibold text-slate-950 dark:text-white">Place-based conversations</p>
            </div>
            <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-500 dark:border-white/10 dark:text-slate-300">
              {user ? "Signed in" : "Auth-ready"}
            </span>
          </div>

          <div className="mt-5 flex gap-3">
            <input
              value={threadSearch}
              onChange={(event) => setThreadSearch(event.target.value)}
              placeholder="Search place or thread"
              className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100"
            >
              {categoryOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-5 space-y-3">
            {isLoadingThreads ? (
              <div className="rounded-[1.5rem] border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-300">
                Loading community threads...
              </div>
            ) : threads.length ? (
              threads.map((thread) => {
                const active = thread.id === selectedThreadId;

                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => setSelectedThreadId(thread.id)}
                    className={`block w-full rounded-[1.5rem] border p-4 text-left ${
                      active
                        ? "border-cyan-200 bg-cyan-50 dark:border-cyan-200/30 dark:bg-cyan-200/10"
                        : "border-slate-200 bg-white dark:border-white/10 dark:bg-slate-950/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-slate-950 dark:text-white">{thread.title}</p>
                      <span className="text-xs text-slate-500 dark:text-slate-300">
                        {thread.messageCount} msg
                      </span>
                    </div>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-300">
                      {thread.placeLabel} · {thread.category}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                      {thread.latestMessagePreview || "No messages yet."}
                    </p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">
                      Updated {formatRelativeDate(thread.latestMessageAt)}
                    </p>
                  </button>
                );
              })
            ) : (
              <div className="rounded-[1.5rem] border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-300">
                No threads yet. Create the first traveler update for a place.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/10">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-amber-700">
                Messaging surface
              </p>
              <p className="mt-2 text-xl font-semibold text-slate-950 dark:text-white">
                {selectedThread?.title || "Select a thread"}
              </p>
              {selectedThread ? (
                <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-300">
                  {selectedThread.placeLabel} · {selectedThread.category}
                </p>
              ) : null}
            </div>
            <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-500 dark:border-white/10 dark:text-slate-300">
              {selectedThread ? `${selectedThread.messageCount} messages` : "No thread"}
            </span>
          </div>

          <div className="mt-5 space-y-4">
            {isLoadingMessages ? (
              <div className="rounded-[1.5rem] border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-300">
                Loading messages...
              </div>
            ) : selectedThread ? (
              messages.map((message) => {
                const isOwnMessage = user?.id === message.author.id;

                return (
                  <div
                    key={message.id}
                    className={`rounded-[1.5rem] border p-4 ${
                      isOwnMessage
                        ? "border-cyan-200 bg-cyan-50 dark:border-cyan-200/30 dark:bg-cyan-200/10"
                        : "border-slate-200 bg-white dark:border-white/10 dark:bg-slate-950/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-950 dark:text-white">{message.author.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-300">
                          {isOwnMessage ? "You" : "Traveler"}
                        </p>
                      </div>
                      <span className="text-xs text-slate-500 dark:text-slate-300">
                        {formatRelativeDate(message.createdAt)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-7 text-slate-700 dark:text-slate-200">{message.text}</p>
                  </div>
                );
              })
            ) : (
              <div className="rounded-[1.5rem] border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-300">
                Pick a thread from the left to read traveler updates.
              </div>
            )}
          </div>

          <form onSubmit={handleSendMessage} className="mt-5 rounded-[1.5rem] border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-950/50">
            <p className="text-sm font-semibold text-slate-950 dark:text-white">Message composer</p>
            <textarea
              value={messageInput}
              onChange={(event) => setMessageInput(event.target.value)}
              rows={4}
              placeholder={
                user
                  ? "Share a useful update about this place, hotel, road condition, or timing issue."
                  : "Sign in to post traveler updates."
              }
              disabled={!user || !selectedThreadId}
              className="mt-3 w-full rounded-[1.2rem] border border-slate-200 bg-slate-50 px-4 py-4 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-70 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <div className="mt-4 flex flex-wrap gap-3">
              {user ? (
                <button
                  type="submit"
                  disabled={isSendingMessage || !selectedThreadId || !messageInput.trim()}
                  className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSendingMessage ? "Posting..." : "Send update"}
                </button>
              ) : (
                <>
                  <a
                    href="/sign-in"
                    className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Sign in to post
                  </a>
                  <a
                    href="/sign-up"
                    className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100"
                  >
                    Create account
                  </a>
                </>
              )}
            </div>
          </form>
        </div>

        <div className="space-y-6">
          <form
            onSubmit={handleCreateThread}
            className="rounded-[2rem] border border-white/80 bg-white/85 p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]"
          >
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-800 dark:text-cyan-100">
              Start a new thread
            </p>
            <div className="mt-4 space-y-3">
              <input
                value={threadTitle}
                onChange={(event) => setThreadTitle(event.target.value)}
                placeholder="Thread title"
                disabled={!user}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-70 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
              <input
                value={placeLabel}
                onChange={(event) => setPlaceLabel(event.target.value)}
                placeholder="Place or hotel name"
                disabled={!user}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-70 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
              <select
                value={threadCategory}
                onChange={(event) => setThreadCategory(event.target.value)}
                disabled={!user}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-70 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-100"
              >
                {categoryOptions
                  .filter((option) => option.id !== "all")
                  .map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
              </select>
              <textarea
                value={openingMessage}
                onChange={(event) => setOpeningMessage(event.target.value)}
                rows={5}
                placeholder={user ? "Share the first useful update..." : "Sign in to create a thread."}
                disabled={!user}
                className="w-full rounded-[1.2rem] border border-slate-200 bg-slate-50 px-4 py-4 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-70 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              {user ? (
                <button
                  type="submit"
                  disabled={
                    isCreatingThread ||
                    !threadTitle.trim() ||
                    !placeLabel.trim() ||
                    !openingMessage.trim()
                  }
                  className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isCreatingThread ? "Creating..." : "Create thread"}
                </button>
              ) : (
                <a
                  href="/sign-in"
                  className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Sign in first
                </a>
              )}
            </div>
          </form>

          <div className="rounded-[2rem] border border-white/80 bg-white/85 p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-amber-700">
              Community guidance
            </p>
            <div className="mt-4 space-y-3">
              {rightRail.map((item) => (
                <div
                  key={item.title}
                  className="rounded-[1.4rem] border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-950/50"
                >
                  <p className="font-semibold text-slate-950 dark:text-white">{item.title}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{item.body}</p>
                </div>
              ))}
              {error ? (
                <div className="rounded-[1.4rem] border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-100">
                  {error}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}

export default function CommunityPage() {
  return (
    <Suspense
      fallback={
        <AppShell
          eyebrow="Community and messaging"
          title="Traveler Field Updates"
          subtitle="Loading…"
          secondaryAction={{ label: "Back to command center", href: "/command-center" }}
          primaryAction={{ label: "Open stress test", href: "/stress-test" }}
        >
          <section className="mx-auto w-full max-w-6xl px-6 py-10 text-sm text-slate-500">
            Loading community…
          </section>
        </AppShell>
      }
    >
      <CommunityPageInner />
    </Suspense>
  );
}
