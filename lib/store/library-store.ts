"use client";

import { create } from "zustand";
import { invalidateComplianceRulesCache } from "@/lib/compliance/keyword-matcher";
import { getLibraryService } from "@/lib/services/library-index";
import type { Product } from "@/lib/types";
import type {
  ComplianceRule,
  ContentAsset,
  LibraryTab,
  ViolationCase,
} from "@/lib/types/library";
import type { LibraryStats } from "@/lib/services/library-service";

interface LibraryStore {
  activeTab: LibraryTab;
  products: Product[];
  complianceRules: ComplianceRule[];
  contentAssets: ContentAsset[];
  violationCases: ViolationCase[];
  stats: LibraryStats | null;
  loading: boolean;
  error: string | null;
  searchQuery: string;

  setActiveTab: (tab: LibraryTab) => void;
  setSearchQuery: (q: string) => void;
  loadAll: () => Promise<void>;
  loadStats: () => Promise<void>;

  createProduct: (data: Product) => Promise<void>;
  updateProduct: (id: string, data: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;

  createComplianceRule: (data: ComplianceRule) => Promise<void>;
  updateComplianceRule: (id: string, data: Partial<ComplianceRule>) => Promise<void>;
  deleteComplianceRule: (id: string) => Promise<void>;

  createContentAsset: (data: ContentAsset) => Promise<void>;
  updateContentAsset: (id: string, data: Partial<ContentAsset>) => Promise<void>;
  deleteContentAsset: (id: string) => Promise<void>;

  createViolationCase: (data: ViolationCase) => Promise<void>;
  updateViolationCase: (id: string, data: Partial<ViolationCase>) => Promise<void>;
  deleteViolationCase: (id: string) => Promise<void>;
}

export const useLibraryStore = create<LibraryStore>((set, get) => ({
  activeTab: "products",
  products: [],
  complianceRules: [],
  contentAssets: [],
  violationCases: [],
  stats: null,
  loading: false,
  error: null,
  searchQuery: "",

  setActiveTab: (tab) => set({ activeTab: tab, searchQuery: "" }),
  setSearchQuery: (q) => set({ searchQuery: q }),

  loadAll: async () => {
    set({ loading: true, error: null });
    try {
      const svc = getLibraryService();
      const [products, complianceRules, contentAssets, violationCases] =
        await Promise.all([
          svc.listProducts(),
          svc.listComplianceRules(),
          svc.listContentAssets(),
          svc.listViolationCases(),
        ]);
      set({ products, complianceRules, contentAssets, violationCases, loading: false });
      await get().loadStats();
    } catch (e) {
      set({
        loading: false,
        error: e instanceof Error ? e.message : "加载失败",
      });
    }
  },

  loadStats: async () => {
    const { products, complianceRules, contentAssets, violationCases } = get();
    set({
      stats: {
        products: products.length,
        complianceRules: complianceRules.length,
        contentAssets: contentAssets.length,
        violationCases: violationCases.length,
        agents: 6,
      },
    });
  },

  createProduct: async (data) => {
    const svc = getLibraryService();
    await svc.createProduct(data);
    await get().loadAll();
  },
  updateProduct: async (id, data) => {
    const svc = getLibraryService();
    await svc.updateProduct(id, data);
    await get().loadAll();
  },
  deleteProduct: async (id) => {
    const svc = getLibraryService();
    await svc.deleteProduct(id);
    await get().loadAll();
  },

  createComplianceRule: async (data) => {
    const svc = getLibraryService();
    await svc.createComplianceRule(data);
    invalidateComplianceRulesCache();
    await get().loadAll();
  },
  updateComplianceRule: async (id, data) => {
    const svc = getLibraryService();
    await svc.updateComplianceRule(id, data);
    invalidateComplianceRulesCache();
    await get().loadAll();
  },
  deleteComplianceRule: async (id) => {
    const svc = getLibraryService();
    await svc.deleteComplianceRule(id);
    invalidateComplianceRulesCache();
    await get().loadAll();
  },

  createContentAsset: async (data) => {
    const svc = getLibraryService();
    await svc.createContentAsset(data);
    await get().loadAll();
  },
  updateContentAsset: async (id, data) => {
    const svc = getLibraryService();
    await svc.updateContentAsset(id, data);
    await get().loadAll();
  },
  deleteContentAsset: async (id) => {
    const svc = getLibraryService();
    await svc.deleteContentAsset(id);
    await get().loadAll();
  },

  createViolationCase: async (data) => {
    const svc = getLibraryService();
    await svc.createViolationCase(data);
    await get().loadAll();
  },
  updateViolationCase: async (id, data) => {
    const svc = getLibraryService();
    await svc.updateViolationCase(id, data);
    await get().loadAll();
  },
  deleteViolationCase: async (id) => {
    const svc = getLibraryService();
    await svc.deleteViolationCase(id);
    await get().loadAll();
  },
}));
