import { defineConfig } from "vitest/config";

export default defineConfig({ test: { environment: "edge-runtime", include: ["{convex,src,.claude/skills/hackathon}/**/*.test.ts"] } });
