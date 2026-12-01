import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("events", "routes/events.ts"),
  route("gatus", "routes/gatus.ts"),
  route("login", "routes/login.tsx"),
  route("logout", "routes/logout.ts"),
  route("settings", "routes/settings.tsx"),
] satisfies RouteConfig;
