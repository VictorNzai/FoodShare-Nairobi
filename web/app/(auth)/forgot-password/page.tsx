import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot Password" };

export default function ForgotPasswordPage() {
  return (
    <AuthFrame
      aside={
        <Link href="/login" className="link">
          Back to login
        </Link>
      }
      title={["Forgot", "Password"]}
      lede="Enter your email and role and we'll send you a reset link."
    >
      <ForgotForm />
    </AuthFrame>
  );
}
