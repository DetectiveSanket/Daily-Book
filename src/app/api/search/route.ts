import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/services/auth.service";
import { searchWorkspace } from "@/lib/services/search.service";
import { searchQuerySchema } from "@/lib/validations/search";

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
    const parsed = searchQuerySchema.safeParse({
      q: searchParams.get("q") ?? "",
      module: searchParams.get("module") ?? "all",
      status: searchParams.get("status") ?? undefined,
      dateFrom: searchParams.get("dateFrom") ?? undefined,
      dateTo: searchParams.get("dateTo") ?? undefined,
      limit: searchParams.get("limit") ?? 10,
      offset: searchParams.get("offset") ?? 0,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid search parameters",
        },
        { status: 400 }
      );
    }

    const response = await searchWorkspace(user.id, {
      query: parsed.data.q,
      module: parsed.data.module,
      status: parsed.data.status,
      dateFrom: parsed.data.dateFrom,
      dateTo: parsed.data.dateTo,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error("[api/search] Search failed:", error);
    return NextResponse.json(
      { error: "Failed to execute search. Please try again." },
      { status: 500 }
    );
  }
}
