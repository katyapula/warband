import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Keep visited (dynamic) days and hover-prefetched ones in the browser for
    // 30 s, so going back to a day is instant. Our own server actions clear it
    // (revalidatePath); other people's changes show within 30 s, and every
    // booking is re-checked on the server anyway.
    staleTimes: { dynamic: 30, static: 30 },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "lh3.googleusercontent.com" }],
  },
};

export default nextConfig;
