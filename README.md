
# Wayv Technical Assignment - Matching Engine & AI Brief Generator

Hey there! 👋 Here is my submission for the Wayv Full Stack Developer technical assignment.

I really enjoyed working on this project. Instead of just writing a mathematical sorting algorithm, I tried to approach the matching engine from a **product and business logic perspective**. I also spent some extra time making sure the AI outputs are strict, reliable, and cost-efficient.

## 🛠 Tech Stack Used

- **Frontend & API:** Next.js (App Router) + React
- **API Layer:** tRPC (for end-to-end type safety)
- **Database:** Supabase (PostgreSQL)
- **AI Integration:** Vercel AI SDK + Google Gemini (via `@ai-sdk/google`) + Zod (for strict JSON schema validation)
- **Styling:** Tailwind CSS

---

## 🚀 Setup Instructions

Getting the project up and running is pretty straightforward.

**1. Install dependencies:**

```bash
npm install
```

**2. Environment Variables:**
Create a `.env.local` file in the root directory and add your keys:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_api_key
```

**3. Database Setup & Seeding:**
To make testing easier, I wrote a quick seed script. Just run this command, and it will automatically read the `creators.json` and `campaigns.json` files and insert them into your Supabase Postgres database.

```bash
node scripts/seed.js
```

*(Note: Make sure to run the SQL query provided in your Supabase SQL Editor first to create the tables if you haven't already).*

**4. Run the app:**

```bash
npm run dev
```

Open `http://localhost:3000` to see the UI.

---

## 🧠 Explanation of Scoring Logic

I distributed the 100 points based on what actually matters in a real-world influencer marketing campaign:

* **Niche (30 pts) & Audience Country (20 pts):** These are the absolute prerequisites. If a creator doesn't match the niche or the target audience country, their engagement rate doesn't matter to the brand.
* **Follower Fit / Budget (Max 15 pts) - *Tiered Logic*:** I didn't want to just give 0 points if a creator had 210k followers for a campaign that asked for max 200k. I added a **20% margin**. If they are a perfect fit, they get 15 pts. If they are slightly above/below, they get 10 pts. If they are way above the budget, they get 5 pts. This mimics real-world negotiations.
* **Engagement Rate (15 pts):** Scaled proportionally. 10% engagement or above gets the full 15 points.
* **Watch Time (10 pts):** Simple pass/fail based on the campaign minimum.
* **Hook Match (10 pts):** Checks if the creator's primary hook type matches the brand's preferred hooks.
* **Brand Safety Penalty:** Subtracts 5 points for every safety flag.

*Note: The UI includes a "Raw JSON" toggle so you can see exactly why each creator got their specific score (explainable matching logic).*

---

## 🤖 AI Brief Generator & Caching

For the AI portion, I used **Vercel AI SDK combined with Zod**. This completely solves the "Handle malformed JSON (retry/repair)" requirement. If the LLM hallucinates and breaks the JSON format, the SDK automatically catches the schema mismatch and prompts the LLM to repair it under the hood.

**Caching Strategy:**
To avoid hitting the LLM API repeatedly (and racking up costs), I implemented a Supabase caching layer.

- When you click "Generate Brief", it saves the result to an `ai_briefs` table.
- If you refresh the page, the backend automatically attaches the cached brief to the creator's list.
- I also added a **"Force Regenerate"** button in the UI, which allows the user to overwrite the cache and ask the AI for a fresh brief if they don't like the first one.

---

## ⚖️ Trade-offs and Improvements

If I had more time or was building this for a production environment, here is what I would change:

1. **Filtering vs. Scoring for Mismatches:** In a real-world scenario with 100,000+ creators, I would strictly filter out (`WHERE` clause) creators whose niche or country doesn't match, rather than calculating scores for them. However, since the provided dataset only has 50 creators, strict filtering resulted in almost empty lists for some campaigns. To populate the "Top 20" UI, I chose to keep mismatched creators in the pool but gave them 0 points for those categories.
2. **Caching Mechanism:** I used a Supabase table for caching the AI briefs. In a high-traffic production app, I would use **Redis** for faster, in-memory read/writes before falling back to Postgres.
3. **Database Types:** For the sake of time, I used `JSONB` columns in Supabase for nested objects (like `budgetRange` and `audience`). Ideally, these should be normalized into separate relational tables for better indexing and querying.
