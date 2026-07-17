import { ApiLibraryService } from "@/lib/services/api-library-service";
import { MockLibraryService } from "@/lib/services/mock-library-service";
import type { LibraryService } from "@/lib/services/library-service";

/** `/api/library/*` 仍为 501 占位 · 知识库读写走 Mock + localStorage */
const LIBRARY_API_READY = false;

export function getLibraryService(): LibraryService {
  const useMock =
    !LIBRARY_API_READY || process.env.NEXT_PUBLIC_USE_MOCK !== "false";
  return useMock ? new MockLibraryService() : new ApiLibraryService();
}

export type { LibraryService } from "@/lib/services/library-service";
export { getLibraryStats } from "@/lib/services/mock-library-service";
