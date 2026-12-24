"use client";

import { requestPasswordReset } from "@/app/actions/auth";
import { PillSubmit, useSubmit } from "@/components/ui/form";

export function ForgotForm() {
  const { pending, onSubmit } = useSubmit(requestPasswordReset);
  return (
    <form method="post" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="email">Email Address</label>
        <input type="email" id="email" name="email" className="input" placeholder="your.email@example.com" autoComplete="email" required />
      </div>
      <div className="field">
        <label htmlFor="role">Role</label>
        <select id="role" name="role" className="input" required defaultValue="">
          <option value="">-- Select Role --</option>
          <option value="donor">Donor</option>
          <option value="charity">Charity</option>
        </select>
      </div>
      <PillSubmit pending={pending}>Send Reset Link</PillSubmit>
    </form>
  );
}
