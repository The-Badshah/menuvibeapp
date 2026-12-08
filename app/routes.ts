import {
  type RouteConfig,
  index,
  route,
  layout,
} from "@react-router/dev/routes";

export default [
  layout("routes/layout.tsx", [
    index("routes/results.tsx"),
    route("prompts", "routes/prompts.tsx"),
    route("models", "routes/models.tsx"),
  ]),
  route("setup", "routes/setup.tsx"),
  route("menu/:slug", "routes/menu.tsx"),
  route("razorpay-order", "routes/api.razorpay.order.ts"),
  route("razorpay-verify", "routes/api.razorpay.verify.ts"),
  route("api/prompts", "routes/api.prompts.ts"),
] satisfies RouteConfig;
