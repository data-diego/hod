import { httpRouter } from "convex/server";
import { explain, handle } from "./mcp";
import { describeResource, describeServer, register, token } from "./oauth";

const http = httpRouter();
http.route({ path: "/mcp", method: "POST", handler: handle });
http.route({ path: "/mcp", method: "GET", handler: explain });
http.route({ path: "/register", method: "POST", handler: register });
http.route({ path: "/token", method: "POST", handler: token });
http.route({ path: "/.well-known/oauth-authorization-server", method: "GET", handler: describeServer });
http.route({ path: "/.well-known/oauth-protected-resource", method: "GET", handler: describeResource });
http.route({ path: "/.well-known/oauth-protected-resource/mcp", method: "GET", handler: describeResource });

export default http;
