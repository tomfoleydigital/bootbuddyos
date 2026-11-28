import type { NextConfig } from "next";

// Cache Components is deliberately off: every screen in the OS shows live,
// per-user data behind sign-in, so the classic dynamic rendering model is
// simpler to reason about. See docs/decisions.md (D-004).
const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
};

export default nextConfig;
