import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/services/auth.service";
import { previewBackupRestore } from "@/lib/services/backup.service";
import { backupPayloadSchema } from "@/lib/validations/backup";
import type { CompleteBackupPayload } from "@/types/backup";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON file. Please upload a valid backup JSON file." },
        { status: 400 }
      );
    }

    const parsed = backupPayloadSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message ?? "Invalid backup file structure.",
          issues: parsed.error.issues.slice(0, 5).map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 }
      );
    }

    const preview = await previewBackupRestore(
      user.id,
      parsed.data as CompleteBackupPayload
    );

    return NextResponse.json(preview, { status: 200 });
  } catch (error) {
    console.error("[api/backup/preview] Preview failed:", error);
    return NextResponse.json(
      { error: "Failed to validate backup file. Please try again." },
      { status: 500 }
    );
  }
}
