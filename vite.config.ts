import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // why: the hosted panel is built in a container, but its commands run on the host's machine.
  define: { __REPO__: JSON.stringify(process.env.REPO_PATH ?? import.meta.dirname) },
  // why: agents sign in on the panel's own address, as they do through nginx.conf.
  server: { proxy: { "^/(mcp|token|register|\\.well-known/oauth-.*)$": { target: loadEnv(mode, import.meta.dirname).VITE_CONVEX_SITE_URL, changeOrigin: true } } },
}));
