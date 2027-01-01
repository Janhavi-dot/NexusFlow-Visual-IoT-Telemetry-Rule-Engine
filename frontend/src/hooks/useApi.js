import { useCallback, useEffect, useRef, useState } from "react";
import { API_BASE_URL } from "../config";

const TOKEN_KEY = "nexusflow.token";

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Request failed (${response.status}).`);
  return payload;
}

/**
 * GET hook: fetches a path on mount (and whenever `path` changes),
 * exposes loading/error/data and a manual refresh callback.
 */
export function useApi(path, { enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(path && enabled));
  const requestId = useRef(0);

  const fetchData = useCallback(async () => {
    if (!path || !enabled) return;
    const currentRequest = (requestId.current += 1);
    setLoading(true);
    setError("");
    try {
      const payload = await apiRequest(path);
      if (requestId.current === currentRequest) setData(payload);
    } catch (requestError) {
      if (requestId.current === currentRequest) setError(requestError.message);
    } finally {
      if (requestId.current === currentRequest) setLoading(false);
    }
  }, [path, enabled]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, error, loading, refresh: fetchData, setData };
}

export default useApi;
