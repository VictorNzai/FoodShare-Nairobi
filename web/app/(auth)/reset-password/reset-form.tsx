"use client";

import { useRouter } from "next/navigation";
import { resetPassword } from "@/app/actions/auth";
import { PillSubmit, useSubmit } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const { pending, onSubmit } = useSubmit(resetPassword, {
    onSuccess: ({ message }) => {
      toast(message ?? "Password reset successful.", "success");
      setTimeout(() => router.push("/login"), 1400);
    },
  });
  return (
    <form onSubmit={onSubmit}>
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label htmlFor="password">New Password</label>
        <input type="password" id="password" name="password" className="input" placeholder="Enter new password" autoComplete="new-password" minLength={8} required />
      </div>
      <div className="field">
        <label htmlFor="confirmPassword">Confirm Password</label>
        <input type="password" id="confirmPassword" name="confirmPassword" className="input" placeholder="Confirm your password" autoComplete="new-password" required />
      </div>
      <PillSubmit pending={pending}>Reset Password</PillSubmit>
    </form>
  );
}
