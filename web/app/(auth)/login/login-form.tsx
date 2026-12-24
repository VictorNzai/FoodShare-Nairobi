"use client";

import Link from "next/link";
import { useState } from "react";
import { appealBan, login } from "@/app/actions/auth";
import { PillSubmit, useSubmit } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";
import { BANNED } from "@/lib/action";

const ROLES = [
  ["donor", "Donor"],
  ["charity", "Charity"],
  ["admin", "Admin"],
] as const;

export function LoginForm() {
  const [role, setRole] = useState<(typeof ROLES)[number][0]>("donor");
  // A banned person cannot sign in to appeal, so the same form turns into the appeal
  const [banned, setBanned] = useState(false);
  const signIn = useSubmit(login, {
    onError: (error) => {
      toast(error, "error");
      if (role !== "admin" && error.includes(BANNED)) setBanned(true);
    },
  });
  const appeal = useSubmit(appealBan, { onSuccess: () => setBanned(false) });
  const { pending, onSubmit } = banned ? appeal : signIn;
  // Every form with a password has method="post": sent before the page's script
  // loads, a plain form would put the password in the address bar
  return (
    <>
      <div className="segmented toggle-role" role="group" aria-label="Account type">
        {ROLES.map(([value, label]) => (
          <button key={value} type="button" className={role === value ? "active" : undefined} aria-pressed={role === value} onClick={() => { setRole(value); setBanned(false); }}>
            {label}
          </button>
        ))}
      </div>
      <form method="post" onSubmit={onSubmit}>
        <input type="hidden" name="role" value={role} />
        <div className="field">
          <label htmlFor="email">Email Address</label>
          <input type="email" id="email" name="email" className="input" placeholder="your.email@example.com" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input type="password" id="password" name="password" className="input" placeholder="Enter your password" autoComplete="current-password" required />
        </div>
        {role === "admin" ? (
          <div className="field">
            <label htmlFor="accessKey">Admin Access Key</label>
            <input type="password" id="accessKey" name="accessKey" className="input" placeholder="Enter admin key" autoComplete="off" required />
          </div>
        ) : null}
        {banned ? (
          <div className="field">
            <label htmlFor="appeal">Why should the ban be lifted?</label>
            <textarea id="appeal" name="description" rows={4} className="input" required maxLength={2000} />
          </div>
        ) : null}
        <div className="auth-aside">
          <Link href="/forgot-password" className="link">
            Forgot Password?
          </Link>
        </div>
        <PillSubmit pending={pending}>{banned ? "Send Appeal" : "Log In"}</PillSubmit>
        <p className="auth-foot">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="link">
            Sign Up
          </Link>
        </p>
      </form>
    </>
  );
}
