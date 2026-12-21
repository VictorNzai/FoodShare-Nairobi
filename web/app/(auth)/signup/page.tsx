import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";
import { SignupForms } from "./signup-forms";

export const metadata: Metadata = { title: "Sign Up" };

export default function SignupPage() {
  return (
    <AuthFrame
      wide
      aside={
        <>
          Have an account?{" "}
          <Link href="/login" className="link">
            Log in
          </Link>
        </>
      }
      title={["Create Your", "Account"]}
      lede="Sign up as a donor or a charity in minutes."
    >
      <SignupForms />
    </AuthFrame>
  );
}
