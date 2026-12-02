import Link from "next/link";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export const dynamic = "force-static";

interface Summary {
  setup: string; label: string; model: string; cases: number; accuracy: number; scamsCaught: number;
  falseAlarms: number; medianLatencyMs: number; p90LatencyMs: number; costPer1000Usd: number; errors: number;
}

function load(): { generatedAt: string; datasetSize: number; summary: Summary[] } | null {
  const p = join(process.cwd(), "eval", "results.json");
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
}

export default function Results() {
  const data = load();
  return (
    <main className="wrap stack">
      <h1>How well does it work?</h1>
      {!data ? (
        <p className="lead">No eval results yet. Run <code>npx tsx eval/run.ts</code>.</p>
      ) : (
        <>
          <p className="lead">
            {data.datasetSize} labelled messages and links (half scams, half normal), English and German. Each setup gets the same
            automatic checks; only the deciding step differs. Run on {new Date(data.generatedAt).toLocaleString("en-GB")}.
          </p>
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Setup</th><th>Scams caught</th><th>False alarms</th><th>Accuracy</th><th>Median time</th><th>Cost / 1,000 checks</th>
                </tr>
              </thead>
              <tbody>
                {data.summary.map((s) => (
                  <tr key={s.setup}>
                    <td><strong>{s.label}</strong><br /><span className="fine">{s.model}</span></td>
                    <td>{s.scamsCaught}%</td>
                    <td>{s.falseAlarms}%</td>
                    <td>{s.accuracy}%</td>
                    <td>{s.setup === "rules" ? "instant" : `${(s.medianLatencyMs / 1000).toFixed(1)} s`}</td>
                    <td>{s.setup === "rules" ? "$0" : `$${s.costPer1000Usd.toFixed(2)}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fine">
            &ldquo;Scams caught&rdquo; counts a scam rated Medium or High. &ldquo;False alarms&rdquo; counts a normal message rated Medium or High.
            Costs use list prices per million tokens set in the app config.
          </p>
        </>
      )}
      <Link className="link" href="/">← Back to the checker</Link>
    </main>
  );
}
