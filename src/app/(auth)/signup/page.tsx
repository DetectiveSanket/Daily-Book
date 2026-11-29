import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/signup-form";
import { Skeleton } from "@/components/ui/skeleton";
import { hasVerifiedSession } from "@/lib/services/auth.service";

export const metadata: Metadata = {
  title: "Create Account | Personal Growth OS",
};

async function SignupContent() {
  const isAuthenticated = await hasVerifiedSession();
  if (isAuthenticated) {
    redirect("/home");
  }

  return <SignupForm />;
}

export default function SignupPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[440px] w-full rounded-xl" />}>
      <SignupContent />
    </Suspense>
  );
}
