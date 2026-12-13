"use client";

import { useRef, useState, type ReactNode } from "react";
import { PlaceSearch } from "@/components/place-search";
import { TripChat } from "@/components/trip-chat";
import { TripPlan } from "@/components/trip-plan";
import { WeatherButton } from "@/components/weather-button";
import { MONTHS } from "@/lib/months";
import type { PlaceOption, Region } from "@/lib/trip-data";
import {
  FOOD_OPTIONS,
  INTERESTS,
  MAX_DAYS,
  MAX_DESTINATIONS,
  TRANSPORT_OPTIONS,
  fieldErrors,
  tripRequestSchema,
  type PlanResponse,
  type TripRequest,
} from "@/lib/trip-schema";

/** What the form holds while the user types: text, as the inputs give it. */
type FormValues = {
  startCity: string;
  destinations: string[];
  days: string;
  travellers: { adults: string; children: string; elders: string };
  month: string;
  transport: (typeof TRANSPORT_OPTIONS)[number];
  budgetInr: string;
  food: (typeof FOOD_OPTIONS)[number];
  interests: (typeof INTERESTS)[number][];
};

const EMPTY_FORM: FormValues = {
  startCity: "",
  destinations: [],
  days: "",
  travellers: { adults: "2", children: "0", elders: "0" },
  month: "",
  transport: "mix",
  budgetInr: "",
  food: "any",
  interests: [],
};

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; result: PlanResponse; trip: TripRequest; planId: number }
  | { kind: "error"; message: string };

const TRANSPORT_LABELS = { bus: "Bus", train: "Train", mix: "Mix of both" };
const FOOD_LABELS = {
  vegetarian: "Vegetarian",
  "non-vegetarian": "Non-vegetarian",
  any: "No preference",
};

/**
 * The trip request form. Checks the fields in the browser first, then sends
 * them to POST /api/plan (which checks them again and calls Gemini) and
 * shows the plan. The API key never reaches this component.
 */
export function TripForm({
  options,
  regions,
}: {
  /** Every place the user can search for. */
  options: PlaceOption[];
  /** Climate regions, for the weather button. */
  regions: Region[];
}) {
  const placeNames = options.map((place) => place.name);
  const [values, setValues] = useState<FormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const resultRef = useRef<HTMLDivElement>(null);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    // Editing a field clears its error message.
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function toggle<T extends string>(list: T[], item: T) {
    return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    const parsed = tripRequestSchema(placeNames).safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      setStatus({ kind: "idle" });
      return;
    }

    setErrors({});
    setStatus({ kind: "loading" });
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setStatus({
          kind: "error",
          message: data.error ?? "Something went wrong. Please try again.",
        });
        return;
      }
      setStatus({
        kind: "done",
        result: data as PlanResponse,
        // The checked trip details go to the chat with each question.
        trip: parsed.data,
        // A new id for each plan gives the chat a fresh start.
        planId: Date.now(),
      });
      requestAnimationFrame(() =>
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    } catch {
      setStatus({
        kind: "error",
        message: "Couldn't reach the server. Is it running?",
      });
    }
  }

  const loading = status.kind === "loading";
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <div className="mt-10 space-y-8">
      <form
        onSubmit={submit}
        noValidate
        className="space-y-5 rounded-xl border border-white/15 bg-slate-950/50 p-5 text-left backdrop-blur-sm [color-scheme:dark] sm:p-6"
      >
        <h2 className="text-xl font-semibold">Plan your trip</h2>

        <Field label="Start city" htmlFor="startCity" error={errors.startCity}>
          <PlaceSearch
            id="startCity"
            mode="single"
            options={options}
            selected={values.startCity || undefined}
            placeholder="Where are you starting from? Type any city"
            invalid={Boolean(errors.startCity)}
            describedBy={errors.startCity ? "startCity-error" : undefined}
            onPick={(city) => {
              update("startCity", city);
              // The start city can't also be a place to visit.
              if (values.destinations.includes(city)) {
                update(
                  "destinations",
                  values.destinations.filter((name) => name !== city),
                );
              }
            }}
            onClear={() => update("startCity", "")}
          />
        </Field>

        <Field
          label={`Places to visit (up to ${MAX_DESTINATIONS})`}
          htmlFor="destinations"
          error={errors.destinations}
        >
          {values.destinations.length > 0 && (
            <ul aria-label="Places you picked" className="mb-2 flex flex-wrap gap-2">
              {values.destinations.map((name) => (
                <li
                  key={name}
                  className="flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-300/15 py-1 pl-3 pr-1 text-sm text-amber-100"
                >
                  {name}
                  <button
                    type="button"
                    onClick={() =>
                      update(
                        "destinations",
                        values.destinations.filter((n) => n !== name),
                      )
                    }
                    aria-label={`Remove ${name}`}
                    className="flex size-6 items-center justify-center rounded-full text-amber-100/80 hover:bg-amber-300/25 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <PlaceSearch
            id="destinations"
            mode="multi"
            options={options}
            exclude={[values.startCity, ...values.destinations]}
            disabled={values.destinations.length >= MAX_DESTINATIONS}
            placeholder={
              values.destinations.length >= MAX_DESTINATIONS
                ? `You've picked ${MAX_DESTINATIONS} places`
                : "Type a place, e.g. Munnar"
            }
            invalid={Boolean(errors.destinations)}
            describedBy={errors.destinations ? "destinations-error" : undefined}
            onPick={(name) =>
              update("destinations", [...values.destinations, name])
            }
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label={`Number of days (1–${MAX_DAYS})`}
            htmlFor="days"
            error={errors.days}
          >
            <input
              id="days"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DAYS}
              value={values.days}
              onChange={(e) => update("days", e.target.value)}
              aria-invalid={Boolean(errors.days)}
              aria-describedby={errors.days ? "days-error" : undefined}
              className={inputClass}
            />
          </Field>

          <Field label="Month of travel" htmlFor="month" error={errors.month}>
            <select
              id="month"
              value={values.month}
              onChange={(e) => update("month", e.target.value)}
              aria-invalid={Boolean(errors.month)}
              aria-describedby={errors.month ? "month-error" : undefined}
              className={inputClass}
            >
              <option value="">Choose a month…</option>
              {MONTHS.map((month) => (
                <option key={month} value={month}>
                  {month}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {/* Re-created whenever the places or month change, so it never shows stale weather. */}
        <WeatherButton
          key={`${values.destinations.join(",")}|${values.month}`}
          places={options}
          regions={regions}
          selected={values.destinations}
          month={values.month}
        />

        <Fieldset legend="Who's travelling?" name="travellers" error={errors.travellers}>
          <div className="grid grid-cols-3 gap-3">
            {(["adults", "children", "elders"] as const).map((group) => (
              <label key={group} className="block text-sm">
                <span className="capitalize text-white/80">{group}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={values.travellers[group]}
                  onChange={(e) =>
                    update("travellers", {
                      ...values.travellers,
                      [group]: e.target.value,
                    })
                  }
                  aria-invalid={Boolean(errors.travellers)}
                  className={`${inputClass} mt-1`}
                />
              </label>
            ))}
          </div>
        </Fieldset>

        <Fieldset legend="Getting around" name="transport" error={errors.transport}>
          <div className="flex flex-wrap gap-2">
            {TRANSPORT_OPTIONS.map((option) => (
              <Choice
                key={option}
                type="radio"
                name="transport"
                label={TRANSPORT_LABELS[option]}
                checked={values.transport === option}
                onChange={() => update("transport", option)}
              />
            ))}
          </div>
        </Fieldset>

        <Field
          label="Total budget for the group (₹)"
          htmlFor="budgetInr"
          error={errors.budgetInr}
        >
          <input
            id="budgetInr"
            type="number"
            inputMode="numeric"
            min={1}
            step={500}
            placeholder="e.g. 50000"
            value={values.budgetInr}
            onChange={(e) => update("budgetInr", e.target.value)}
            aria-invalid={Boolean(errors.budgetInr)}
            aria-describedby={errors.budgetInr ? "budgetInr-error" : undefined}
            className={inputClass}
          />
        </Field>

        <Fieldset legend="Food preference" name="food" error={errors.food}>
          <div className="flex flex-wrap gap-2">
            {FOOD_OPTIONS.map((option) => (
              <Choice
                key={option}
                type="radio"
                name="food"
                label={FOOD_LABELS[option]}
                checked={values.food === option}
                onChange={() => update("food", option)}
              />
            ))}
          </div>
        </Fieldset>

        <Fieldset legend="Interests (optional)" name="interests" error={errors.interests}>
          <div className="flex flex-wrap gap-2">
            {INTERESTS.map((interest) => (
              <Choice
                key={interest}
                type="checkbox"
                label={interest[0].toUpperCase() + interest.slice(1)}
                checked={values.interests.includes(interest)}
                onChange={() =>
                  update("interests", toggle(values.interests, interest))
                }
              />
            ))}
          </div>
        </Fieldset>

        {hasErrors && (
          <p role="alert" className="text-sm text-rose-200">
            Please fix the highlighted fields.
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-amber-300 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:cursor-wait disabled:opacity-70"
        >
          {loading ? "Planning your trip… (up to a minute)" : "🧭 Plan my trip"}
        </button>
      </form>

      <div ref={resultRef} aria-live="polite" className="scroll-mt-6">
        {status.kind === "error" && (
          <p className="rounded-xl border border-rose-300/30 bg-rose-950/50 p-4 text-left text-sm text-rose-100 backdrop-blur-sm">
            {status.message}
          </p>
        )}
        {status.kind === "done" && (
          <div className="space-y-6">
            <TripPlan result={status.result} />
            <TripChat
              key={status.planId}
              trip={status.trip}
              plan={status.result.plan}
            />
          </div>
        )}
      </div>
    </div>
  );
}

const inputClass =
  "block w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder:text-white/40 focus-visible:outline-2 focus-visible:outline-amber-300 aria-[invalid=true]:border-rose-400";

/** A labelled single input with its error message underneath. */
function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="mt-1 text-sm text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

/** A group of related inputs (checkboxes, radios) with one error message. */
function Fieldset({
  legend,
  name,
  error,
  children,
}: {
  legend: string;
  name: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      {children}
      {error && (
        <p id={`${name}-error`} className="mt-1 text-sm text-rose-300">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** A checkbox or radio styled as a pill. */
function Choice({
  type,
  name,
  label,
  checked,
  disabled,
  onChange,
}: {
  type: "checkbox" | "radio";
  name?: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber-300 ${
        checked
          ? "border-amber-300/60 bg-amber-300/15 text-amber-100"
          : "border-white/15 bg-white/5 text-white/85 hover:bg-white/10"
      } ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="accent-amber-300"
      />
      {label}
    </label>
  );
}
