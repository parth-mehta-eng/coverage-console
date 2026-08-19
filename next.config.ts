import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Without this, Turbopack walks up from cwd looking for a workspace root and can pick up an
  // unrelated package-lock.json from a parent directory (it did, in local dev on this machine).
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
