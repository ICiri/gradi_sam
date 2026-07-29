// Right-to-erasure worker. Run manually or from cron:
//   npm run privacy:anonymize            (default 30 day grace period)
//   npm run privacy:anonymize -- --grace-days=0   (immediate, for dev/demo)
import "dotenv/config";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/db/schema";
import { anonymizeEligibleUsers } from "../src/lib/privacy/anonymize";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const graceArg = process.argv.find((a) => a.startsWith("--grace-days="));
const graceDays = graceArg ? Number(graceArg.split("=")[1]) : 30;
if (!Number.isFinite(graceDays) || graceDays < 0) {
  throw new Error(`Invalid --grace-days value: ${graceArg}`);
}

const client = postgres(url, { max: 1 });
const db = drizzle(client, { schema });

anonymizeEligibleUsers(db, { graceDays })
  .then(async (results) => {
    const done = results.filter((r) => r.outcome === "anonymized").length;
    const skipped = results.length - done;
    console.log(
      `Anonymization run: ${done} anonymized, ${skipped} skipped (active reservations), grace ${graceDays}d`,
    );
    for (const r of results) console.log(`  ${r.outcome}: ${r.userId}`);
    await client.end();
    process.exit(0);
  })
  .catch(async (e) => {
    console.error(e);
    await client.end();
    process.exit(1);
  });
