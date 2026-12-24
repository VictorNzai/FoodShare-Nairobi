import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Declare your Neon services here
  auth: false,
  // Charity verification documents (ID, certificate). Private: served only via short-lived signed URLs to admins.
  buckets: {
    "verification-docs": {},
  },
  // Next.js reads env from web/, the root copy is for scripts run from the root
  envFiles: [".env.local", "web/.env.local"],
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists && branch.name !== "dev") {
      // "dev" is long-lived (Vercel previews use it). Other new non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
