# CheckFirst (working name)

Scam checker for older adults. Paste a message or link, or answer 6 yes/no questions during a phone call,
and get a Low / Medium / High rating, up to 3 plain reasons, and what to do now. Read-aloud and "send to my family" built in.

**Try it:** https://scam-checker-log3.vercel.app/

Built solo in one day at the Accel AI Innovate hackathon, 2 December 2026.

## Limits
- This is a prototype and it can be wrong. A rating is a prompt to pause and check, not a guarantee.
- The 127 eval cases were written by hand by the same person who tuned the rules and prompts,
  so the scores are optimistic. Real messages are messier. Next step: test on real reported
  scams and real everyday messages.
- The rules and prompts are public, so a determined scammer could write messages that avoid them.
- The phone-call helper only knows the person's yes/no answers. It cannot hear the call.
- English and German only.

## How it decides
1. **Hard checks (no AI)** in `src/lib/signals.ts`: lookalike brands, risky endings, shorteners, IP links,
   domain age (RDAP), page asks for card/password, redirects, scam tactics in the text (EN + DE).
2. **Open model on Nebius Token Factory** (`src/lib/llm.ts`) weighs text + facts, returns JSON.
   **Skipped when the rules alone already rate a message "high"** (`src/lib/analyze.ts`): in the eval all 55 such cases were
   real scams, and the model rated one of them only "medium". On the eval this skips 32 of 127 AI calls and cuts the cost per
   1,000 checks from $0.215 to $0.158, with no loss in accuracy (simulated from the saved eval results). German messages still
   go to the model, because the rules' reasons are in English only. Turn off with `SKIP_AI_WHEN_RULES_HIGH=false`.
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

## Cost guardrails
Every AI call costs money, and the site is public, so `src/lib/limits.ts` caps AI use:
- **Per person:** 30 units an hour (about 15 message checks). People are told apart by a salted hash of their IP address; the address itself is never stored.
- **Whole site:** 1,000 units a day (about 500 message checks; at the eval's measured $0.22 per 1,000 checks that is roughly $0.10–0.20 a day).
- Units roughly match AI calls: a message check counts 2, a picture 4, a phone-call check or follow-up answer 1.
- When a limit is hit, the check still answers with the **rules-only verdict** (92% accurate in the eval, no AI, no cost) and says so. Picture checks need the AI, so they ask the person to paste the text instead.

Change the limits with `AI_LIMIT_PER_PERSON_PER_HOUR` and `AI_DAILY_CAP` (0 turns one off). Counts live in Supabase
(`usage_counters`, `bump_usage` in `supabase/schema.sql`) so they hold across server instances; without Supabase a per-instance
counter is used. `/api/health` shows today's usage against the cap.

## Eval (measurable model advantage)
`eval/dataset.json`: 127 hand-written cases (70 scam, 57 normal, EN + DE) modelled on common scam patterns, including the 15 demo samples.
```
npx tsx eval/run.ts                 # all configured setups
npx tsx eval/run.ts --only rules    # baseline only
```
Writes `eval/results.json`, shown at `/results`. Setups: rules only, small open model, large open model, OpenAI current, OpenAI deprecated.
Prices per 1M tokens are env-configurable in `src/lib/llm.ts`.
Results on 127 cases (2 Dec 2026; Nebius and OpenAI list prices checked 2 Dec 2026):

| Setup | Accuracy | Scams caught | False alarms | Median latency | Cost per 1,000 checks |
|---|---|---|---|---|---|
| Rules only | 92.1% | 85.7% | 0% | 0 s | $0 |
| Qwen3-30B-A3B-Instruct (Nebius) | 99.2% | 98.6% | 0% | 1.7 s | $0.12 |
| MiniMax-M3.1-Flash (Nebius) | 100% | 100% | 0% | 1.1 s | $0.22 |
| gpt-5.4-mini (OpenAI, current) | 99.2% | 98.6% | 0% | 1.4 s | $1.07 |
| gpt-4o-mini (OpenAI, deprecated) | 99.2% | 98.6% | 0% | 1.6 s | $0.16 |

Run with `NODE_USE_ENV_PROXY=1` behind a proxy.

## Follow-up questions (unsure results)
When a check comes out amber, or green but asks for money, the small open model (Qwen, about 35% cheaper for this call)
picks up to 3 plain yes/no questions from a fixed list (`src/lib/followup.ts`): Do you know who sent this? Were you expecting
this? Do they ask you to pay? ... If it is slow or fails, simple keyword rules pick them instead.
`/api/refine` checks again with the answers, using the main model, because that step decides the rating.
Set `FOLLOWUP_PICKER_PROVIDER=nebius-large` to pick questions with the main model again. Safety rules: "yes, they want money (from someone you don't know) or a code"
and "I never entered a prize draw" always mean red; answers can't turn a message with a hard warning sign green.
```
npx tsx eval/followup.ts [--images]   # 16 'it depends' messages + the 15 demo samples
```
Result (2 Dec 2026, MiniMax on Nebius): 'it depends' set 13/16 -> 16/16 correct (2 amber became red, 1 missed scam caught);
demo samples 15/15 before and after (none came out amber, so no questions were asked). The 'it depends' set is small and
hand-written, and one prompt line was added after a first run, so treat it as a demo check, not a benchmark.

## Needed network hosts
api.tokenfactory.nebius.com, api.openai.com, <project>.supabase.co, rdap.org (+ registries it redirects to), vercel.com.
