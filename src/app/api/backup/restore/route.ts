import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/services/auth.service";
import { executeBackupRestore } from "@/lib/services/backup.service";
import { restoreRequestSchema } from "@/lib/validations/backup";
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
        { error: "Invalid JSON request payload." },
        { status: 400 }
      );
    }

    const parsed = restoreRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid restore request.",
        },
        { status: 400 }
      );
    }

    const result = await executeBackupRestore(
      user,
      parsed.data.backup as CompleteBackupPayload,
      parsed.data.mode,
      parsed.data.selectedModules
    );

    revalidatePath("/", "layout");

    return NextResponse.json(result, {
      status: result.success ? 200 : 207,
    });
  } catch (error) {
    console.error("[api/backup/restore] Restore failed:", error);
    return NextResponse.json(
      { error: "Failed to restore backup. Please try again." },
      { status: 500 }
    );
  }
}
