import { buildReport } from "@/db/queries/reports";
import { toCsv } from "@/lib/csv";
import { getCurrentUser } from "@/lib/session";
import { firstError, reportQuerySchema } from "@/lib/validation";

// GET /api/admin/reports?type=TYPE&start=YYYY-MM-DD&end=YYYY-MM-DD
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return Response.json({ message: "Not allowed." }, { status: 403 });

  const query = reportQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return Response.json({ message: firstError(query.error) }, { status: 400 });
  const { type, start, end } = query.data;

  const report = await buildReport(type, start, end);
  // The byte order mark makes Excel read the file as UTF-8
  return new Response(`\uFEFF${toCsv(report.fields, report.rows)}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${report.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
