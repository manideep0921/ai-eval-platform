const BASE_URL = import.meta.env.VITE_API_URL || "/api";

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(error.detail || `HTTP ${res.status}`);
  }

  return res.json();
}

// ─── Evaluations ─────────────────────────────────────────────────────────────
export const evaluationsApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/evaluations/${q ? "?" + q : ""}`);
  },
  get: (id) => request(`/evaluations/${id}`),
  create: (data) => request("/evaluations/", { method: "POST", body: JSON.stringify(data) }),
  delete: (id) => request(`/evaluations/${id}`, { method: "DELETE" }),
  stats: () => request("/evaluations/stats"),
  debate: (id) => request(`/evaluations/${id}/debate`, { method: "POST" }),
  customDebate: (data) =>
    request("/evaluations/debate/custom", { method: "POST", body: JSON.stringify(data) }),
};

// ─── Adversarial ─────────────────────────────────────────────────────────────
export const adversarialApi = {
  list: () => request("/adversarial/"),
  get: (id) => request(`/adversarial/${id}`),
  create: (data) => request("/adversarial/", { method: "POST", body: JSON.stringify(data) }),
  delete: (id) => request(`/adversarial/${id}`, { method: "DELETE" }),
};

// ─── Hallucination ────────────────────────────────────────────────────────────
export const hallucinationApi = {
  detect: (data) => request("/hallucination/detect", { method: "POST", body: JSON.stringify(data) }),
};

// ─── Regression ──────────────────────────────────────────────────────────────
export const regressionApi = {
  listSnapshots: () => request("/regression/snapshots"),
  createSnapshot: (data) =>
    request("/regression/snapshots", { method: "POST", body: JSON.stringify(data) }),
  deleteSnapshot: (id) => request(`/regression/snapshots/${id}`, { method: "DELETE" }),
  compare: (a, b) => request(`/regression/snapshots/compare?snapshot_a=${a}&snapshot_b=${b}`),
  selfImprove: (data) =>
    request("/regression/self-improve", { method: "POST", body: JSON.stringify(data) }),
  listImprovements: () => request("/regression/self-improve"),
  getImprovement: (id) => request(`/regression/self-improve/${id}`),
};
