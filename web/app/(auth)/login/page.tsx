import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth/auth-frame";
import { getCurrentUser, HOME } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(HOME[user.role]);
  return (
    <AuthFrame
      aside={
        <>
          New here?{" "}
          <Link href="/signup" className="link">
            Sign up
          </Link>
        </>
      }
      title={["Welcome", "Back"]}
      lede="Log in to share or receive surplus food."
    >
      <LoginForm />
    </AuthFrame>
  );
}
