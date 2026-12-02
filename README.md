# CheckFirst (working name)

Scam checker for older adults. Paste a message or link, or answer 6 yes/no questions during a phone call,
and get a Low / Medium / High rating, up to 3 plain reasons, and what to do now. Read-aloud and "send to my family" built in.

## How it decides
1. **Hard checks (no AI)** in `src/lib/signals.ts`: lookalike brands, risky endings, shorteners, IP links,
   domain age (RDAP), page asks for card/password, redirects, scam tactics in the text (EN + DE).
2. **Open model on Nebius Token Factory** (`src/lib/llm.ts`) weighs text + facts, returns JSON.
3. **Guardrail** (`src/lib/rules.ts` `ratingFloor`): hard facts can raise the rating, never lower it.
   If the model fails, the rules verdict is shown.
4. **URL database** (`src/lib/db.ts`, Supabase): site address, rating, reasons, last-reviewed date. Cache for 7 days.
   Never stores pasted messages; query strings are dropped. Personal data is masked before any model call (`src/lib/mask.ts`).

## Run
```
cp .env.example .env.local   # fill in keys
npm install && npm run dev
```
Supabase: run `supabase/schema.sql` in the SQL editor once.

## Eval (measurable model advantage)
`eval/dataset.json`: 60 hand-written cases (30 scam, 30 normal, EN + DE) modelled on common scam patterns.
```
npx tsx eval/run.ts                 # all configured setups
npx tsx eval/run.ts --only rules    # baseline only
```
Writes `eval/results.json`, shown at `/results`. Setups: rules only, small open model, large open model, OpenAI.
Prices per 1M tokens are env-configurable in `src/lib/llm.ts`; check them against the providers' pricing pages before the pitch.
Rules-only baseline currently: 86.7% accuracy, 80% scams caught, 6.7% false alarms.

## Needed network hosts
api.tokenfactory.nebius.com, api.openai.com, <project>.supabase.co, rdap.org (+ registries it redirects to), vercel.com.
