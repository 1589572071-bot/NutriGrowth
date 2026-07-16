import type { Product } from "@/lib/types";
import type {
  ComplianceRule,
  ContentAsset,
  ViolationCase,
} from "@/lib/types/library";

export interface LibraryService {
  listProducts(): Promise<Product[]>;
  createProduct(data: Product): Promise<Product>;
  updateProduct(id: string, data: Partial<Product>): Promise<Product>;
  deleteProduct(id: string): Promise<void>;

  listComplianceRules(): Promise<ComplianceRule[]>;
  createComplianceRule(data: ComplianceRule): Promise<ComplianceRule>;
  updateComplianceRule(
    id: string,
    data: Partial<ComplianceRule>
  ): Promise<ComplianceRule>;
  deleteComplianceRule(id: string): Promise<void>;

  listContentAssets(): Promise<ContentAsset[]>;
  createContentAsset(data: ContentAsset): Promise<ContentAsset>;
  updateContentAsset(
    id: string,
    data: Partial<ContentAsset>
  ): Promise<ContentAsset>;
  deleteContentAsset(id: string): Promise<void>;

  listViolationCases(): Promise<ViolationCase[]>;
  createViolationCase(data: ViolationCase): Promise<ViolationCase>;
  updateViolationCase(
    id: string,
    data: Partial<ViolationCase>
  ): Promise<ViolationCase>;
  deleteViolationCase(id: string): Promise<void>;
}

export interface LibraryStats {
  products: number;
  complianceRules: number;
  contentAssets: number;
  violationCases: number;
  agents: number;
}
