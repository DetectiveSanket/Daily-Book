import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { Skeleton } from "@/components/ui/skeleton";
import { hasVerifiedSession } from "@/lib/services/auth.service";

export const metadata: Metadata = {
  title: "Forgot Password | Personal Growth OS",
};

async function ForgotPasswordContent() {
  const isAuthenticated = await hasVerifiedSession();
  if (isAuthenticated) {
    redirect("/home");
  }

  return <ForgotPasswordForm />;
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[280px] w-full rounded-xl" />}>
      <ForgotPasswordContent />
    </Suspense>
  );
}
