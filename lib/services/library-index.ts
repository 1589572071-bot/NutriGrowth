import { ApiLibraryService } from "@/lib/services/api-library-service";
import { MockLibraryService } from "@/lib/services/mock-library-service";
import type { LibraryService } from "@/lib/services/library-service";

let instance: LibraryService | null = null;

export function getLibraryService(): LibraryService {
  if (!instance) {
    const useMock = process.env.NEXT_PUBLIC_USE_MOCK !== "false";
    instance = useMock ? new MockLibraryService() : new ApiLibraryService();
  }
  return instance;
}

export type { LibraryService } from "@/lib/services/library-service";
export { getLibraryStats } from "@/lib/services/mock-library-service";
