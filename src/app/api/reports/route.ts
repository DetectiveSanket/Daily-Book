import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/services/auth.service";
import { resolveUserProfileSummary } from "@/lib/services/profile.service";
import { getReportsPayload } from "@/lib/services/reports.service";
import { getLocalDateInTimezone } from "@/lib/utils/date";
import { reportQuerySchema } from "@/lib/validations/reports";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { searchParams } = request.nextUrl;
    const parsed = reportQuerySchema.safeParse({
      type: searchParams.get("type") ?? "daily",
      date: searchParams.get("date") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid report query parameters",
        },
        { status: 400 }
      );
    }

    const profile = await resolveUserProfileSummary(user);
    const todayDate = getLocalDateInTimezone(profile.timezone);

    const payload = await getReportsPayload(
      user.id,
      todayDate,
      profile.timezone,
      {
        type: parsed.data.type,
        date: parsed.data.date,
      }
    );

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error("[api/reports] Failed to load report:", error);
    return NextResponse.json(
      { error: "Failed to load report data. Please try again." },
      { status: 500 }
    );
  }
}
