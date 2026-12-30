import { httpRouter } from "convex/server";
import { handle } from "./mcp";

const http = httpRouter();
http.route({ path: "/mcp", method: "POST", handler: handle });

export default http;
