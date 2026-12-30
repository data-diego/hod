export type Client = { name: string; redirectUris: string[] };
export type Authorization = { clientId: string; clientName: string; redirectUri: string; challenge: string; state?: string };

const MAX_REDIRECT_URIS = 10;
const MAX_NAME_LENGTH = 60;
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

export const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));

export const isLoopback = (uri: string) => {
  const { protocol, hostname } = new URL(uri);
  return protocol === "http:" && LOOPBACK_HOSTS.includes(hostname);
};

const isSafeRedirect = (uri: unknown): uri is string =>
  typeof uri === "string" && URL.canParse(uri) && !uri.includes("#") && (new URL(uri).protocol === "https:" || isLoopback(uri));

function toClient(name: unknown, redirectUris: unknown): Client | null {
  if (!Array.isArray(redirectUris) || redirectUris.length === 0 || redirectUris.length > MAX_REDIRECT_URIS) return null;
  if (!redirectUris.every(isSafeRedirect)) return null;
  const shown = typeof name === "string" ? name.trim().slice(0, MAX_NAME_LENGTH) : "";
  return { name: shown || "An agent", redirectUris };
}

/**
 * Registration is open to anyone, so the client id carries the client itself and nothing is stored.
 * Null when a redirect address is neither https nor on the person's own computer.
 */
export function registerClient(name: unknown, redirectUris: unknown) {
  const client = toClient(name, redirectUris);
  return client && { ...client, clientId: toBase64Url(new TextEncoder().encode(JSON.stringify([client.name, client.redirectUris]))) };
}

export function readClient(clientId: string): Client | null {
  try {
    const [name, redirectUris] = JSON.parse(new TextDecoder().decode(fromBase64Url(clientId)));
    return toClient(name, redirectUris);
  } catch {
    return null;
  }
}

const withoutPort = (uri: string) => {
  const url = new URL(uri);
  url.port = "";
  return url.href;
};

// why: an agent listens on whatever port is free each time it signs in (RFC 8252, section 7.3).
const isSameRedirect = (registered: string, requested: string) =>
  registered === requested || (isLoopback(registered) && isLoopback(requested) && withoutPort(registered) === withoutPort(requested));

/** Reads the query of /authorize. Null when anything in it is missing, unsafe or meant for another server. */
export function readAuthorization(query: URLSearchParams, issuer: string): Authorization | null {
  const clientId = query.get("client_id") ?? "";
  const redirectUri = query.get("redirect_uri") ?? "";
  const challenge = query.get("code_challenge") ?? "";
  const client = readClient(clientId);
  if (!client || !isSafeRedirect(redirectUri) || !client.redirectUris.some((uri) => isSameRedirect(uri, redirectUri))) return null;
  if (query.get("response_type") !== "code" || query.get("code_challenge_method") !== "S256") return null;
  if (!/^[\w-]{43}$/.test(challenge) || !isOwnResource(query.get("resource"), issuer)) return null;
  return { clientId, clientName: client.name, redirectUri, challenge, state: query.get("state") ?? undefined };
}

export const isOwnResource = (resource: string | null, issuer: string) => resource === null || resource === `${issuer}/mcp`;

export function redirectWith(redirectUri: string, answer: Record<string, string | undefined>) {
  const url = new URL(redirectUri);
  for (const [name, value] of Object.entries(answer)) if (value !== undefined) url.searchParams.set(name, value);
  return url.href;
}
