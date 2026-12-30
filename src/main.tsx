import { ConvexAuthProvider } from "@convex-dev/auth/react";
import "@fontsource-variable/geist";
import "@fontsource-variable/newsreader/opsz.css";
import { ConvexReactClient } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { api } from "../convex/_generated/api";
import { App } from "./App";
import "./style.css";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConvexAuthProvider client={convex} api={api.auth}>
      <App />
    </ConvexAuthProvider>
  </StrictMode>,
);
