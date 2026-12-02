import { NextResponse, type NextRequest } from "next/server";
import { getAnalyticsDashboardSeed } from "@/lib/services/analytics.service";
import { getCurrentUser } from "@/lib/services/auth.service";
import { resolveUserProfileSummary } from "@/lib/services/profile.service";
import { getLocalDateInTimezone } from "@/lib/utils/date";
import { analyticsQuerySchema } from "@/lib/validations/analytics";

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
    const parsed = analyticsQuerySchema.safeParse({
      preset: searchParams.get("preset") ?? "30d",
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid analytics date filter",
        },
        { status: 400 }
      );
    }

    const profile = await resolveUserProfileSummary(user);
    const todayDate = getLocalDateInTimezone(profile.timezone);

    const payload = await getAnalyticsDashboardSeed(
      user.id,
      todayDate,
      profile.timezone,
      {
        preset: parsed.data.preset,
        from: parsed.data.from,
        to: parsed.data.to,
      }
    );

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error("[api/analytics] Failed to load analytics:", error);
    return NextResponse.json(
      { error: "Failed to load analytics data. Please try again." },
      { status: 500 }
    );
  }
}
