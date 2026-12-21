import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Reset Password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <AuthFrame
      aside={
        <Link href="/login" className="link">
          Back to login
        </Link>
      }
      title={["Reset Your", "Password"]}
      lede="Choose a new password for your account."
    >
      {token ? (
        <ResetForm token={token} />
      ) : (
        <p className="alert alert--error">
          This reset link is incomplete. Please use the link from your email, or{" "}
          <Link href="/forgot-password" className="link">
            request a new one
          </Link>
          .
        </p>
      )}
    </AuthFrame>
  );
}
