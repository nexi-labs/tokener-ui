/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Self-contained server output for the container image (deploy/docker/ui.Dockerfile).
  output: "standalone",
  // The floating dev-mode indicator (route badge / "try Turbopack" prompt) is a `next dev`-
  // only overlay, never present in a production build/start — disabled explicitly anyway so
  // it doesn't appear during local `npm run dev` previews either.
  devIndicators: false,
  // The browser calls /api on this origin and the server forwards it to the control plane. That keeps the refresh-token cookie first
  // party (no CORS, no third-party cookie rules). Set TOKENER_API_ORIGIN at build time for any address other than a local backend.
  // The old names for RAG, so links people saved keep working.
  async redirects() {
    return [
      { source: "/mlops/knowledge", destination: "/mlops/rag", permanent: true },
      { source: "/mlops/knowledge/:path*", destination: "/mlops/rag/:path*", permanent: true },
      { source: "/product/mlops/knowledge", destination: "/product/mlops/rag", permanent: true },
      { source: "/docs/models/knowledge", destination: "/docs/models/rag", permanent: true },
    ];
  },
  async rewrites() {
    const origin = (process.env.TOKENER_API_ORIGIN || "http://localhost:8080").replace(/\/+$/, "");
    // Local testing only: TOKENER_MODULE_ORIGINS="refinery=http://127.0.0.1:8090,crucible=http://127.0.0.1:8091,agentos=http://127.0.0.1:8092" sends one module's
    // organisation routes to its own development server, so several can be tried in one console session. Unset, everything goes to TOKENER_API_ORIGIN.
    const perModule = (process.env.TOKENER_MODULE_ORIGINS || "").split(",").map((s) => s.trim()).filter((s) => s.includes("=")).flatMap((s) => {
      const i = s.indexOf("="), name = s.slice(0, i).trim(), to = s.slice(i + 1).trim().replace(/\/+$/, "");
      return [
        { source: `/api/v1/orgs/:org/${name}`, destination: `${to}/api/v1/orgs/:org/${name}` },
        { source: `/api/v1/orgs/:org/${name}/:path*`, destination: `${to}/api/v1/orgs/:org/${name}/:path*` },
      ];
    });
    return [...perModule, { source: "/api/:path*", destination: `${origin}/api/:path*` }];
  },
};

export default nextConfig;
