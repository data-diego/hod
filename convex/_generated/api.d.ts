/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admins from "../admins.js";
import type * as agent from "../agent.js";
import type * as auth from "../auth.js";
import type * as comments from "../comments.js";
import type * as crons from "../crons.js";
import type * as events from "../events.js";
import type * as findings from "../findings.js";
import type * as http from "../http.js";
import type * as mcp from "../mcp.js";
import type * as model from "../model.js";
import type * as notes from "../notes.js";
import type * as oauth from "../oauth.js";
import type * as oauthClient from "../oauthClient.js";
import type * as slug from "../slug.js";
import type * as voices from "../voices.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admins: typeof admins;
  agent: typeof agent;
  auth: typeof auth;
  comments: typeof comments;
  crons: typeof crons;
  events: typeof events;
  findings: typeof findings;
  http: typeof http;
  mcp: typeof mcp;
  model: typeof model;
  notes: typeof notes;
  oauth: typeof oauth;
  oauthClient: typeof oauthClient;
  slug: typeof slug;
  voices: typeof voices;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
};
