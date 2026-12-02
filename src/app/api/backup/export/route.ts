import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/services/auth.service";
import {
  generateCompleteBackup,
  generateCsvExport,
  generateZipBackup,
} from "@/lib/services/backup.service";
import { exportQuerySchema } from "@/lib/validations/backup";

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
    const parsed = exportQuerySchema.safeParse({
      format: searchParams.get("format") ?? "json",
      modules: searchParams.get("modules") ?? undefined,
      csvModule: searchParams.get("csvModule") ?? undefined,
      includeAttachments: searchParams.get("includeAttachments") ?? "false",
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid export query parameters",
        },
        { status: 400 }
      );
    }

    const { format, modules, csvModule, includeAttachments } = parsed.data;
    const dateSlug = new Date().toISOString().slice(0, 10);

    if (format === "csv") {
      if (!csvModule) {
        return NextResponse.json(
          { error: "csvModule is required when format=csv" },
          { status: 400 }
        );
      }

      const result = await generateCsvExport(user, csvModule);
      return new NextResponse(result.csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${result.filename}"`,
          "Cache-Control": "no-store",
          "X-Backup-Incomplete": String(result.incomplete),
          "X-Backup-Row-Count": String(result.rowCount),
          "X-Backup-Warnings": encodeURIComponent(JSON.stringify(result.warnings)),
        },
      });
    }

    if (format === "zip") {
      const { archive, filename, meta } = await generateZipBackup(
        user,
        modules,
        includeAttachments
      );

      return new NextResponse(Buffer.from(archive), {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
          "X-Backup-Incomplete": String(meta.incomplete),
          "X-Backup-Exported-At": meta.exportedAt,
          "X-Backup-Warnings": encodeURIComponent(JSON.stringify(meta.warnings)),
          "X-Backup-Attachment-Summary": encodeURIComponent(
            JSON.stringify(meta.attachmentSummary ?? null)
          ),
        },
      });
    }

    // Default: Complete JSON backup
    const payload = await generateCompleteBackup(user, modules);
    const jsonText = JSON.stringify(payload, null, 2);
    const filename = `personal-growth-os-backup-${dateSlug}.json`;

    return new NextResponse(jsonText, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Backup-Incomplete": String(payload.meta.incomplete),
        "X-Backup-Exported-At": payload.meta.exportedAt,
        "X-Backup-Warnings": encodeURIComponent(
          JSON.stringify(payload.meta.warnings)
        ),
      },
    });
  } catch (error) {
    console.error("[api/backup/export] Export failed:", error);
    return NextResponse.json(
      { error: "Failed to generate backup export. Please try again." },
      { status: 500 }
    );
  }
}
