import type { Product } from "@/lib/types";
import type {
  ComplianceRule,
  ContentAsset,
  ViolationCase,
} from "@/lib/types/library";
import type { LibraryService } from "@/lib/services/library-service";

async function request<T>(
  type: string,
  method: string,
  body?: unknown,
  id?: string
): Promise<T> {
  const url = id ? `/api/library/${type}?id=${id}` : `/api/library/${type}`;
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Library API failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export class ApiLibraryService implements LibraryService {
  listProducts() {
    return request<Product[]>("products", "GET");
  }
  createProduct(data: Product) {
    return request<Product>("products", "POST", data);
  }
  updateProduct(id: string, data: Partial<Product>) {
    return request<Product>("products", "PUT", data, id);
  }
  deleteProduct(id: string) {
    return request<void>("products", "DELETE", undefined, id);
  }

  listComplianceRules() {
    return request<ComplianceRule[]>("compliance-rules", "GET");
  }
  createComplianceRule(data: ComplianceRule) {
    return request<ComplianceRule>("compliance-rules", "POST", data);
  }
  updateComplianceRule(id: string, data: Partial<ComplianceRule>) {
    return request<ComplianceRule>("compliance-rules", "PUT", data, id);
  }
  deleteComplianceRule(id: string) {
    return request<void>("compliance-rules", "DELETE", undefined, id);
  }

  listContentAssets() {
    return request<ContentAsset[]>("content-assets", "GET");
  }
  createContentAsset(data: ContentAsset) {
    return request<ContentAsset>("content-assets", "POST", data);
  }
  updateContentAsset(id: string, data: Partial<ContentAsset>) {
    return request<ContentAsset>("content-assets", "PUT", data, id);
  }
  deleteContentAsset(id: string) {
    return request<void>("content-assets", "DELETE", undefined, id);
  }

  listViolationCases() {
    return request<ViolationCase[]>("violation-cases", "GET");
  }
  createViolationCase(data: ViolationCase) {
    return request<ViolationCase>("violation-cases", "POST", data);
  }
  updateViolationCase(id: string, data: Partial<ViolationCase>) {
    return request<ViolationCase>("violation-cases", "PUT", data, id);
  }
  deleteViolationCase(id: string) {
    return request<void>("violation-cases", "DELETE", undefined, id);
  }
}
