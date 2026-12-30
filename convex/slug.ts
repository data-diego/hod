export const SECTIONS = ["how", "agent", "why", "films", "notes", "findings"];

// why: the site, the MCP server or nginx already answers at these paths, so no hackathon can take them.
export const RESERVED_SLUGS = new Set([...SECTIONS, "dashboard", "connect", "design", "terms", "privacy", "authorize", "token", "register", "mcp", "assets"]);

/** Empty when the text has no Latin letters or digits. */
export const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
