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
  route("api/razorpay/order", "routes/api.razorpay.order.ts"),
  route("api/razorpay/verify", "routes/api.razorpay.verify.ts"),
] satisfies RouteConfig;
