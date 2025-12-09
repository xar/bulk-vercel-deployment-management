import { serve } from "bun";
import index from "./index.html";

const VERCEL_API = "https://api.vercel.com";

interface Deployment {
  uid: string;
  name: string;
  url: string;
  created: number;
  state: string;
  meta?: {
    githubCommitRef?: string;
    githubCommitMessage?: string;
  };
  target?: string | null;
}

interface ListDeploymentsResponse {
  deployments: Deployment[];
  pagination?: {
    count: number;
    next: number | null;
    prev: number | null;
  };
}

async function vercelFetch(
  endpoint: string,
  token: string,
  options: RequestInit = {}
): Promise<Response> {
  return fetch(`${VERCEL_API}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
}

const server = serve({
  routes: {
    "/*": index,

    "/api/projects": {
      async POST(req) {
        const { token, teamId } = await req.json();
        if (!token) {
          return Response.json({ error: "Token is required" }, { status: 400 });
        }

        const params = new URLSearchParams();
        if (teamId) params.set("teamId", teamId);

        const res = await vercelFetch(`/v9/projects?${params}`, token);
        const data = await res.json();

        if (!res.ok) {
          return Response.json(data, { status: res.status });
        }

        return Response.json(data);
      },
    },

    "/api/deployments": {
      async POST(req) {
        const { token, projectId, teamId, target, state, limit = 100 } = await req.json();
        if (!token) {
          return Response.json({ error: "Token is required" }, { status: 400 });
        }

        const params = new URLSearchParams();
        if (projectId) params.set("projectId", projectId);
        if (teamId) params.set("teamId", teamId);
        if (target) params.set("target", target);
        if (state) params.set("state", state);
        params.set("limit", String(limit));

        const res = await vercelFetch(`/v6/deployments?${params}`, token);
        const data: ListDeploymentsResponse = await res.json();

        if (!res.ok) {
          return Response.json(data, { status: res.status });
        }

        return Response.json(data);
      },
    },

    "/api/deployments/delete": {
      async POST(req) {
        const { token, deploymentIds, teamId } = await req.json();
        if (!token) {
          return Response.json({ error: "Token is required" }, { status: 400 });
        }
        if (!deploymentIds || !Array.isArray(deploymentIds)) {
          return Response.json({ error: "deploymentIds array is required" }, { status: 400 });
        }

        const results: { id: string; success: boolean; error?: string }[] = [];

        for (const id of deploymentIds) {
          const params = new URLSearchParams();
          if (teamId) params.set("teamId", teamId);

          const res = await vercelFetch(`/v13/deployments/${id}?${params}`, token, {
            method: "DELETE",
          });

          if (res.ok) {
            results.push({ id, success: true });
          } else {
            const error = await res.json();
            results.push({ id, success: false, error: error.error?.message || "Failed to delete" });
          }
        }

        return Response.json({ results });
      },
    },
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

console.log(`🚀 Server running at ${server.url}`);
