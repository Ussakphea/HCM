"use client";

import { useEffect, useState } from "react";
import { api, ApiError, type LegalEntity } from "./api";

/** Loads legal entities and tracks which one the page is currently scoped to. */
export function useEntitySelector(ready: boolean) {
  const [entities, setEntities] = useState<LegalEntity[]>([]);
  const [entityId, setEntityId] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    api
      .get<LegalEntity[]>("/org/legal-entities")
      .then((list) => {
        setEntities(list);
        if (list.length > 0) setEntityId(list[0].id);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load entities"));
  }, [ready]);

  return { entities, entityId, setEntityId, error, setError };
}
