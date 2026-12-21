"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signupCharity, signupDonor } from "@/app/actions/auth";
import { PillSubmit, useSubmit } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";
import { INSTITUTION_TYPES } from "@/lib/validation";

// Give the success toast a moment to be read before leaving the page
const REDIRECT_DELAY = 1400;

function Field({ id, label, ...input }: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} className="input" required {...input} />
    </div>
  );
}

function LoginLink() {
  return (
    <p className="auth-foot">
      Already have an account?{" "}
      <Link href="/login" className="link">
        Log in
      </Link>
    </p>
  );
}

export function SignupForms() {
  const [isDonor, setIsDonor] = useState(true);
  const router = useRouter();
  const onSuccess = ({ message }: { message?: string }) => {
    toast(message ?? "Account created. Please log in.", "success");
    // Signing up does not sign you in, so continue at the login page
    setTimeout(() => router.push("/login"), REDIRECT_DELAY);
  };
  const donor = useSubmit(signupDonor, { onSuccess });
  const charity = useSubmit(signupCharity, { onSuccess });
  // Check the passwords match before sending
  const matchFirst = (submit: (e: React.FormEvent<HTMLFormElement>) => void) => (e: React.FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    if (form.password.value !== form.confirmPassword.value) {
      e.preventDefault();
      toast("Passwords do not match", "error");
      return;
    }
    submit(e);
  };

  return (
    <>
      <div className="segmented toggle-role" role="group" aria-label="Account type">
        <button type="button" className={isDonor ? "active" : undefined} aria-pressed={isDonor} onClick={() => setIsDonor(true)}>
          Donor
        </button>
        <button type="button" className={isDonor ? undefined : "active"} aria-pressed={!isDonor} onClick={() => setIsDonor(false)}>
          Charity
        </button>
      </div>

      {isDonor ? (
        <form key="donor" onSubmit={matchFirst(donor.onSubmit)}>
          <Field id="fullname" label="Full Name" placeholder="Enter your full name" autoComplete="name" />
          <div className="field-row">
            <Field id="email" label="Email Address" type="email" placeholder="Enter your email" autoComplete="email" />
            <Field id="phone" label="Phone Number" type="tel" placeholder="Enter your phone number" autoComplete="tel" />
          </div>
          <div className="field-row">
            <Field id="password" label="Password" type="password" placeholder="Create a password" autoComplete="new-password" minLength={8} />
            <Field id="confirmPassword" label="Confirm Password" type="password" placeholder="Confirm your password" autoComplete="new-password" />
          </div>
          <PillSubmit pending={donor.pending}>Sign Up as Donor</PillSubmit>
          <LoginLink />
        </form>
      ) : (
        <form key="charity" onSubmit={matchFirst(charity.onSubmit)}>
          <Field id="orgname" label="Organization Name" placeholder="Enter organization name" autoComplete="organization" />
          <div className="field-row">
            <Field id="email" label="Email Address" type="email" placeholder="Enter your email" autoComplete="email" />
            <Field id="phone" label="Phone Number" type="tel" placeholder="Enter your phone number" autoComplete="tel" />
          </div>
          <div className="field-row">
            <Field id="reg" label="Registration Number" placeholder="Enter registration number" autoComplete="off" />
            <div className="field">
              <label htmlFor="institutionType">Institution Type</label>
              <select id="institutionType" name="institutionType" className="input" required defaultValue="">
                <option value="">Select institution type</option>
                {INSTITUTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace("'", "’")}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field-row">
            <Field id="password" label="Password" type="password" placeholder="Create a password" autoComplete="new-password" minLength={8} />
            <Field id="confirmPassword" label="Confirm Password" type="password" placeholder="Confirm your password" autoComplete="new-password" />
          </div>
          <PillSubmit pending={charity.pending}>Sign Up as Charity</PillSubmit>
          <LoginLink />
        </form>
      )}
    </>
  );
}
