"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CHAT_FULL_MESSAGE,
  MAX_CHAT_MESSAGES,
  MAX_QUESTION_CHARS,
  type TripPlan,
  type TripRequest,
} from "@/lib/trip-schema";

/** What the chat shows while Gemini looks something up in the app's data. */
const TOOL_LABELS: Record<string, string> = {
  "tool-travelTime": "Checking travel time in the app's data…",
  "tool-placeWeather": "Checking typical weather in the app's data…",
  "tool-convertCurrency": "Checking exchange rates…",
};

/**
 * Chat about the plan the traveller is looking at. Each question goes to
 * POST /api/chat with the trip details and the plan; the answer streams back
 * word by word. Give it a new `key` for each new plan so it starts fresh.
 * The API key never reaches this component.
 */
export function TripChat({ trip, plan }: { trip: TripRequest; plan: TripPlan }) {
  // The trip and plan travel with every question, so answers know the trip.
  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat", body: { trip, plan } }),
    [trip, plan],
  );
  const { messages, sendMessage, status, stop, error, regenerate, clearError } =
    useChat({ transport });
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const busy = status === "submitted" || status === "streaming";
  // Room for one more question and its answer?
  const full = messages.length + 1 > MAX_CHAT_MESSAGES;

  const suggestions = [
    `What should we pack for ${trip.destinations[0]} in ${trip.month}?`,
    `Is ${trip.days} days enough, or should we change anything?`,
    `How can we keep the trip within ₹${trip.budgetInr.toLocaleString("en-IN")}?`,
  ];

  // Keep the newest message in view while an answer streams in.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages]);

  function ask(text: string) {
    const question = text.trim();
    if (!question || busy || full) return;
    if (error) clearError();
    sendMessage({ text: question });
    setInput("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    ask(input);
  }

  return (
    <section
      aria-labelledby="trip-chat"
      className="rounded-xl border border-white/15 bg-slate-950/50 p-5 text-left backdrop-blur-sm"
    >
      <h2 id="trip-chat" className="text-xl font-semibold">
        Ask about your trip
      </h2>
      <p className="mt-1 text-xs text-white/60">
        Travel times and weather come from the app&apos;s data; costs and
        currency conversions are estimates. The chat can suggest changes, but to change the plan, edit
        the form and plan again.
      </p>

      {messages.length === 0 && (
        <ul aria-label="Suggested questions" className="mt-4 flex flex-wrap gap-2">
          {suggestions.map((question) => (
            <li key={question}>
              <button
                type="button"
                onClick={() => ask(question)}
                className="rounded-full border border-sky-300/40 bg-sky-300/10 px-3 py-1.5 text-left text-sm text-sky-100 transition hover:bg-sky-300/20 focus-visible:outline-2 focus-visible:outline-sky-300"
              >
                {question}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div
        aria-live="polite"
        aria-busy={busy}
        className="mt-4 max-h-[28rem] space-y-3 overflow-y-auto"
      >
        {messages.map((message) => (
          <ChatMessage key={message.id} message={message} />
        ))}
        {status === "submitted" && (
          <p className="text-sm text-white/60">Thinking…</p>
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-rose-300/30 bg-rose-950/50 p-3 text-sm text-rose-100"
        >
          <span className="flex-1">
            {error.message || "Something went wrong. Please try again."}
          </span>
          {!full && (
            <button
              type="button"
              onClick={() => regenerate()}
              className="rounded-full border border-rose-200/40 px-3 py-1 font-medium hover:bg-rose-200/10 focus-visible:outline-2 focus-visible:outline-rose-200"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {full ? (
        <p className="mt-4 text-sm text-amber-200">{CHAT_FULL_MESSAGE}</p>
      ) : (
        <form onSubmit={submit} className="mt-4 flex gap-2">
          <label htmlFor="chat-question" className="sr-only">
            Your question
          </label>
          <input
            id="chat-question"
            type="text"
            autoComplete="off"
            maxLength={MAX_QUESTION_CHARS}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about your trip…"
            className="block w-full flex-1 rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder:text-white/40 focus-visible:outline-2 focus-visible:outline-amber-300"
          />
          {busy ? (
            <button
              type="button"
              onClick={() => stop()}
              className="rounded-full border border-white/30 px-5 py-2 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="rounded-full bg-amber-300 px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:opacity-50"
            >
              Send
            </button>
          )}
        </form>
      )}
    </section>
  );
}

/** One message: the traveller's on the right, answers on the left. */
function ChatMessage({ message }: { message: UIMessage }) {
  const mine = message.role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] space-y-1 rounded-2xl px-4 py-2 text-sm ${
          mine
            ? "rounded-br-sm bg-amber-300/20 text-amber-50"
            : "rounded-bl-sm bg-white/10 text-white/90"
        }`}
      >
        <span className="sr-only">{mine ? "You said:" : "Planner said:"}</span>
        {message.parts.map((part, i) => {
          if (part.type === "text") {
            return (
              <p key={i} className="whitespace-pre-wrap">
                {part.text}
              </p>
            );
          }
          // While a look-up runs, say so; once it's done the answer explains it.
          if (part.type in TOOL_LABELS && "state" in part && part.state !== "output-available") {
            return (
              <p key={i} className="text-xs italic text-white/60">
                {TOOL_LABELS[part.type]}
              </p>
            );
          }
          return null;
        })}
      </div>
    </div>
  );
}
