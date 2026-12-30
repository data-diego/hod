import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // why: the hosted panel is built in a container, but its commands run on the host's machine.
  define: { __REPO__: JSON.stringify(process.env.REPO_PATH ?? import.meta.dirname) },
});
