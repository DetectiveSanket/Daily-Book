import Link from "next/link";
import { BookOpenCheck } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background px-4 py-8 sm:px-6">
      <header className="mx-auto w-full max-w-md flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-foreground font-semibold tracking-tight"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <BookOpenCheck className="h-5 w-5" />
          </span>
          <span className="text-base">Personal Growth OS</span>
        </Link>
      </header>

      <main className="mx-auto w-full max-w-md my-auto py-8">
        {!configured && (
          <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-700 dark:text-amber-300">
            <p className="font-medium">Supabase is not configured yet</p>
            <p className="mt-1 opacity-90">
              Copy <code className="font-mono">.env.example</code> to{" "}
              <code className="font-mono">.env.local</code> and add your
              Supabase project URL and publishable key to enable authentication.
            </p>
          </div>
        )}
        {children}
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-muted-foreground">
        Plan &middot; Execute &middot; Learn &middot; Reflect &middot; Analyze &middot; Improve
      </footer>
    </div>
  );
}
