import { handleSchedule } from "@vercel/schedules";
import { runDaily } from "@/lib/daily";

export const maxDuration = 300;

// Private: vercel.json makes this a schedule target, which only Vercel's
// scheduler can call. It has no public address.
export const POST = handleSchedule(async () => {
  await runDaily();
});
