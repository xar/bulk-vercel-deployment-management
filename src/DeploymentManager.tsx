import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Trash2, RefreshCw, CheckCircle, XCircle } from "lucide-react";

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

interface Project {
  id: string;
  name: string;
}

interface DeleteResult {
  id: string;
  success: boolean;
  error?: string;
}

export function DeploymentManager() {
  const [token, setToken] = useState("");
  const [teamId, setTeamId] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [selectedDeployments, setSelectedDeployments] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteResults, setDeleteResults] = useState<DeleteResult[]>([]);
  const [targetFilter, setTargetFilter] = useState<string>("preview");

  const fetchProjects = async () => {
    if (!token) {
      setError("Please enter your Vercel API token");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, teamId: teamId || undefined }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to fetch projects");
      }

      setProjects(data.projects || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch projects");
    } finally {
      setLoading(false);
    }
  };

  const fetchDeployments = async () => {
    if (!token) {
      setError("Please enter your Vercel API token");
      return;
    }

    setLoading(true);
    setError(null);
    setSelectedDeployments(new Set());
    setDeleteResults([]);

    try {
      const res = await fetch("/api/deployments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          projectId: selectedProject || undefined,
          teamId: teamId || undefined,
          target: targetFilter === "all" ? undefined : targetFilter,
          limit: 100,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to fetch deployments");
      }

      setDeployments(data.deployments || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch deployments");
    } finally {
      setLoading(false);
    }
  };

  const toggleDeployment = (uid: string) => {
    const newSelected = new Set(selectedDeployments);
    if (newSelected.has(uid)) {
      newSelected.delete(uid);
    } else {
      newSelected.add(uid);
    }
    setSelectedDeployments(newSelected);
  };

  const selectAll = () => {
    setSelectedDeployments(new Set(deployments.map((d) => d.uid)));
  };

  const deselectAll = () => {
    setSelectedDeployments(new Set());
  };

  const deleteSelected = async () => {
    if (selectedDeployments.size === 0) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete ${selectedDeployments.size} deployment(s)? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeleting(true);
    setError(null);
    setDeleteResults([]);

    try {
      const res = await fetch("/api/deployments/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          deploymentIds: Array.from(selectedDeployments),
          teamId: teamId || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to delete deployments");
      }

      setDeleteResults(data.results);

      // Remove successfully deleted deployments from the list
      const deletedIds = new Set(
        data.results.filter((r: DeleteResult) => r.success).map((r: DeleteResult) => r.id)
      );
      setDeployments((prev) => prev.filter((d) => !deletedIds.has(d.uid)));
      setSelectedDeployments(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete deployments");
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Vercel Deployment Manager</CardTitle>
          <CardDescription>
            Bulk delete preview deployments from your Vercel projects
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="token">Vercel API Token</Label>
              <Input
                id="token"
                type="password"
                placeholder="Enter your Vercel API token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Get your token from{" "}
                <a
                  href="https://vercel.com/account/tokens"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  vercel.com/account/tokens
                </a>
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="teamId">Team ID (optional)</Label>
              <Input
                id="teamId"
                placeholder="team_xxxxx"
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
              />
            </div>
          </div>

          <Button onClick={fetchProjects} disabled={loading || !token}>
            {loading ? <Loader2 className="animate-spin" /> : null}
            Load Projects
          </Button>

          {projects.length > 0 && (
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label>Project</Label>
                <Select value={selectedProject} onValueChange={setSelectedProject}>
                  <SelectTrigger>
                    <SelectValue placeholder="All projects" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All projects</SelectItem>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Target</Label>
                <Select value={targetFilter} onValueChange={setTargetFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="preview">Preview only</SelectItem>
                    <SelectItem value="production">Production only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>&nbsp;</Label>
                <Button onClick={fetchDeployments} disabled={loading} className="w-full">
                  {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                  Fetch Deployments
                </Button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {deleteResults.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Delete Results</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1 text-sm">
              {deleteResults.map((result) => (
                <div key={result.id} className="flex items-center gap-2">
                  {result.success ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500" />
                  )}
                  <span className="font-mono text-xs">{result.id}</span>
                  {result.error && (
                    <span className="text-muted-foreground">- {result.error}</span>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {deployments.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Deployments ({deployments.length})
                </CardTitle>
                <CardDescription>
                  {selectedDeployments.size} selected
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={selectAll}>
                  Select All
                </Button>
                <Button variant="outline" size="sm" onClick={deselectAll}>
                  Deselect All
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={deleteSelected}
                  disabled={selectedDeployments.size === 0 || deleting}
                >
                  {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
                  Delete Selected ({selectedDeployments.size})
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="max-h-[500px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background border-b">
                  <tr>
                    <th className="text-left p-2 w-10">
                      <input
                        type="checkbox"
                        checked={selectedDeployments.size === deployments.length}
                        onChange={(e) =>
                          e.target.checked ? selectAll() : deselectAll()
                        }
                      />
                    </th>
                    <th className="text-left p-2">URL</th>
                    <th className="text-left p-2">Branch</th>
                    <th className="text-left p-2">State</th>
                    <th className="text-left p-2">Target</th>
                    <th className="text-left p-2">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {deployments.map((deployment) => (
                    <tr
                      key={deployment.uid}
                      className={`border-b hover:bg-muted/50 cursor-pointer ${
                        selectedDeployments.has(deployment.uid) ? "bg-muted/30" : ""
                      }`}
                      onClick={() => toggleDeployment(deployment.uid)}
                    >
                      <td className="p-2">
                        <input
                          type="checkbox"
                          checked={selectedDeployments.has(deployment.uid)}
                          onChange={() => toggleDeployment(deployment.uid)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </td>
                      <td className="p-2">
                        <a
                          href={`https://${deployment.url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {deployment.url}
                        </a>
                      </td>
                      <td className="p-2 font-mono text-xs">
                        {deployment.meta?.githubCommitRef || "-"}
                      </td>
                      <td className="p-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                            deployment.state === "READY"
                              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                              : deployment.state === "ERROR"
                              ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                              : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                          }`}
                        >
                          {deployment.state}
                        </span>
                      </td>
                      <td className="p-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                            deployment.target === "production"
                              ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
                              : "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400"
                          }`}
                        >
                          {deployment.target || "preview"}
                        </span>
                      </td>
                      <td className="p-2 text-muted-foreground">
                        {formatDate(deployment.created)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
