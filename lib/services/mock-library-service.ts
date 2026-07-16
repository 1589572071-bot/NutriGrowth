import seedProducts from "@/mock/library/products.json";
import seedRules from "@/mock/library/compliance-rules.json";
import seedAssets from "@/mock/library/content-assets.json";
import seedCases from "@/mock/library/violation-cases.json";
import type { Product } from "@/lib/types";
import type {
  ComplianceRule,
  ContentAsset,
  ViolationCase,
} from "@/lib/types/library";
import type { LibraryService, LibraryStats } from "@/lib/services/library-service";

const STORAGE_KEY = "nutrigrowth-library";

interface LibraryData {
  products: Product[];
  complianceRules: ComplianceRule[];
  contentAssets: ContentAsset[];
  violationCases: ViolationCase[];
}

function loadData(): LibraryData {
  if (typeof window === "undefined") {
    return {
      products: seedProducts as Product[],
      complianceRules: seedRules as ComplianceRule[],
      contentAssets: seedAssets as ContentAsset[],
      violationCases: seedCases as ViolationCase[],
    };
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial: LibraryData = {
      products: seedProducts as Product[],
      complianceRules: seedRules as ComplianceRule[],
      contentAssets: seedAssets as ContentAsset[],
      violationCases: seedCases as ViolationCase[],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }

  return JSON.parse(raw) as LibraryData;
}

function saveData(data: LibraryData) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
}

function delay(ms = 200) {
  return new Promise((r) => setTimeout(r, ms));
}

function generateId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export class MockLibraryService implements LibraryService {
  async listProducts() {
    await delay();
    return loadData().products;
  }

  async createProduct(data: Product) {
    await delay();
    const d = loadData();
    const product = { ...data, product_id: data.product_id || generateId("prod") };
    d.products.push(product);
    saveData(d);
    return product;
  }

  async updateProduct(id: string, data: Partial<Product>) {
    await delay();
    const d = loadData();
    const idx = d.products.findIndex((p) => p.product_id === id);
    if (idx === -1) throw new Error("产品不存在");
    d.products[idx] = { ...d.products[idx], ...data };
    saveData(d);
    return d.products[idx];
  }

  async deleteProduct(id: string) {
    await delay();
    const d = loadData();
    d.products = d.products.filter((p) => p.product_id !== id);
    saveData(d);
  }

  async listComplianceRules() {
    await delay();
    return loadData().complianceRules;
  }

  async createComplianceRule(data: ComplianceRule) {
    await delay();
    const d = loadData();
    const rule = { ...data, id: data.id || generateId("rule") };
    d.complianceRules.push(rule);
    saveData(d);
    return rule;
  }

  async updateComplianceRule(id: string, data: Partial<ComplianceRule>) {
    await delay();
    const d = loadData();
    const idx = d.complianceRules.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error("规则不存在");
    d.complianceRules[idx] = { ...d.complianceRules[idx], ...data };
    saveData(d);
    return d.complianceRules[idx];
  }

  async deleteComplianceRule(id: string) {
    await delay();
    const d = loadData();
    d.complianceRules = d.complianceRules.filter((r) => r.id !== id);
    saveData(d);
  }

  async listContentAssets() {
    await delay();
    return loadData().contentAssets;
  }

  async createContentAsset(data: ContentAsset) {
    await delay();
    const d = loadData();
    const asset = {
      ...data,
      id: data.id || generateId("asset"),
      created_at: data.created_at || new Date().toISOString(),
    };
    d.contentAssets.push(asset);
    saveData(d);
    return asset;
  }

  async updateContentAsset(id: string, data: Partial<ContentAsset>) {
    await delay();
    const d = loadData();
    const idx = d.contentAssets.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error("资产不存在");
    d.contentAssets[idx] = { ...d.contentAssets[idx], ...data };
    saveData(d);
    return d.contentAssets[idx];
  }

  async deleteContentAsset(id: string) {
    await delay();
    const d = loadData();
    d.contentAssets = d.contentAssets.filter((a) => a.id !== id);
    saveData(d);
  }

  async listViolationCases() {
    await delay();
    return loadData().violationCases;
  }

  async createViolationCase(data: ViolationCase) {
    await delay();
    const d = loadData();
    const item = { ...data, id: data.id || generateId("case") };
    d.violationCases.push(item);
    saveData(d);
    return item;
  }

  async updateViolationCase(id: string, data: Partial<ViolationCase>) {
    await delay();
    const d = loadData();
    const idx = d.violationCases.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error("案例不存在");
    d.violationCases[idx] = { ...d.violationCases[idx], ...data };
    saveData(d);
    return d.violationCases[idx];
  }

  async deleteViolationCase(id: string) {
    await delay();
    const d = loadData();
    d.violationCases = d.violationCases.filter((c) => c.id !== id);
    saveData(d);
  }
}

export async function getLibraryStats(): Promise<LibraryStats> {
  const svc = new MockLibraryService();
  const [products, complianceRules, contentAssets, violationCases] =
    await Promise.all([
      svc.listProducts(),
      svc.listComplianceRules(),
      svc.listContentAssets(),
      svc.listViolationCases(),
    ]);
  return {
    products: products.length,
    complianceRules: complianceRules.length,
    contentAssets: contentAssets.length,
    violationCases: violationCases.length,
    agents: 6,
  };
}
