import { useEffect, useState } from "react";
import { CONTENT_BASE, fetchJSON } from "../config/api";

/**
 * Loads a public content list from the API (e.g. "quick-links").
 * An empty list is a valid answer: managers can empty a section on purpose.
 */
export function useContent(path) {
  const [state, setState] = useState({ data: [], loading: true, error: null });

  useEffect(() => {
    let cancelled = false;
    fetchJSON(`${CONTENT_BASE}/${path}`)
      .then((json) => {
        if (!cancelled) {
          setState({ data: Array.isArray(json) ? json : [], loading: false, error: null });
        }
      })
      .catch((error) => {
        if (!cancelled) setState({ data: [], loading: false, error });
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  return state;
}
