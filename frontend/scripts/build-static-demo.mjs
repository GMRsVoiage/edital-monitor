import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, "..");
const nextConfigPath = path.join(frontendDir, "next.config.mjs");
const layoutPath = path.join(frontendDir, "src", "app", "layout.js");

const apiUrl = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://edital-monitor-crud-demo.rafaelcfragoso.workers.dev"
)
  .trim()
  .replace(/\/+$/, "");

const originalNextConfig = fs.readFileSync(nextConfigPath, "utf8");
const originalLayout = fs.readFileSync(layoutPath, "utf8");

try {
  const staticNextConfig = `/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  reactStrictMode: true,
  images: {
    unoptimized: true
  }
};

export default nextConfig;
`;

  const staticLayout = originalLayout.replace(
    /^export const dynamic = ["']force-dynamic["'];\r?\n?/m,
    ""
  );

  fs.writeFileSync(nextConfigPath, staticNextConfig, "utf8");
  fs.writeFileSync(layoutPath, staticLayout, "utf8");

  console.log(`Building static export into frontend/out for API: ${apiUrl}`);
  execSync("npx next build", {
    cwd: frontendDir,
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_API_URL: apiUrl
    }
  });
} finally {
  fs.writeFileSync(nextConfigPath, originalNextConfig, "utf8");
  fs.writeFileSync(layoutPath, originalLayout, "utf8");
}
