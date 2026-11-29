import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/services/auth.service";

export const metadata: Metadata = {
  title: "Reset Password | Personal Growth OS",
};

async function ResetPasswordContent() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <Card className="border-border/70 shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="text-xl">Recovery link expired</CardTitle>
          <CardDescription>
            Your password reset session is missing or has expired. Request a new
            reset link to continue.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          <Link
            href="/forgot-password"
            className={buttonVariants({ className: "w-full" })}
          >
            Request new reset link
          </Link>
          <Link
            href="/login"
            className={buttonVariants({
              variant: "outline",
              className: "w-full",
            })}
          >
            Back to sign in
          </Link>
        </CardContent>
      </Card>
    );
  }

  return <ResetPasswordForm />;
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[300px] w-full rounded-xl" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
