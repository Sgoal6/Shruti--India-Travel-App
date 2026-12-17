# India Trip Planner: AI Developers Workshop starter

The starter app for the [AI Developers Workshop](https://shashankbl.github.io/ai_developer_workshop/). Over two days you'll turn this "Coming soon" page into a multi-agent trip planner for India, one milestone at a time.

> **Think of it like a restaurant opening its doors with a "Coming soon" sign.** Nothing is on the menu yet, but the kitchen, the address and the front door all work. Every feature you build later is just a change to a place that already exists: push, and it's live.

**Milestone M0 (this repo):** get the app running on your laptop and live on a public `.vercel.app` link. No AI features yet.

---

## Before you start

You need the tools from the workshop **Setup Guide**:

| Tool | Check it works |
| --- | --- |
| Node.js 20.9 or newer (current LTS recommended) | `node -v` in a terminal |
| GitHub Desktop, signed in to your GitHub account | Open it |
| VS Code | Open it |
| A Vercel account (Hobby, free), signed in with GitHub | [vercel.com](https://vercel.com) |
| A Gemini API key from Google AI Studio | Keep it somewhere private; **never** paste it in the chat |

## Get started: nine steps, about 16 minutes

```mermaid
flowchart LR
  A["📥 Clone"] --> B["🔑 .env.local"]
  B --> C["💻 npm install<br/>npm run dev"]
  C --> D["👀 localhost:3000"]
  D --> E["☁️ Publish to<br/>your GitHub"]
  E --> F["▲ Import into Vercel<br/>+ add key"]
  F --> G["🚀 your-name.vercel.app"]
```

### On your laptop

1. **Clone the repo.** In GitHub Desktop: **File → Clone repository → URL**. Paste the link from the workshop chat and click **Clone**.
2. **Open the folder in VS Code.** In GitHub Desktop: **Repository → Open in Visual Studio Code**.
3. **Add your API key.** In VS Code, copy `.env.example` and name the copy `.env.local`. Open `.env.local` and paste your Gemini key right after the `=`, with no spaces or quotes:
   ```
   GOOGLE_GENERATIVE_AI_API_KEY=your-key-here
   ```
   > On Windows, make sure the file is really called `.env.local` and not `.env.local.txt`.
4. **Install and start.** Open VS Code's terminal (**Terminal → New Terminal**) and run:
   ```bash
   npm install
   ```
   ```bash
   npm run dev
   ```
5. **See it.** Open [http://localhost:3000](http://localhost:3000). You should see **India Trip Planner** with a **Plan your trip** form.
   Open [http://localhost:3000/api/health](http://localhost:3000/api/health). `"ok": true` means your key works.

### Put it online

6. **Publish to your GitHub.** In GitHub Desktop, click **Publish repository**. Keep **Keep this code private** checked if you like; either works.
   Check the **Changes** tab first: `.env.local` must **not** be listed.
7. **Import into Vercel.** On [vercel.com](https://vercel.com): **Add New → Project**, find your repo, and click **Import**. Leave the framework preset as **Next.js** and the root directory as is.
8. **Add your key to Vercel.** Before deploying, open **Environment Variables** and add:
   - Name: `GOOGLE_GENERATIVE_AI_API_KEY`
   - Value: your Gemini key
9. **Deploy.** Click **Deploy**, wait about a minute, then open your `<name>.vercel.app` link. Try it on your phone too, and post the link in the cohort chat 🎉

From now on, every push to `main` redeploys automatically.

### You're done with M0 when

- [ ] `npm run dev` serves the starter page with no errors in the terminal
- [ ] The project is in **your own** GitHub repo, and `.env.local` is **not** in it
- [ ] Your `.vercel.app` link loads the same page from a phone or another browser
- [ ] `GOOGLE_GENERATIVE_AI_API_KEY` is set in Vercel → Settings → Environment Variables
- [ ] `/api/health` shows `"ok": true` on your live link
- [ ] You posted your live link in the cohort chat

---

## Keeping your key safe 🔐

> **Analogy:** the API key is the key to the restaurant's pantry. The kitchen (the server) holds it. Diners (the browser) never see it; they only get the dishes.

```mermaid
flowchart LR
  subgraph Browser["🌐 Visitor's browser (public)"]
    P["Page"]
  end
  subgraph Server["🔒 Server: your laptop or Vercel"]
    R["app/api/**<br/>route handlers"]
    K[("GOOGLE_GENERATIVE_AI_API_KEY")]
  end
  G["✨ Gemini"]
  P -- "fetch /api/..." --> R
  K -. read only here .-> R
  R -- "key sent here" --> G
```

- The key lives in exactly **two** places: `.env.local` on your laptop and Vercel's environment variables.
- Only server code (`app/api/**`) reads it. Never use it in a `"use client"` component.
- **Never** prefix a secret with `NEXT_PUBLIC_`: anything with that prefix is sent to every visitor's browser.
- Never paste the key into the chat or show it while screen-sharing. If it leaks, delete it in Google AI Studio and create a new one.

---

## Folder tour

```
ai-app-starter/
├── app/
│   ├── page.tsx              # The home page: trip form, changelog
│   ├── layout.tsx            # Shared HTML shell, fonts and page title
│   ├── globals.css           # Tailwind CSS setup and colours
│   └── api/
│       ├── health/route.ts   # GET /api/health: checks your Gemini key (server only)
│       ├── plan/route.ts     # POST /api/plan: asks Gemini for a trip plan (server only)
│       ├── rates/route.ts    # GET /api/rates: exchange rate for the budget table (no AI)
│       └── chat/route.ts     # POST /api/chat: streams answers about the plan (server only)
├── components/
│   ├── trip-form.tsx         # The trip form (runs in the browser)
│   ├── place-search.tsx      # Search box with suggestions for picking places
│   ├── trip-plan.tsx         # Shows the day-by-day plan and budget
│   ├── budget-currency.tsx   # Budget table with the "Show costs also in" menu
│   ├── trip-chat.tsx         # Chat under the plan for follow-up questions
│   ├── weather-button.tsx    # "Share weather of the selected location" button
│   └── photo-background.tsx  # Fading photos of India behind the page
├── lib/
│   ├── agents/               # The planner's specialists (server only):
│   │   ├── season.ts         #   weather advice and packing for the month
│   │   ├── logistics.ts      #   route, nights and journeys (times added from data)
│   │   ├── budget.ts         #   ₹ cost ranges, ways to save, and the total
│   │   ├── culture.ts        #   food, sights and customs
│   │   ├── composer.ts       #   puts the four together into one itinerary
│   │   └── shared.ts         #   trip details, data rows and the Gemini helper
│   ├── model.ts              # GEMINI_MODEL: the one place the model ID lives
│   ├── backgrounds.ts        # Background photos and their credits
│   ├── currency.ts           # The Frankfurter exchange-rate call (server only)
│   ├── currencies.ts         # The budget menu's currencies
│   ├── chat-tools.ts         # Look-ups the chat can use: travel time, weather, currency (server only)
│   ├── gemini-errors.ts      # Friendly messages for key and model problems
│   ├── months.ts             # Jan–Dec, shared by the form, the API and the data
│   ├── prompts.ts            # The chat's instructions to Gemini (server only)
│   ├── trip-data.ts          # Reads and checks data/*.json; works out travel times (server only)
│   └── trip-schema.ts        # Zod rules for the trip form, the AI's plan and the chat
├── data/                     # Places, climate regions, travel times (see data/README.md)
├── docs/
│   ├── spec-template.md      # One-page spec: copy it for every new feature
│   ├── specs/                # Your specs live here (README.md explains how)
│   └── critic-checklist.md   # Review every change against this
├── public/                   # Static files served as-is
│   └── backgrounds/          # The background photos (see "Background photos" below)
├── CLAUDE.md                 # Project rules for AI coding assistants…
├── AGENTS.md                 # …the same rules for Codex, Cursor and others…
├── GEMINI.md                 # …and for Gemini CLI
├── .env.example              # Template for .env.local (no real key in it)
└── package.json              # Scripts and dependencies
```

**Already installed for later milestones:** the [Vercel AI SDK](https://ai-sdk.dev) (`ai`, `@ai-sdk/google`, and `@ai-sdk/react` for the chat) for model calls, and [Zod](https://zod.dev) for checking that data has the shape we expect.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the dev server at `localhost:3000` and reloads as you edit |
| `npm run build` | Builds the production version (what Vercel runs). Works without a key |
| `npm run start` | Serves the production build locally (after `npm run build`) |
| `npm run lint` | Checks the code for common mistakes |

## Checking the Gemini connection

Open **`/api/health`** in the browser to see a JSON report. It makes one tiny call to the model in `lib/model.ts` (`gemini-3.5-flash-lite`).

| What you see | Meaning |
| --- | --- |
| `"ok": true` | Key works 🎉 |
| "... is not set" | No key found. Check `.env.local` (then restart `npm run dev`) or Vercel's env variables (then redeploy) |
| "Gemini rejected the API key" | Key is wrong or was deleted. Paste it again from Google AI Studio |
| "Gemini doesn't recognise the model" | The model ID in `lib/model.ts` is wrong or retired |
| "rate limit or quota reached" | Too many calls. Wait a minute |

> Each trip plan (5 Gemini calls: four specialists and the composer), each chat question and each visit to `/api/health` is a real Gemini call that counts against your quota, so don't share your link with a crowd until you add limits. The weather button makes no AI call.

## Background photos (M2)

The home page fades between 4 photos of India: houseboats and coconut palms on the Kerala backwaters, the Taj Mahal, fishing boats on Poovar beach, and the Red Fort. With "reduce motion" turned on, it shows the first photo only.

- All 4 come from [Wikimedia Commons](https://commons.wikimedia.org) under free licences (CC BY, CC BY-SA, Free Art License). These licences require crediting the photographer, the licence and the source, so the credits are shown at the bottom of the page.
- **To swap a photo:** find one on Wikimedia Commons with a free licence, download a ~1600 px wide copy into `public/backgrounds/`, and update its entry (file, size, description, photographer, licence, link) in `lib/backgrounds.ts`. The credits update automatically.
- Don't use photos from Google Images or other sites unless you know you're allowed to: most photos online are copyrighted.

## How the trip planner works (M1, M4, M5)

Fill in the form and press **🧭 Plan my trip**. The browser checks the form first, then sends it to your own server. Your browser never sees the key.

Since M4, four specialist **agents** in `lib/agents/` work on the plan at the same time, each a separate Gemini call that returns a typed, Zod-checked object. A **composer** then puts their advice together into one itinerary.

```mermaid
flowchart TD
  B["🌐 Browser: trip form"] -->|POST /api/plan| S["🔒 Server: check the form (Zod), look up data/*.json"]
  S --> SE["🌤️ Season: weather advice, packing"]
  S --> LO["🧭 Logistics: route, nights, journeys"]
  S --> BU["💰 Budget: ₹ ranges, ways to save"]
  S --> CU["🍛 Culture: food, sights, customs"]
  SE & LO & BU & CU -->|Promise.all| C["✍️ Composer: one day-by-day itinerary"]
  C --> F["🔒 Code: travel times from data, budget total, fits / tight / over"]
  F -->|"{ plan, budget }"| B
```

- **If a specialist fails** (an error, an odd reply, or more than 20 seconds), the plan still comes back: the composer does that part itself, and the first tip says which part is simpler this time. Only if the composer fails do you see an error and a "try again" message.
- **The composer can't change the route or the budget:** code copies the logistics agent's journeys and the budget agent's items into the plan.
- **Timing:** the specialists run together (up to 20 s each), then the composer (up to 38 s), within Vercel's 60-second limit.
- **No limit on days or places (M5).** Type any number of days and pick as many places as you like. A plan is always 5 Gemini calls, however long the trip. Very long trips (roughly 150 days or more) can be too much for one reply; then you see a friendly "try again, or plan fewer days" message. To keep the prompts short, each place lists journeys to its 5 nearest places in the trip, plus the start city.
- **✈️ Flights (M5):** pick **Flights for long journeys** under "Getting around". The planner then flies the long journeys and goes by road or train for short hops; a place without an airport is reached from a nearby one (for example Alleppey → Kochi by car, then Kochi → Goa by flight). Flights are only possible between two places that both have an airport and are at least 300 km apart. Flight times are worked out from distance plus about 3 hours for getting to the airport, check-in and getting out, and shown as "door to door (estimated from distance)". Flights are their own item in the budget. No real schedules or fares: times and costs are estimates.

- **Places:** type in the search boxes to pick from 187 cities and tourist places across India. Other names work too (Cochin, Bangalore, Trichy). Places that aren't in the list can't be picked.
- **Travel times never come from the AI.** Gemini only chooses each journey (from, to, mode: train, bus, car or flight); code then adds the time from `data/india-travel-times.json` ("from timetable data") or estimates it from the distance ("estimated from distance"). If neither works, the plan says "check locally".
- **Seasons and weather** come from the place's climate region in `data/india-climate-regions.json`.
- **Costs** are AI estimates from the budget agent, shown as ranges and labelled "Estimates". The total and the fits / tight / over verdict are worked out in code.
- **Festivals** are named without dates and always say "check dates locally".
- **💱 Budget in your currency:** under the budget table, pick a currency in **Show costs also in** (US dollars, euros, British pounds, Australian, Canadian or Singapore dollars, Swiss francs or Japanese yen). Every item, the total and your budget then also show in that currency, rounded to whole numbers. The rate comes from `GET /api/rates`, which asks the free [Frankfurter API](https://frankfurter.dev) for the European Central Bank reference rate (updated once each working day, cached for an hour, no key). Code does the converting, not the AI, so switching currency makes no Gemini call. The amounts are labelled as estimates with the rate date, because banks, cards and exchange counters charge more. If the rate service is down, a short message appears and the rupee budget stays as it is.
- **🌤️ Share weather of the selected location** shows typical weather for the chosen places and month, from the climate regions. It's not a live forecast.
- **To add a place or fix a travel time,** see [`data/README.md`](data/README.md).

## Asking about your trip (M3)

Under each plan there's a chat box. Pick a suggested question or type your own, and the answer appears word by word. Press **Stop** to cut an answer short.

```mermaid
sequenceDiagram
  participant B as 🌐 Browser (chat)
  participant S as 🔒 /api/chat (server)
  participant D as 📄 data/*.json
  participant G as ✨ Gemini
  B->>S: POST /api/chat (messages + trip + plan)
  S->>S: Check sizes and shapes (Zod)
  S->>G: Instructions from lib/prompts.ts + trip + chat + API key
  G->>S: "Look up a travel time / the weather"
  S->>D: Look it up
  S-->>G: The answer from the data
  G-->>B: Answer, streamed word by word
```

- **It knows your trip.** The trip details and the plan go with every question, so answers use your places, days, travellers, month, budget and food preference. Follow-up questions remember the earlier ones in the same chat.
- **Times and weather still come from the data.** When you ask about a journey that isn't in the plan, Gemini asks the app (`lib/chat-tools.ts`), which answers from `data/*.json` and says "from timetable data" or "estimated from distance". If the data doesn't have it, the answer says "check locally".
- **Currency conversions come from live rates.** Ask "what's our budget in US dollars?" and Gemini asks the app's `convertCurrency` tool, which gets the latest European Central Bank rate from the free [Frankfurter API](https://frankfurter.dev) (no key needed). Answers are rounded to whole numbers, give the date of the rate, and are labelled as estimates, because banks, cards and exchange counters charge more. Only the amount and currency codes are sent, never anything about you or your trip. Frankfurter covers about 30 currencies; for others (such as Sri Lankan rupees or UAE dirhams) the chat says it can't convert. If the service is down, the chat says it couldn't get a rate and doesn't guess.
- **It can't change your plan.** It can suggest changes; to apply them, edit the form and plan again. A new plan starts a fresh chat.
- **Limits:** up to 10 questions per chat (20 messages) and 1,000 characters per question. Answers are short, plain text.
- The chat isn't saved: reloading the page clears it.

## Working with AI coding assistants

`CLAUDE.md`, `AGENTS.md` and `GEMINI.md` hold the **same** project rules (stack, security, conventions). Your assistant reads them automatically, so it knows to keep the key server-side, use `lib/model.ts`, and so on. If you change a rule, change it in all three files.

> `next dev` adds a managed Next.js block to the end of `AGENTS.md`. That's expected; commit it with your work.

### Spec first, then code

Every feature starts as a one-page spec. You write what you want and how you'll know it's done; your assistant drafts the plan and waits for your approval before coding.

```mermaid
flowchart LR
  A["✍️ You write<br/>Why · Done when · Not now"] --> B["🤖 AI drafts<br/>Plan · Tasks"]
  B --> C{"👀 You approve?"}
  C -- "change it" --> B
  C -- "yes" --> D["🛠️ AI builds"]
  D --> E["✅ Check"]
  E --> F["🚀 Push"]
```

1. Copy `docs/spec-template.md` to `docs/specs/<milestone>-<feature>.md` and fill in the top half.
2. Ask your assistant: *"Read docs/specs/&lt;name&gt;.md. Fill in Plan and Tasks only, then stop and wait for my approval."*
3. Review, approve, and let it build one task at a time.
4. Check it against the spec and `docs/critic-checklist.md`.
5. Add an entry to the `changelog` list at the top of `app/page.tsx`, then push. It's live.

Step-by-step guide with an example: [`docs/specs/README.md`](docs/specs/README.md).

---

## Common problems and fixes

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `npm: command not found` | Node.js not installed, or the terminal was open during install | Reopen the terminal; otherwise redo Setup Guide Step 3 |
| `npm install` fails with network or permission errors | Corporate proxy or VPN | Turn off the VPN, or ask for a volunteer breakout room |
| Port 3000 already in use | Another dev server is running | Stop it with Ctrl+C, or open the port Next.js suggests |
| `.env.local` shows up in GitHub Desktop's changes | `.gitignore` missing, or file misnamed (e.g. `.env.local.txt` on Windows) | Rename the file; confirm `.gitignore` lists `.env*.local` |
| `/api/health` says the key is not set, but it's in `.env.local` | Dev server started before the file was saved | Stop with Ctrl+C and run `npm run dev` again |
| `/api/health` works locally but not on Vercel | Key not added in Vercel, or added after the deploy | Add it in Vercel → Settings → Environment Variables, then **Redeploy** |
| Vercel build fails | Wrong root directory or framework preset | Root is the repo root; preset is **Next.js** |
| Vercel can't see the repo | GitHub access not granted to Vercel | Vercel → Add GitHub account → allow the repo |
| More than 10 minutes behind | Any of the above | Check out the `cp-0-deployed` branch, then publish and deploy from there |

## License

[MIT](LICENSE)
