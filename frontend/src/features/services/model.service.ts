
import { apiFetch } from "@/src/lib/api";

import type { AIModelOption } from "@/src/features/sessions/types";

type Result<T> = {
  data: T;
};

export const modelService = {
  list: (): Promise<Result<{ models: AIModelOption[] }>> =>
    apiFetch("/models")
};
