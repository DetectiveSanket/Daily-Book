import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hasVerifiedSession } from "@/lib/services/auth.service";

async function RootRedirect(): Promise<never> {
  await connection();
  const isAuthenticated = await hasVerifiedSession();
  if (isAuthenticated) {
    redirect("/home");
  }
  redirect("/login");
}

export default function RootPage() {
  return (
    <Suspense fallback={null}>
      <RootRedirect />
    </Suspense>
  );
}
