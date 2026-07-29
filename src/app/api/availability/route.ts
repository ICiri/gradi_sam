/**
 * Public availability endpoint. Returns only busy windows and the working hour
 * rules, never who booked them: no names, no reservation ids, no prices.
 *
 * GET /api/availability?equipmentId=eq-mini-bager&from=<ISO>&to=<ISO>
 *   -> { busy: [{ start: ISO, end: ISO }], rules: [...], from, to, clamped }
 *
 * Busy windows already have the availability rule buffer applied on both sides,
 * so the calendar can grey out dead time without knowing about buffers.
 *
 * BACKWARD COMPATIBILITY: fields are only ever added here, never renamed. A
 * client that only reads `busy` keeps working.
 */
import { z } from "zod";
import { getBusyRanges, MAX_WINDOW_MS } from "@/lib/booking/availability";
import { loadRulesForEquipment } from "@/lib/booking/rules";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  equipmentId: z.string().min(1).max(128),
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
});

function bad(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const parsed = querySchema.safeParse({
    equipmentId: searchParams.get("equipmentId") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  });

  if (!parsed.success) {
    return bad("Neispravni parametri: potrebni su equipmentId, from i to (ISO 8601).");
  }

  const from = new Date(parsed.data.from);
  const requestedTo = new Date(parsed.data.to);

  if (requestedTo.getTime() <= from.getTime()) {
    return bad("Parametar to mora biti nakon from.");
  }

  // Clamp the window so nobody can ask for a decade of history in one call.
  const clamped = requestedTo.getTime() - from.getTime() > MAX_WINDOW_MS;
  const to = clamped ? new Date(from.getTime() + MAX_WINDOW_MS) : requestedTo;

  try {
    // Load the rules once and hand them to getBusyRanges so it does not repeat
    // the query while applying buffers.
    const rules = await loadRulesForEquipment(parsed.data.equipmentId);
    const busy = await getBusyRanges(parsed.data.equipmentId, from, to, undefined, rules);

    return Response.json(
      {
        busy: busy.map((range) => ({
          start: range.startAt.toISOString(),
          end: range.endAt.toISOString(),
        })),
        rules: rules.map((rule) => ({
          weekday: rule.weekday,
          opensAt: rule.opensAt,
          closesAt: rule.closesAt,
          minDurationMinutes: rule.minDurationMinutes,
          maxDurationMinutes: rule.maxDurationMinutes,
          bufferMinutes: rule.bufferMinutes,
        })),
        from: from.toISOString(),
        to: to.toISOString(),
        clamped,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("GET /api/availability failed", error);
    return Response.json({ error: "Greška pri čitanju dostupnosti." }, { status: 500 });
  }
}
