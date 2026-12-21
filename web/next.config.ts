import type { NextConfig } from "next";

// Every signed-in page reads the session cookie, so pages are rendered per
// request (no Cache Components). Security headers apply to every response.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The repo root has its own lockfile (Neon config); this app lives in web/
  turbopack: { root: __dirname },
  serverExternalPackages: ["pg"],
  experimental: {
    // Verification uploads: two documents of up to 5 MB each
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  // Addresses of the old static site, so bookmarks and links in sent emails keep working
  async redirects() {
    const old: Array<[string, string]> = [
      ["/Index.html", "/"],
      ["/Login.html", "/login"],
      ["/Signup.html", "/signup"],
      ["/ForgotPassword.html", "/forgot-password"],
      ["/reset-password.html", "/reset-password"],
      ["/verify-email.html", "/donor/account"],
      ["/Food%20Donor%20Pages/FoodDonor.html", "/donor"],
      ["/Food%20Donor%20Pages/Donations.html", "/donor/donations"],
      ["/Food%20Donor%20Pages/BrowseCharities.html", "/donor/charities"],
      ["/Food%20Donor%20Pages/CharityRequestsPage.html", "/donor/requests"],
      ["/Food%20Donor%20Pages/CharityRequestDetails.html", "/donor/requests"],
      ["/Food%20Donor%20Pages/MakeDonation.html", "/donor/donate"],
      ["/Food%20Donor%20Pages/DonorAccount.html", "/donor/account"],
      ["/Food%20Donor%20Pages/Feedback.html", "/donor/feedback"],
      ["/Food%20Donor%20Pages/Certificate.html", "/donor/certificate"],
      ["/Charity%20Pages/CharityDashboard.html", "/charity"],
      ["/Charity%20Pages/PostFoodNeed.html", "/charity/post-need"],
      ["/Charity%20Pages/BrowseDonorOffers.html", "/charity/offers"],
      ["/Charity%20Pages/Requests.html", "/charity/requests"],
      ["/Charity%20Pages/Profile.html", "/charity/profile"],
      ["/Charity%20Pages/Feedback.html", "/charity/feedback"],
      ["/AdminPages/AdminDashboard.html", "/admin"],
    ];
    return old.map(([source, destination]) => ({ source, destination, permanent: true }));
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
