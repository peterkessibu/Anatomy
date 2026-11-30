import { httpRouter } from "convex/server";
import { chat, explain, preflight } from "./ai";
import { auth } from "./auth";

const http = httpRouter();

auth.addHttpRoutes(http);

// Ask Mambo and Explain. The Vite dev server has the same routes for local-only mode.
http.route({ path: "/api/chat", method: "POST", handler: chat });
http.route({ path: "/api/chat", method: "OPTIONS", handler: preflight });
http.route({ path: "/api/explain", method: "POST", handler: explain });
http.route({ path: "/api/explain", method: "OPTIONS", handler: preflight });

export default http;
