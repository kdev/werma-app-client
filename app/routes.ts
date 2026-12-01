import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("events", "routes/events.ts"),
  route("gatus", "routes/gatus.ts"),
] satisfies RouteConfig;
