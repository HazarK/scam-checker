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
Results on 60 cases (2 Dec 2026; prices per Nebius standard tier as listed 17 Nov 2026, gpt-4o-mini list price):

| Setup | Accuracy | Scams caught | False alarms | Median latency | Cost per 1,000 checks |
|---|---|---|---|---|---|
| Rules only | 86.7% | 80% | 6.7% | 0 ms | $0 |
| Qwen3-30B-A3B-Instruct (Nebius) | 95% | 96.7% | 6.7% | 1.5 s | $0.07 |
| MiniMax-M3.1-Flash (Nebius) | 95-96.7% | 100% | 6.7-10% | 1.0-1.1 s | $0.13-0.16 |
| gpt-4o-mini (OpenAI) | 96.7% | 100% | 6.7% | 1.6 s | $0.11 |

Run with `NODE_USE_ENV_PROXY=1` behind a proxy.

## Follow-up questions (unsure results)
When a check comes out amber, or green but asks for money, the open model picks up to 3 plain yes/no questions
from a fixed list (`src/lib/followup.ts`): Do you know who sent this? Were you expecting this? Do they ask you to pay? ...
`/api/refine` checks again with the answers. Safety rules: "yes, they want money (from someone you don't know) or a code"
and "I never entered a prize draw" always mean red; answers can't turn a message with a hard warning sign green.
```
npx tsx eval/followup.ts [--images]   # 16 'it depends' messages + the 15 demo samples
```
Result (2 Dec 2026, MiniMax on Nebius): 'it depends' set 13/16 -> 16/16 correct (2 amber became red, 1 missed scam caught);
demo samples 15/15 before and after (none came out amber, so no questions were asked). The 'it depends' set is small and
hand-written, and one prompt line was added after a first run, so treat it as a demo check, not a benchmark.

## Needed network hosts
api.tokenfactory.nebius.com, api.openai.com, <project>.supabase.co, rdap.org (+ registries it redirects to), vercel.com.
