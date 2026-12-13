"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";
import { MainSidebar } from "./components/main-sidebar";
import { CustomersView } from "./components/customers-view";
import { BranchesView } from "./components/branches-view";
import { BanksView } from "./components/banks-view";
import {
  MeasurementUnitsView,
  type MeasurementUnit,
} from "./components/measurement-units-view";
import { AuditView } from "./components/audit-view";
import { AdminTabs, type AdminSection } from "./components/admin-tabs";
import { FloorPlansView } from "./components/restaurant/floor-plan/floor-plans-view";
import { KitchenDisplayView } from "./components/restaurant/kitchen-display/kitchen-display-view";
import { DeliveryDriverView } from "./components/restaurant/delivery/delivery-driver-view";
import { RestaurantReportsView } from "./components/restaurant/reports/restaurant-reports-view";

type AuthUser = {
  id?: string;
  businessId?: string;
  email?: string;
  firstName: string;
  lastName: string;
  permissions?: string[];
  roles?: string[];
  branches: Array<{ id: string; name: string; code?: string }>;
};

type UnitOfMeasure = string;

function rememberAuthenticatedUser(user: AuthUser) {
  if (typeof window === "undefined") return user;
  window.localStorage.setItem("nexorest.sessionExpected", "1");
  window.sessionStorage.setItem(
    "nexorest.permissions",
    JSON.stringify(user.permissions ?? []),
  );
  const storageKey = `nexorest.activeBranch.${user.businessId ?? user.id ?? "user"}`;
  const rememberedBranchId = window.localStorage.getItem(storageKey);
  const selected =
    user.branches.find((branch) => branch.id === rememberedBranchId) ??
    user.branches[0];
  if (selected) window.localStorage.setItem(storageKey, selected.id);
  return {
    ...user,
    branches: selected
      ? [
          selected,
          ...user.branches.filter((branch) => branch.id !== selected.id),
        ]
      : user.branches,
  };
}

type CatalogProduct = {
  id: string;
  internalCode: string;
  barcode?: string | null;
  name: string;
  description?: string | null;
  purchasePrice: string | number;
  profitMargin: string | number;
  salePrice: string | number;
  taxRate: string | number;
  taxExempt: boolean;
  status: string;
  availableForSale: boolean;
  requiresPreparation: boolean;
  preparationStation: "KITCHEN" | "BAR" | "GRILL" | "DESSERT";
  inventoryUnit: UnitOfMeasure;
  saleUnit: UnitOfMeasure;
  saleUnitFactor: string | number;
  allowFractionalSale: boolean;
  presentation?: string | null;
  category: { id: string; name: string };
  inventory: Array<{
    quantity: string | number;
    minimumQuantity: string | number;
  }>;
  recipeItems?: Array<{
    ingredientProductId: string;
    quantity: string | number;
    ingredient: { id: string; internalCode: string; name: string; inventoryUnit: string; purchasePrice: string | number };
  }>;
  modifierGroups?: Array<{
    id: string; name: string; required: boolean; minSelections: number; maxSelections: number;
    options: Array<{ id: string; name: string; priceDelta: string | number }>;
  }>;
};

type CatalogCategory = {
  id: string;
  name: string;
  active: boolean;
  _count?: { products: number };
};
type InventoryMovement = {
  id: string;
  type: string;
  quantity: string | number;
  previousQuantity: string | number;
  resultingQuantity: string | number;
  status: string;
  reason?: string | null;
  createdAt: string;
  responsibleName: string;
  product: { id: string; internalCode: string; name: string };
};
type InventoryEntry = {
  id: string;
  number: string;
  reference?: string | null;
  source?: string | null;
  notes?: string | null;
  status: string;
  createdAt: string;
  responsibleName: string;
  items: Array<{
    id: string;
    quantity: string | number;
    unitCost?: string | number | null;
    product: { id: string; internalCode: string; name: string };
  }>;
};
type InventoryCount = {
  id: string;
  number: string;
  status: string;
  createdAt: string;
  items: Array<{
    id: string;
    expectedQuantity: string | number;
    countedQuantity: string | number;
    difference: string | number;
    product: { id: string; internalCode: string; name: string };
  }>;
};
type BusinessSettings = {
  legalName: string;
  commercialName?: string | null;
  taxId?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  logoUrl?: string | null;
  defaultCurrency: string;
  exchangeRate: string | number;
  timezone: string;
  receiptPaperWidth: number;
  receiptMessage?: string | null;
  ivaRate?: string | number;
  taxesEnabled?: boolean;
};
type SalesSetup = {
  business: BusinessSettings & {
    exchangeRate: string | number;
    ivaRate: string | number;
    taxesEnabled: boolean;
  };
  paymentMethods: Array<{
    id: string;
    code: string;
    name: string;
    kind: "CASH" | "BANK_TRANSFER" | "POS" | "OTHER";
  }>;
  banks: Array<{ id: string; name: string }>;
  terminals: Array<{
    id: string;
    bankId: string;
    code: string;
    name: string;
    bank: { id: string; name: string };
  }>;
  customers: Array<{
    id: string;
    name: string;
    taxId?: string | null;
    phone?: string | null;
    email?: string | null;
  }>;
};
type SalesInvoice = {
  id: string;
  number: string;
  status: string;
  currency: "NIO" | "USD";
  exchangeRate: string | number;
  subtotal: string | number;
  discountTotal: string | number;
  taxTotal: string | number;
  total: string | number;
  tipAmount?: string | number;
  tipWaiter?: { firstName: string; lastName: string } | null;
  changeAmount: string | number;
  createdAt: string;
  paidAt?: string | null;
  customer?: { name?: string | null } | null;
  createdBy?: { firstName: string; lastName: string };
  items: Array<{
    id: string;
    quantity: string | number;
    saleUnit: UnitOfMeasure;
    saleUnitFactor: string | number;
    unitPrice: string | number;
    discountPercent: string | number;
    discountAmount: string | number;
    taxRate: string | number;
    taxAmount: string | number;
    lineTotal: string | number;
    product: { name: string; internalCode: string };
  }>;
  payments: Array<{
    id: string;
    amount: string | number;
    cardType?: string | null;
    reference?: string | null;
    paymentMethod: { name: string };
    bank?: { name: string } | null;
    posTerminal?: { name: string } | null;
  }>;
  discounts: Array<{
    id: string;
    scope: string;
    percent: string | number;
    amount: string | number;
    reason: string;
  }>;
  returns?: Array<{
    items: Array<{ invoiceItemId: string; quantity: string | number }>;
  }>;
};

type CashData = {
  registers: Array<{ id: string; code: string; name: string }>;
  openSession: {
    id: string;
    openedAt: string;
    openingAmount: string | number;
    expectedCash: string | number;
    cashRegister: { name: string };
    movements: Array<{
      id: string;
      type: string;
      amount: string | number;
      reason?: string | null;
      createdAt: string;
    }>;
    invoices: Array<{
      id: string;
      number: string;
      total: string | number;
      createdAt: string;
    }>;
  } | null;
  recentSessions: Array<{
    id: string;
    openedAt: string;
    closedAt?: string | null;
    openingAmount: string | number;
    expectedCash?: string | number | null;
    countedCash?: string | number | null;
    difference?: string | number | null;
    status: string;
    cashRegister: { name: string };
  }>;
};

type SuspendedSale = {
  id: string;
  label: string;
  createdAt: string;
  data: {
    currency?: "NIO" | "USD";
    customerId?: string;
    invoiceDiscount?: number;
    invoiceDiscountReason?: string;
    items?: Array<{
      lineId?: string;
      productId: string;
      quantity: number;
      discountPercent: number;
      discountReason: string;
      notes?: string;
      modifiers?: Array<{ optionId: string; groupName: string; optionName: string; priceDelta: number }>;
    }>;
    payments?: Array<{
      paymentMethodId: string;
      amount: number;
      bankId: string;
      posTerminalId: string;
      cardType: "DEBIT" | "CREDIT";
      reference: string;
    }>;
  };
};

type SalesHistoryData = {
  items: SalesInvoice[];
  business: BusinessSettings;
  pagination: {
    page: number;
    pageSize: number;
    totalRecords: number;
    totalPages: number;
  };
  totals: {
    subtotal: string | number;
    discounts: string | number;
    taxes: string | number;
    total: string | number;
  };
  filters: {
    users: Array<{ id: string; firstName: string; lastName: string }>;
    paymentMethods: Array<{ id: string; name: string }>;
  };
};
type ProductReportData = {
  business: BusinessSettings;
  products: Array<{
    productId: string;
    internalCode: string;
    name: string;
    category: string;
    soldQuantity: number;
    returnedQuantity: number;
    netQuantity: number;
    netSales: number;
    cost: number;
    estimatedProfit: number;
  }>;
  totals: {
    soldQuantity: number;
    returnedQuantity: number;
    netQuantity: number;
    netSales: number;
    cost: number;
    estimatedProfit: number;
  };
};
type InventoryReportData = {
  business: BusinessSettings;
  products: Array<{
    id: string;
    internalCode: string;
    barcode?: string | null;
    name: string;
    productStatus: string;
    inventoryUnit: UnitOfMeasure;
    presentation?: string | null;
    category: { id: string; name: string };
    quantity: number;
    minimumQuantity: number;
    unitCost: number;
    inventoryValue: number;
    stockLevel: StockAlertLevel;
    lastMovementAt?: string | null;
  }>;
  categories: Array<{ id: string; name: string }>;
  totals: { products: number; units: number; value: number; alerts: number };
};
type CashReportData = {
  business: BusinessSettings;
  sessions: Array<{
    id: string;
    register: string;
    openedBy: string;
    closedBy?: string | null;
    openedAt: string;
    closedAt?: string | null;
    status: string;
    openingAmount: number;
    expectedCash: number;
    countedCash?: number | null;
    difference?: number | null;
    invoiceCount: number;
    salesTotal: number;
    cashSales: number;
    income: number;
    withdrawals: number;
    expenses: number;
    returns: number;
    adjustments: number;
  }>;
  totals: {
    sessions: number;
    salesTotal: number;
    cashSales: number;
    differences: number;
    expenses: number;
  };
};
type ReportsDashboardData = {
  currency: "NIO" | "USD";
  periodDays: number;
  summary: {
    invoices: number;
    totalSales: number;
    estimatedProfit: number;
    inventoryAlerts: number;
    cashDifference: number;
  };
  dailySales: Array<{ date: string; total: number }>;
  paymentMethods: Array<{ name: string; total: number }>;
  topProducts: Array<{ name: string; quantity: number; sales: number }>;
};

type AdminData = {
  users: Array<{
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    status: string;
    roles: Array<{ role: { id: string; name: string } }>;
    branches: Array<{ branch: { id: string; name: string } }>;
  }>;
  roles: Array<{
    id: string;
    code: string;
    name: string;
    description?: string | null;
    permissions: Array<{
      permission: { id: string; code: string; name: string };
    }>;
    _count: { users: number };
  }>;
  permissions: Array<{
    id: string;
    code: string;
    name: string;
    description?: string | null;
  }>;
  branches: Array<{
    id: string;
    name: string;
    code: string;
    address?: string | null;
    phone?: string | null;
    active: boolean;
    _count: { users: number; registers: number; invoices: number };
  }>;
  banks: Array<{
    id: string;
    name: string;
    active: boolean;
    _count: { terminals: number };
  }>;
  terminals: Array<{
    id: string;
    code: string;
    name: string;
    active: boolean;
    bankId: string;
    branchId: string;
    bank: { id: string; name: string };
    branch: { id: string; name: string };
  }>;
  paymentMethods: Array<{
    id: string;
    code: string;
    name: string;
    kind: "CASH" | "BANK_TRANSFER" | "POS" | "OTHER";
    active: boolean;
    _count: { payments: number; returnRefunds: number };
  }>;
  cashRegisters: Array<{
    id: string;
    branchId: string;
    code: string;
    name: string;
    active: boolean;
    branch: { id: string; name: string };
    _count: { sessions: number };
  }>;
  invoiceSequences: Array<{
    id: string;
    branchId: string;
    series: string;
    next: number;
    branch: { id: string; name: string };
  }>;
  customers: Array<{
    id: string;
    name: string;
    taxId?: string | null;
    phone?: string | null;
    email?: string | null;
    active: boolean;
    _count: { invoices: number };
  }>;
  business: BusinessSettings & {
    taxesEnabled: boolean;
    ivaRate: string | number;
  };
  measurementUnits: MeasurementUnit[];
};

const apiUrl =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3011/api/v1";
const unitOptions: Array<{
  value: UnitOfMeasure;
  label: string;
  abbreviation: string;
}> = [
  { value: "UNIT", label: "Unidad", abbreviation: "unid." },
  { value: "GRAM", label: "Gramo", abbreviation: "g" },
  { value: "KILOGRAM", label: "Kilogramo", abbreviation: "kg" },
  { value: "POUND", label: "Libra", abbreviation: "lb" },
  { value: "OUNCE", label: "Onza", abbreviation: "oz" },
  { value: "MILLILITER", label: "Mililitro", abbreviation: "ml" },
  { value: "LITER", label: "Litro", abbreviation: "L" },
  { value: "FLUID_OUNCE", label: "Onza líquida", abbreviation: "fl oz" },
  { value: "METER", label: "Metro", abbreviation: "m" },
  { value: "CENTIMETER", label: "Centímetro", abbreviation: "cm" },
  { value: "DOZEN", label: "Docena", abbreviation: "doc." },
  { value: "BOX", label: "Caja", abbreviation: "caja" },
  { value: "PACKAGE", label: "Paquete", abbreviation: "paq." },
];
function unitLabel(unit: UnitOfMeasure, abbreviated = true) {
  const option = unitOptions.find((item) => item.value === unit);
  return abbreviated ? (option?.abbreviation ?? unit) : (option?.label ?? unit);
}
function formatMeasuredQuantity(value: string | number, unit: UnitOfMeasure) {
  return `${Number(value).toFixed(2)} ${unitLabel(unit)}`;
}
let sessionRefresh: Promise<boolean> | null = null;
let sessionInvalid = false;

async function authenticatedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
) {
  const requestInit = { ...init, credentials: "include" as const };
  let response = await fetch(input, requestInit);
  if (response.status !== 401) {
    sessionInvalid = false;
    return response;
  }
  if (sessionInvalid) return response;

  sessionRefresh ??= fetch(`${apiUrl}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  })
    .then((refreshResponse) => {
      sessionInvalid = !refreshResponse.ok;
      if (sessionInvalid && typeof window !== "undefined")
        window.dispatchEvent(new Event("nexorest:session-expired"));
      return refreshResponse.ok;
    })
    .catch(() => false)
    .finally(() => {
      sessionRefresh = null;
    });
  if (await sessionRefresh) response = await fetch(input, requestInit);
  return response;
}

type StockAlertLevel =
  | "OUT_OF_STOCK"
  | "BELOW_MINIMUM"
  | "AT_MINIMUM"
  | "NEAR_MINIMUM"
  | "HEALTHY";

function getStockAlert(
  quantity: number,
  minimum: number,
): { level: StockAlertLevel; label: string; className: string } {
  if (quantity <= 0)
    return {
      level: "OUT_OF_STOCK",
      label: "Sin existencia",
      className: "alert-critical",
    };
  if (minimum <= 0)
    return {
      level: "HEALTHY",
      label: "Disponible",
      className: "alert-healthy",
    };
  if (quantity < minimum)
    return {
      level: "BELOW_MINIMUM",
      label: "Debajo del mínimo",
      className: "alert-critical",
    };
  if (quantity === minimum)
    return {
      level: "AT_MINIMUM",
      label: "En el mínimo",
      className: "alert-warning",
    };
  if (quantity <= minimum * 1.2)
    return {
      level: "NEAR_MINIMUM",
      label: "Cerca del mínimo",
      className: "alert-near",
    };
  return { level: "HEALTHY", label: "Disponible", className: "alert-healthy" };
}

export default function HomePage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeView, setActiveView] = useState("dashboard");
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [measurementUnits, setMeasurementUnits] = useState<MeasurementUnit[]>(
    [],
  );
  const [inventoryMovements, setInventoryMovements] = useState<
    InventoryMovement[]
  >([]);
  const [inventoryEntries, setInventoryEntries] = useState<InventoryEntry[]>(
    [],
  );
  const [inventoryCounts, setInventoryCounts] = useState<InventoryCount[]>([]);
  const [salesSetup, setSalesSetup] = useState<SalesSetup | null>(null);
  const [salesHistory, setSalesHistory] = useState<SalesInvoice[]>([]);
  const [salesLoading, setSalesLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [cashData, setCashData] = useState<CashData | null>(null);
  const [cashLoading, setCashLoading] = useState(false);

  useEffect(() => {
    const expireSession = () => {
      setUser(null);
      window.localStorage.removeItem("nexorest.sessionExpected");
      window.sessionStorage.removeItem("nexorest.permissions");
    };
    window.addEventListener("nexorest:session-expired", expireSession);
    return () => window.removeEventListener("nexorest:session-expired", expireSession);
  }, []);

  useEffect(() => {
    if (window.localStorage.getItem("nexorest.sessionExpected") !== "1") {
      setAuthLoading(false);
      return;
    }
    let active = true;
    const timeout = window.setTimeout(() => {
      if (active) setAuthLoading(false);
    }, 8000);
    authenticatedFetch(`${apiUrl}/auth/me`)
      .then(async (response) => {
        if (active && response.ok) {
          const result = (await response.json()) as { user?: AuthUser };
          if (result.user) setUser(rememberAuthenticatedUser(result.user));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        window.clearTimeout(timeout);
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const renewSession = () => {
      void fetch(`${apiUrl}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      })
        .then(async (response) => {
          if (response.ok) {
            sessionInvalid = false;
            const result = (await response.json()) as { user?: AuthUser };
            if (result.user) setUser(rememberAuthenticatedUser(result.user));
            return;
          }
          if (response.status === 401) {
            sessionInvalid = true;
            setUser(null);
            window.localStorage.removeItem("nexorest.sessionExpected");
            window.sessionStorage.removeItem("nexorest.permissions");
          }
        })
        .catch(() => undefined);
    };
    const interval = window.setInterval(renewSession, 10 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") renewSession();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user]);

  useEffect(() => {
    if (!user || user.branches.length < 2) return;
    const chooseBranch = async (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest(".branch-selector")) return;
      const result = await Swal.fire({
        title: "Cambiar sucursal",
        input: "select",
        inputOptions: Object.fromEntries(
          user.branches.map((branch) => [
            branch.id,
            `${branch.code ? `${branch.code} · ` : ""}${branch.name}`,
          ]),
        ),
        inputValue: user.branches[0]?.id,
        showCancelButton: true,
        confirmButtonText: "Cambiar",
        cancelButtonText: "Cancelar",
      });
      if (
        !result.isConfirmed ||
        !result.value ||
        result.value === user.branches[0]?.id
      )
        return;
      const selected = user.branches.find(
        (branch) => branch.id === result.value,
      );
      if (!selected) return;
      window.localStorage.setItem(
        `nexorest.activeBranch.${user.businessId ?? user.id ?? "user"}`,
        selected.id,
      );
      setUser({
        ...user,
        branches: [
          selected,
          ...user.branches.filter((branch) => branch.id !== selected.id),
        ],
      });
      setActiveView("dashboard");
      setProducts([]);
      setInventoryMovements([]);
      setInventoryEntries([]);
      setInventoryCounts([]);
      setSalesSetup(null);
      setSalesHistory([]);
      setCashData(null);
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: `Sucursal activa: ${selected.name}`,
        showConfirmButton: false,
        timer: 1800,
      });
    };
    document.addEventListener("click", chooseBranch);
    return () => document.removeEventListener("click", chooseBranch);
  }, [user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const result = (await response.json()) as {
        user?: AuthUser;
        message?: string;
      };
      if (!response.ok || !result.user) {
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(", ")
            : (result.message ?? "No se pudo iniciar sesión."),
        );
      }
      sessionInvalid = false;
      setUser(rememberAuthenticatedUser(result.user));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "No se pudo conectar con el API.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch(`${apiUrl}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setUser(null);
      window.localStorage.removeItem("nexorest.sessionExpected");
      window.sessionStorage.removeItem("nexorest.permissions");
      setLoggingOut(false);
    }
  }

  async function openCatalog() {
    setActiveView("inventory");
    setCatalogLoading(true);
    try {
      const [
        productsResponse,
        categoriesResponse,
        movementsResponse,
        entriesResponse,
        countsResponse,
        unitsResponse,
      ] = await Promise.all([
        authenticatedFetch(
          `${apiUrl}/catalog/products?branchId=${user?.branches[0]?.id ?? ""}`,
        ),
        authenticatedFetch(`${apiUrl}/catalog/categories`),
        authenticatedFetch(
          `${apiUrl}/catalog/inventory-movements?branchId=${user?.branches[0]?.id ?? ""}`,
        ),
        authenticatedFetch(
          `${apiUrl}/catalog/inventory-entries?branchId=${user?.branches[0]?.id ?? ""}`,
        ),
        authenticatedFetch(
          `${apiUrl}/catalog/inventory-counts?branchId=${user?.branches[0]?.id ?? ""}`,
        ),
        authenticatedFetch(`${apiUrl}/catalog/measurement-units`),
      ]);
      if (productsResponse.ok)
        setProducts((await productsResponse.json()) as CatalogProduct[]);
      if (categoriesResponse.ok)
        setCategories((await categoriesResponse.json()) as CatalogCategory[]);
      if (movementsResponse.ok)
        setInventoryMovements(
          (await movementsResponse.json()) as InventoryMovement[],
        );
      if (entriesResponse.ok)
        setInventoryEntries((await entriesResponse.json()) as InventoryEntry[]);
      if (countsResponse.ok)
        setInventoryCounts((await countsResponse.json()) as InventoryCount[]);
      if (unitsResponse.ok)
        setMeasurementUnits((await unitsResponse.json()) as MeasurementUnit[]);
    } finally {
      setCatalogLoading(false);
    }
  }

  async function openAdmin() {
    setActiveView("admin");
    setAdminLoading(true);
    setAdminError("");
    try {
      const response = await authenticatedFetch(`${apiUrl}/admin/access`);
      const result = (await response.json().catch(() => ({}))) as AdminData & {
        message?: string;
      };
      if (!response.ok)
        throw new Error(result.message ?? "No se pudo cargar Administración.");
      setAdminData({
        ...result,
        users: result.users ?? [],
        roles: result.roles ?? [],
        permissions: result.permissions ?? [],
        measurementUnits: result.measurementUnits ?? [],
        banks: result.banks ?? [],
        customers: result.customers ?? [],
        branches: (result.branches ?? []).map((branch) => ({
          ...branch,
          active: branch.active ?? true,
          _count: branch._count ?? { users: 0, registers: 0, invoices: 0 },
        })),
      });
    } catch (requestError) {
      setAdminData(null);
      setAdminError(
        requestError instanceof Error
          ? requestError.message
          : "No se pudo conectar con la API.",
      );
    } finally {
      setAdminLoading(false);
    }
  }

  async function openCustomers() {
    await openAdmin();
    setActiveView("customers");
  }

  async function openSales() {
    if (user?.permissions?.includes('restaurant.delivery.read') && !user.permissions.includes('sales.create') && !user.permissions.includes('restaurant.orders.manage')) {
      setActiveView("delivery");
      return;
    }
    if (user?.permissions?.some((permission) => ['restaurant.kitchen.read', 'restaurant.kitchen.manage'].includes(permission)) && !user.permissions.includes('sales.create')) {
      setActiveView("kitchen");
      return;
    }
    setActiveView("sales");
    setSalesLoading(true);
    try {
      const branchId = user?.branches[0]?.id ?? "";
      const [productsResponse, setupResponse, historyResponse] =
        await Promise.all([
          authenticatedFetch(`${apiUrl}/catalog/products?branchId=${branchId}`),
          authenticatedFetch(`${apiUrl}/sales/setup?branchId=${branchId}`),
          authenticatedFetch(`${apiUrl}/sales?branchId=${branchId}`),
        ]);
      if (productsResponse.ok)
        setProducts((await productsResponse.json()) as CatalogProduct[]);
      if (setupResponse.ok)
        setSalesSetup((await setupResponse.json()) as SalesSetup);
      if (historyResponse.ok)
        setSalesHistory((await historyResponse.json()) as SalesInvoice[]);
    } finally {
      setSalesLoading(false);
    }
  }

  async function openCash() {
    setActiveView("cash");
    setCashLoading(true);
    try {
      const response = await authenticatedFetch(
        `${apiUrl}/cash?branchId=${user?.branches[0]?.id ?? ""}`,
      );
      const result = (await response.json().catch(() => ({}))) as CashData & {
        message?: string;
      };
      if (!response.ok)
        throw new Error(result.message ?? "No se pudo cargar Caja.");
      setCashData(result);
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo abrir Caja",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
      setActiveView("dashboard");
    } finally {
      setCashLoading(false);
    }
  }

  if (user) {
    if (activeView === "kitchen") return <KitchenDisplayView user={user} apiUrl={apiUrl} request={authenticatedFetch} onBack={() => setActiveView("dashboard")} onSales={openSales} onInventory={openCatalog} onCash={openCash} onReports={() => setActiveView("sales-history")} onCustomers={openCustomers} onAdmin={openAdmin} onLogout={handleLogout} />;
    if (activeView === "delivery") return <DeliveryDriverView user={user} apiUrl={apiUrl} request={authenticatedFetch} onBack={() => setActiveView("dashboard")} onLogout={handleLogout} />;
    if (activeView === "restaurant-reports") return <RestaurantReportsView user={user} apiUrl={apiUrl} request={authenticatedFetch} onBack={() => setActiveView("dashboard")} onSales={openSales} onLogout={handleLogout} />;
    if (activeView === "customers")
      return adminData ? (
        <CustomersView
          user={user}
          customers={adminData.customers}
          apiUrl={apiUrl}
          request={authenticatedFetch}
          onBack={() => setActiveView("dashboard")}
          onSales={openSales}
          onInventory={openCatalog}
          onCash={openCash}
          onReports={() => setActiveView("sales-history")}
          onAdmin={openAdmin}
          onRefresh={openCustomers}
          onLogout={handleLogout}
        />
      ) : (
        <AdminStatusView
          loading={adminLoading}
          error={adminError}
          onRetry={openCustomers}
          onBack={() => setActiveView("dashboard")}
        />
      );
    if (activeView === "admin")
      return adminData ? (
        <AdminView
          user={user}
          data={adminData}
          loading={adminLoading}
          onBack={() => setActiveView("dashboard")}
          onSales={openSales}
          onInventory={openCatalog}
          onCash={openCash}
          onReports={() => setActiveView("sales-history")}
          onCustomers={openCustomers}
          onRefresh={openAdmin}
          onLogout={handleLogout}
        />
      ) : (
        <AdminStatusView
          loading={adminLoading}
          error={adminError}
          onRetry={openAdmin}
          onBack={() => setActiveView("dashboard")}
        />
      );
    if (activeView === "inventory") {
      return (
        <InventoryView
          user={user}
          products={products}
          categories={categories}
          measurementUnits={measurementUnits}
          movements={inventoryMovements}
          entries={inventoryEntries}
          counts={inventoryCounts}
          loading={catalogLoading}
          onRefresh={openCatalog}
          onBack={() => setActiveView("dashboard")}
          onSales={openSales}
          onCash={openCash}
          onReports={() => setActiveView("sales-history")}
          onCustomers={openCustomers}
          onAdmin={openAdmin}
          onLogout={handleLogout}
        />
      );
    }
    if (activeView === "sales" && salesSetup)
      return (
        <SalesView
          user={user}
          products={products}
          setup={salesSetup}
          invoices={salesHistory}
          loading={salesLoading}
          onRefresh={openSales}
          onReports={() => setActiveView("sales-history")}
          onBack={() => setActiveView("dashboard")}
          onInventory={openCatalog}
          onCash={openCash}
          onCustomers={openCustomers}
          onAdmin={openAdmin}
          onKitchen={() => setActiveView("kitchen")}
          onLogout={handleLogout}
        />
      );
    if (activeView === "sales-history")
      return (
        <SalesHistoryView
          user={user}
          onProducts={() => setActiveView("product-report")}
          onInventoryReport={() => setActiveView("inventory-report")}
          onCashReport={() => setActiveView("cash-report")}
          onBack={() => setActiveView("sales")}
          onDashboard={() => setActiveView("dashboard")}
          onInventory={openCatalog}
          onCash={openCash}
          onCustomers={openCustomers}
          onAdmin={openAdmin}
          onLogout={handleLogout}
        />
      );
    if (activeView === "product-report")
      return (
        <ProductReportView
          user={user}
          onSales={openSales}
          onReports={() => setActiveView("sales-history")}
          onInventoryReport={() => setActiveView("inventory-report")}
          onCashReport={() => setActiveView("cash-report")}
          onDashboard={() => setActiveView("dashboard")}
          onInventory={openCatalog}
          onCash={openCash}
          onCustomers={openCustomers}
          onAdmin={openAdmin}
          onLogout={handleLogout}
        />
      );
    if (activeView === "inventory-report")
      return (
        <InventoryReportView
          user={user}
          onSalesReport={() => setActiveView("sales-history")}
          onProducts={() => setActiveView("product-report")}
          onCashReport={() => setActiveView("cash-report")}
          onSales={openSales}
          onDashboard={() => setActiveView("dashboard")}
          onInventory={openCatalog}
          onCash={openCash}
          onCustomers={openCustomers}
          onAdmin={openAdmin}
          onLogout={handleLogout}
        />
      );
    if (activeView === "cash-report")
      return (
        <CashReportView
          user={user}
          onSalesReport={() => setActiveView("sales-history")}
          onProducts={() => setActiveView("product-report")}
          onInventoryReport={() => setActiveView("inventory-report")}
          onSales={openSales}
          onDashboard={() => setActiveView("dashboard")}
          onInventory={openCatalog}
          onCash={openCash}
          onCustomers={openCustomers}
          onAdmin={openAdmin}
          onLogout={handleLogout}
        />
      );
    if (activeView === "dashboard" || activeView === "reports-dashboard")
      return (
        <ReportsDashboardView
          user={user}
          onSalesReport={() => setActiveView("sales-history")}
          onProducts={() => setActiveView("product-report")}
          onInventoryReport={() => setActiveView("inventory-report")}
          onCashReport={() => setActiveView("cash-report")}
          onRestaurantReport={() => setActiveView("restaurant-reports")}
          onSales={openSales}
          onDashboard={() => setActiveView("dashboard")}
          onInventory={openCatalog}
          onCash={openCash}
          onCustomers={openCustomers}
          onAdmin={openAdmin}
          onLogout={handleLogout}
        />
      );
    if (activeView === "cash" && cashData)
      return (
        <CashView
          user={user}
          data={cashData}
          loading={cashLoading}
          onRefresh={openCash}
          onBack={() => setActiveView("dashboard")}
          onSales={openSales}
          onInventory={openCatalog}
          onReports={() => setActiveView("sales-history")}
          onCustomers={openCustomers}
          onAdmin={openAdmin}
          onLogout={handleLogout}
        />
      );

    return (
      <main className="dashboard-shell">
        <MainSidebar
          active="dashboard"
          userName={`${user.firstName} ${user.lastName}`}
          userRole={user.roles?.[0] ?? "Usuario"}
          permissions={user.permissions ?? []}
          actions={{
            dashboard: () => setActiveView("dashboard"),
            sales: () => {
              void openSales();
            },
            inventory: () => {
              void openCatalog();
            },
            cash: () => {
              void openCash();
            },
            reports: () => setActiveView("sales-history"),
            customers: () => {
              void openCustomers();
            },
            admin: () => {
              void openAdmin();
            },
          }}
          onLogout={handleLogout}
          loggingOut={loggingOut}
        />
        <section className="dashboard-content">
          <header className="dashboard-header">
            <div>
              <p className="eyebrow">Domingo, 23 de agosto de 2026</p>
              <h1>Buenos días, {user.firstName}.</h1>
            </div>
            <div className="branch-selector">
              <span className="live-dot" />{" "}
              <span>{user.branches[0]?.name ?? "Sin sucursal"}</span>
              <span className="chevron">⌄</span>
            </div>
          </header>
          <div className="dashboard-rule" />
          <section className="metric-grid" aria-label="Indicadores del día">
            <article className="metric-card metric-featured">
              <div className="metric-top">
                <span>Ventas del día</span>
                <span className="metric-icon">↗</span>
              </div>
              <strong>C$ 24,860.00</strong>
              <small>
                <b>+12.8%</b> frente a ayer
              </small>
              <div className="sparkline">
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
            </article>
            <article className="metric-card">
              <div className="metric-top">
                <span>Transacciones</span>
                <span className="metric-icon">#</span>
              </div>
              <strong>186</strong>
              <small>
                <b>+18</b> desde ayer
              </small>
            </article>
            <article className="metric-card">
              <div className="metric-top">
                <span>Ticket promedio</span>
                <span className="metric-icon">C$</span>
              </div>
              <strong>C$ 133.66</strong>
              <small>
                Meta diaria <b>C$ 125.00</b>
              </small>
            </article>
            <article className="metric-card metric-alert">
              <div className="metric-top">
                <span>Stock por revisar</span>
                <span className="metric-icon">!</span>
              </div>
              <strong>08</strong>
              <small>productos bajo mínimo</small>
            </article>
          </section>
          <div className="dashboard-columns">
            <section className="activity-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Seguimiento</p>
                  <h2>Actividad reciente</h2>
                </div>
                <button type="button" className="text-action">
                  Ver todo →
                </button>
              </div>
              <div className="activity-list">
                <div className="activity-row">
                  <span className="activity-badge sale">↗</span>
                  <span>
                    <strong>Venta #004281</strong>
                    <small>Hace 4 minutos · POS-01</small>
                  </span>
                  <b>+ C$ 1,240.00</b>
                </div>
                <div className="activity-row">
                  <span className="activity-badge stock">+</span>
                  <span>
                    <strong>Entrada de inventario</strong>
                    <small>Hace 18 minutos · 24 productos</small>
                  </span>
                  <b className="neutral">Inventario</b>
                </div>
                <div className="activity-row">
                  <span className="activity-badge sale">↗</span>
                  <span>
                    <strong>Venta #004280</strong>
                    <small>Hace 26 minutos · POS-01</small>
                  </span>
                  <b>+ C$ 680.00</b>
                </div>
                <div className="activity-row">
                  <span className="activity-badge return">↩</span>
                  <span>
                    <strong>Devolución #00038</strong>
                    <small>Hace 42 minutos · Autorizada</small>
                  </span>
                  <b className="negative">- C$ 420.00</b>
                </div>
              </div>
            </section>
            <section className="quick-panel">
              <p className="eyebrow">Accesos rápidos</p>
              <h2>¿Qué necesitas hacer?</h2>
              <button type="button" className="quick-action">
                <span className="quick-icon coral">＋</span>
                <span>
                  <strong>Nueva venta</strong>
                  <small>Abrir punto de venta</small>
                </span>
                <span>→</span>
              </button>
              <button type="button" className="quick-action">
                <span className="quick-icon teal">⌕</span>
                <span>
                  <strong>Buscar producto</strong>
                  <small>Consultar catálogo y stock</small>
                </span>
                <span>→</span>
              </button>
              <button type="button" className="quick-action">
                <span className="quick-icon gold">▣</span>
                <span>
                  <strong>Ver caja</strong>
                  <small>Estado de caja actual</small>
                </span>
                <span>→</span>
              </button>
            </section>
          </div>
        </section>
      </main>
    );
  }

  if (authLoading)
    return (
      <main className="auth-loading">
        <span className="loading-spinner dark-spinner" />
        <p>Comprobando sesión...</p>
      </main>
    );

  return (
    <main className="login-shell">
      <section className="brand-panel">
        <div className="login-brand-mark">
          <span>NR</span>
          <strong>NexoRest</strong>
        </div>
        <div className="brand-copy">
          <p className="eyebrow">Hospitalidad en cada detalle</p>
          <h1>
            Tu restaurante,
            <br />
            <em>en armonía.</em>
          </h1>
          <p>
            Mesas, cocina, ventas e inventario conectados para que tú te
            concentres en crear experiencias memorables.
          </p>
          <div className="login-features">
            <span>Salones y mesas</span>
            <span>Ventas ágiles</span>
            <span>Control total</span>
          </div>
        </div>
        <p className="brand-footnote">Gestión inteligente para restaurantes</p>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <div className="panel-heading">
            <span className="login-welcome-icon">✦</span>
            <p className="eyebrow">Bienvenido de nuevo</p>
            <h2>Inicia sesión</h2>
            <p>Accede al centro de operaciones de tu restaurante.</p>
          </div>
          <form onSubmit={handleSubmit}>
            <label htmlFor="email">Correo electrónico</label>
            <div className="login-input-wrap">
              <span aria-hidden="true">@</span>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="nombre@restaurante.com"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <label htmlFor="password">Contraseña</label>
            <div className="login-input-wrap">
              <span aria-hidden="true">◇</span>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Ingresa tu contraseña"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            <button
              className="login-submit"
              type="submit"
              disabled={loading}
              aria-busy={loading}
            >
              {loading && (
                <span className="loading-spinner" aria-hidden="true" />
              )}
              <span>{loading ? "Verificando..." : "Entrar al sistema"}</span>
              <b aria-hidden="true">→</b>
            </button>
          </form>
          <p className="login-security">
            <span>●</span> Conexión segura y protegida
          </p>
        </div>
      </section>
    </main>
  );
}

function receiptText(value: unknown) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character] ?? character,
  );
}

const businessCurrencySymbol = (
  business?: Pick<BusinessSettings, "defaultCurrency">,
) => (business?.defaultCurrency === "USD" ? "US$" : "C$");
const saleStatusLabel = (status: string) =>
  ({
    PAID: "Pagada",
    VOIDED: "Anulada",
    PARTIALLY_RETURNED: "Devuelta parcialmente",
    FULLY_RETURNED: "Devuelta totalmente",
    DRAFT: "Borrador",
  })[status] ?? status;
const toBusinessCurrency = (
  value: string | number,
  invoice: Pick<SalesInvoice, "currency" | "exchangeRate">,
  business?: Pick<BusinessSettings, "defaultCurrency" | "exchangeRate">,
) => {
  const amount = Number(value);
  if (!business || invoice.currency === business.defaultCurrency) return amount;
  const rate = Number(invoice.exchangeRate) || Number(business.exchangeRate);
  return invoice.currency === "USD" && business.defaultCurrency === "NIO"
    ? amount * rate
    : amount / rate;
};

function downloadExcelCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  totalRow?: Array<string | number>,
) {
  const quote = (value: string | number) =>
    `"${String(value).replaceAll('"', '""')}"`;
  const content = [headers, ...rows, ...(totalRow ? [totalRow] : [])]
    .map((row) => row.map(quote).join(";"))
    .join("\r\n");
  const blob = new Blob([`\uFEFFsep=;\r\n${content}`], {
    type: "text/csv;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function printReportPdf(
  title: string,
  business: BusinessSettings | undefined,
  filters: string,
  metrics: Array<[string, string]>,
  headers: string[],
  rows: Array<Array<string | number>>,
) {
  const reportWindow = window.open(
    "",
    "nexorest-report-pdf",
    "width=1100,height=760",
  );
  if (!reportWindow) {
    void Swal.fire({
      icon: "warning",
      title: "Ventana bloqueada",
      text: "Permite ventanas emergentes para generar el PDF.",
    });
    return;
  }
  const cells = (row: Array<string | number>, tag: "td" | "th") =>
    row.map((value) => `<${tag}>${receiptText(value)}</${tag}>`).join("");
  reportWindow.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${receiptText(title)}</title><style>@page{size:letter landscape;margin:12mm}*{box-sizing:border-box}body{color:#102b3b;font:10px Arial,sans-serif;margin:0}.header{border-bottom:2px solid #167d86;display:flex;justify-content:space-between;padding-bottom:10px}.header h1{font-size:20px;margin:0}.header p{color:#647b86;margin:3px 0}.meta{text-align:right}.metrics{display:grid;grid-template-columns:repeat(${Math.max(1, metrics.length)},1fr);margin:14px 0}.metric{border:1px solid #dce6e9;padding:9px}.metric span{color:#718791;display:block;font-size:9px}.metric b{display:block;font-size:14px;margin-top:4px}table{border-collapse:collapse;width:100%}th{background:#edf4f4;color:#365762;font-size:8px;text-align:left;text-transform:uppercase}td,th{border-bottom:1px solid #dfe7e9;padding:6px 5px;vertical-align:top}tbody tr:nth-child(even){background:#f8fafb}.footer{color:#78909b;font-size:8px;margin-top:10px;text-align:center}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body><header class="header"><div><h1>${receiptText(business?.commercialName || business?.legalName || "NexoRest")}</h1><p>${receiptText(title)}</p><p>${receiptText(filters || "Todos los registros")}</p></div><div class="meta">${business?.taxId ? `<p>${receiptText(business.taxId)}</p>` : ""}${business?.address ? `<p>${receiptText(business.address)}</p>` : ""}<p>Generado: ${receiptText(new Date().toLocaleString("es-NI"))}</p></div></header><section class="metrics">${metrics.map(([label, value]) => `<div class="metric"><span>${receiptText(label)}</span><b>${receiptText(value)}</b></div>`).join("")}</section><table><thead><tr>${cells(headers, "th")}</tr></thead><tbody>${rows.map((row) => `<tr>${cells(row, "td")}</tr>`).join("")}</tbody></table><footer class="footer">NexoRest - Reporte administrativo</footer><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));</script></body></html>`,
  );
  reportWindow.document.close();
  reportWindow.focus();
}

function printProductsPdf(
  data: ProductReportData,
  filters: { search: string; dateFrom: string; dateTo: string },
) {
  const symbol = businessCurrencySymbol(data.business);
  const filterText = [
    filters.search && `Producto: ${filters.search}`,
    filters.dateFrom && `Desde: ${filters.dateFrom}`,
    filters.dateTo && `Hasta: ${filters.dateTo}`,
  ]
    .filter(Boolean)
    .join(" | ");
  printReportPdf(
    "Productos vendidos y rentabilidad",
    data.business,
    filterText,
    [
      ["Unidades netas", data.totals.netQuantity.toFixed(2)],
      ["Venta sin impuesto", `${symbol} ${data.totals.netSales.toFixed(2)}`],
      ["Costo", `${symbol} ${data.totals.cost.toFixed(2)}`],
      ["Utilidad", `${symbol} ${data.totals.estimatedProfit.toFixed(2)}`],
    ],
    [
      "Código",
      "Producto",
      "Categoría",
      "Vendidas",
      "Devueltas",
      "Neto",
      "Venta",
      "Costo",
      "Utilidad",
    ],
    data.products.map((product) => [
      product.internalCode,
      product.name,
      product.category,
      product.soldQuantity.toFixed(2),
      product.returnedQuantity.toFixed(2),
      product.netQuantity.toFixed(2),
      `${symbol} ${product.netSales.toFixed(2)}`,
      `${symbol} ${product.cost.toFixed(2)}`,
      `${symbol} ${product.estimatedProfit.toFixed(2)}`,
    ]),
  );
}
function printInventoryPdf(
  data: InventoryReportData,
  filters: { search: string; categoryId: string; stockLevel: string },
) {
  const symbol = businessCurrencySymbol(data.business);
  const filterText = [
    filters.search && `Producto: ${filters.search}`,
    filters.categoryId &&
      `Categoría: ${data.categories.find((item) => item.id === filters.categoryId)?.name}`,
    filters.stockLevel && `Nivel: ${filters.stockLevel}`,
  ]
    .filter(Boolean)
    .join(" | ");
  printReportPdf(
    "Inventario valorizado",
    data.business,
    filterText,
    [
      ["Productos", String(data.totals.products)],
      ["Unidades", data.totals.units.toFixed(2)],
      ["Valor", `${symbol} ${data.totals.value.toFixed(2)}`],
      ["Alertas", String(data.totals.alerts)],
    ],
    [
      "Código",
      "Producto",
      "Categoría",
      "Existencia",
      "Mínimo",
      "Nivel",
      "Costo",
      "Valor",
    ],
    data.products.map((product) => [
      product.internalCode,
      product.name,
      product.category.name,
      product.quantity.toFixed(2),
      product.minimumQuantity.toFixed(2),
      getStockAlert(product.quantity, product.minimumQuantity).label,
      `${symbol} ${product.unitCost.toFixed(2)}`,
      `${symbol} ${product.inventoryValue.toFixed(2)}`,
    ]),
  );
}
function printCashPdf(
  data: CashReportData,
  filters: { dateFrom: string; dateTo: string; status: string },
) {
  const symbol = businessCurrencySymbol(data.business);
  const filterText = [
    filters.dateFrom && `Desde: ${filters.dateFrom}`,
    filters.dateTo && `Hasta: ${filters.dateTo}`,
    filters.status && `Estado: ${filters.status}`,
  ]
    .filter(Boolean)
    .join(" | ");
  printReportPdf(
    "Caja y cierres",
    data.business,
    filterText,
    [
      ["Turnos", String(data.totals.sessions)],
      ["Ventas", `${symbol} ${data.totals.salesTotal.toFixed(2)}`],
      ["Efectivo", `${symbol} ${data.totals.cashSales.toFixed(2)}`],
      ["Diferencias", `${symbol} ${data.totals.differences.toFixed(2)}`],
    ],
    [
      "Caja",
      "Cajero",
      "Apertura",
      "Estado",
      "Facturas",
      "Ventas",
      "Efectivo",
      "Esperado",
      "Contado",
      "Diferencia",
    ],
    data.sessions.map((session) => [
      session.register,
      session.openedBy,
      new Date(session.openedAt).toLocaleString("es-NI"),
      session.status,
      session.invoiceCount,
      `${symbol} ${session.salesTotal.toFixed(2)}`,
      `${symbol} ${session.cashSales.toFixed(2)}`,
      `${symbol} ${session.expectedCash.toFixed(2)}`,
      session.countedCash == null
        ? "-"
        : `${symbol} ${session.countedCash.toFixed(2)}`,
      session.difference == null
        ? "-"
        : `${symbol} ${session.difference.toFixed(2)}`,
    ]),
  );
}

async function printThermalReceipt(
  invoice: SalesInvoice,
  business?: BusinessSettings,
) {
  const printWindow = window.open(
    "",
    "nexorest-thermal-receipt",
    "width=420,height=720",
  );
  if (!printWindow) {
    await Swal.fire({
      icon: "warning",
      title: "Ventana bloqueada",
      text: "Permite las ventanas emergentes para imprimir el comprobante.",
    });
    return;
  }
  printWindow.document.write(
    '<p style="font-family:sans-serif;padding:20px">Preparando comprobante...</p>',
  );
  const response = await authenticatedFetch(
    `${apiUrl}/sales/${invoice.id}/reprint`,
    { method: "POST" },
  );
  if (!response.ok) {
    printWindow.close();
    const result = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    await Swal.fire({
      icon: "error",
      title: "No se puede imprimir",
      text: result.message ?? "No tiene permiso para reimprimir.",
    });
    return;
  }
  const paid = invoice.payments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0,
  );
  const paperWidth = business?.receiptPaperWidth === 58 ? 58 : 80;
  const businessName =
    business?.commercialName || business?.legalName || "NexoRest";
  const currencySymbol = businessCurrencySymbol({
    defaultCurrency: invoice.currency,
  });
  const itemRows = invoice.items
    .map(
      (item) =>
        `<div class="item"><b>${receiptText(item.product.name)}</b><small>${receiptText(item.product.internalCode)}</small><div><span>${Number(item.quantity).toFixed(2)} ${receiptText(unitLabel(item.saleUnit))} x ${currencySymbol} ${Number(item.unitPrice).toFixed(2)}</span><strong>${currencySymbol} ${Number(item.lineTotal).toFixed(2)}</strong></div></div>`,
    )
    .join("") + (Number(invoice.tipAmount ?? 0) > 0 ? `<div class="item"><b>PROPINA</b><small>${receiptText(invoice.tipWaiter ? `${invoice.tipWaiter.firstName} ${invoice.tipWaiter.lastName}` : "Mesero asignado")}</small><div><span>Servicio</span><strong>${currencySymbol} ${Number(invoice.tipAmount).toFixed(2)}</strong></div></div>` : "");
  const paymentRows = invoice.payments
    .map(
      (payment) =>
        `<div class="row"><span>${receiptText(payment.paymentMethod.name)}</span><b>${currencySymbol} ${Number(payment.amount).toFixed(2)}</b></div>${payment.bank?.name || payment.reference ? `<small>${receiptText([payment.bank?.name, payment.reference ? `Ref. ${payment.reference}` : ""].filter(Boolean).join(" · "))}</small>` : ""}`,
    )
    .join("");
  const status =
    (
      {
        PAID: "PAGADA",
        VOIDED: "ANULADA",
        PARTIALLY_RETURNED: "DEVUELTA PARCIAL",
        FULLY_RETURNED: "DEVUELTA TOTAL",
      } as Record<string, string>
    )[invoice.status] ?? invoice.status;
  printWindow.document.open();
  printWindow.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${receiptText(invoice.number)}</title><style>@page{size:${paperWidth}mm auto;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;width:${paperWidth}mm;background:#fff;color:#000}body{font:10px/1.35 "Courier New",monospace;padding:3mm}.center{text-align:center}.brand{font-size:18px;letter-spacing:1px}.line{border-top:1px dashed #000;margin:2mm 0}.row{display:flex;justify-content:space-between;gap:2mm;margin:.8mm 0}.info .row span:first-child{flex:0 0 16mm}.info .row span:last-child{text-align:right}.item{margin-bottom:2mm}.item b,.item small{display:block}.item small,.payments small{font-size:9px}.item div{display:flex;justify-content:space-between;margin-top:.5mm}.total{border-top:1px solid #000;border-bottom:1px solid #000;font-size:14px;padding:1mm 0;margin:1.5mm 0}.footer{font-weight:bold;padding:1mm 0 3mm;text-align:center}@media screen{body{margin:auto;border:1px solid #ddd;min-height:100vh}}</style></head><body><header class="center"><b class="brand">${receiptText(businessName)}</b>${business?.taxId ? `<div>${receiptText(business.taxId)}</div>` : ``}${business?.address ? `<div>${receiptText(business.address)}</div>` : ``}${business?.phone ? `<div>Tel. ${receiptText(business.phone)}</div>` : ``}<div>Comprobante de venta</div></header><div class="line"></div><section class="info"><div class="row"><span>Factura:</span><span>${receiptText(invoice.number)}</span></div><div class="row"><span>Fecha:</span><span>${receiptText(new Date(invoice.paidAt ?? invoice.createdAt).toLocaleString("es-NI"))}</span></div><div class="row"><span>Cliente:</span><span>${receiptText(invoice.customer?.name ?? "Consumidor final")}</span></div><div class="row"><span>Cajero:</span><span>${receiptText(invoice.createdBy ? `${invoice.createdBy.firstName} ${invoice.createdBy.lastName}` : "No disponible")}</span></div><div class="row"><span>Moneda:</span><span>${receiptText(invoice.currency)}</span></div><div class="row"><span>Estado:</span><span>${receiptText(status)}</span></div></section><div class="line"></div>${itemRows}<div class="line"></div><div class="row"><span>Subtotal</span><span>${currencySymbol} ${Number(invoice.subtotal).toFixed(2)}</span></div><div class="row"><span>Descuentos</span><span>- ${currencySymbol} ${Number(invoice.discountTotal).toFixed(2)}</span></div><div class="row"><span>Impuestos</span><span>${currencySymbol} ${Number(invoice.taxTotal).toFixed(2)}</span></div><div class="row total"><b>TOTAL</b><b>${currencySymbol} ${Number(invoice.total).toFixed(2)}</b></div><div class="row"><span>Pagado</span><span>${currencySymbol} ${paid.toFixed(2)}</span></div><div class="row"><span>Cambio</span><span>${currencySymbol} ${Number(invoice.changeAmount).toFixed(2)}</span></div><div class="line"></div><section class="payments"><div class="center"><b>FORMA DE PAGO</b></div>${paymentRows}</section><div class="line"></div><footer class="footer">${receiptText(business?.receiptMessage || `Gracias por su compra`)}</footer><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),200));</script></body></html>`,
  );
  printWindow.document.close();
  printWindow.focus();
}

function ReportsDashboardView({
  user,
  onSalesReport,
  onProducts,
  onInventoryReport,
  onCashReport,
  onRestaurantReport,
  onSales,
  onDashboard,
  onInventory,
  onCash,
  onCustomers,
  onAdmin,
  onLogout,
}: {
  user: AuthUser;
  onSalesReport: () => void;
  onProducts: () => void;
  onInventoryReport: () => void;
  onCashReport: () => void;
  onRestaurantReport: () => void;
  onSales: () => Promise<void>;
  onDashboard: () => void;
  onInventory: () => Promise<void>;
  onCash: () => Promise<void>;
  onCustomers: () => Promise<void>;
  onAdmin: () => Promise<void>;
  onLogout: () => void;
}) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<ReportsDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    authenticatedFetch(
      `${apiUrl}/sales/reports-dashboard?branchId=${user.branches[0]?.id ?? ""}&days=${days}`,
    )
      .then(async (response) => {
        if (!response.ok) throw new Error("No se pudo cargar el panel.");
        setData((await response.json()) as ReportsDashboardData);
      })
      .catch(async (error) => {
        await Swal.fire({
          toast: true,
          position: "top-end",
          icon: "error",
          title: error instanceof Error ? error.message : "Error en el panel",
          showConfirmButton: false,
          timer: 3010,
        });
      })
      .finally(() => setLoading(false));
  }, [days, user.branches]);
  const maxDaily = Math.max(
    1,
    ...(data?.dailySales.map((item) => item.total) ?? [1]),
  );
  const maxPayment = Math.max(
    1,
    ...(data?.paymentMethods.map((item) => item.total) ?? [1]),
  );
  const maxProduct = Math.max(
    1,
    ...(data?.topProducts.map((item) => item.quantity) ?? [1]),
  );
  const currencySymbol = data?.currency === "USD" ? "US$" : "C$";
  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="dashboard"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onDashboard,
          sales: () => {
            void onSales();
          },
          inventory: () => {
            void onInventory();
          },
          cash: () => {
            void onCash();
          },
          reports: onSalesReport,
          customers: () => {
            void onCustomers();
          },
          admin: () => {
            void onAdmin();
          },
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content history-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" onClick={onSalesReport}>
              Ver reportes detallados →
            </button>
            <button className="back-action" onClick={onRestaurantReport}>Ver reporte restaurante →</button>
            <p className="eyebrow">Indicadores ejecutivos</p>
            <h1>Resumen</h1>
          </div>
          <label className="dashboard-period">
            Período
            <select
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              <option value="7">7 días</option>
              <option value="14">14 días</option>
              <option value="30">30 días</option>
              <option value="60">60 días</option>
              <option value="90">90 días</option>
            </select>
          </label>
        </header>
        <div className="dashboard-rule" />
        {loading ? (
          <div className="catalog-empty">
            <span className="loading-spinner dark-spinner" />
          </div>
        ) : (
          <>
            <div className="executive-metrics">
              <div>
                <span>Facturas</span>
                <strong>{data?.summary.invoices ?? 0}</strong>
              </div>
              <div>
                <span>Ventas</span>
                <strong>
                  {currencySymbol}{" "}
                  {Number(data?.summary.totalSales ?? 0).toFixed(2)}
                </strong>
              </div>
              <div>
                <span>Utilidad estimada</span>
                <strong>
                  {currencySymbol}{" "}
                  {Number(data?.summary.estimatedProfit ?? 0).toFixed(2)}
                </strong>
              </div>
              <div>
                <span>Alertas de inventario</span>
                <strong>{data?.summary.inventoryAlerts ?? 0}</strong>
              </div>
              <div>
                <span>Diferencia de caja</span>
                <strong>
                  {currencySymbol}{" "}
                  {Number(data?.summary.cashDifference ?? 0).toFixed(2)}
                </strong>
              </div>
            </div>
            <div className="report-chart-grid">
              <section className="report-chart daily-chart">
                <header>
                  <h2>Ventas diarias</h2>
                  <span>Últimos {days} días</span>
                </header>
                <div className="vertical-bars">
                  {data?.dailySales.map((item) => (
                    <div
                      className="vertical-bar"
                      key={item.date}
                      title={`${item.date}: ${currencySymbol} ${item.total.toFixed(2)}`}
                    >
                      <span
                        style={{
                          height: `${Math.max(2, (item.total / maxDaily) * 100)}%`,
                        }}
                      />
                      <small>
                        {new Date(`${item.date}T00:00:00`).toLocaleDateString(
                          "es-NI",
                          { day: "2-digit", month: "short" },
                        )}
                      </small>
                    </div>
                  ))}
                </div>
              </section>
              <section className="report-chart">
                <header>
                  <h2>Métodos de pago</h2>
                </header>
                <div className="horizontal-bars">
                  {data?.paymentMethods.map((item) => (
                    <div key={item.name}>
                      <label className="horizontal-bar-label">
                        <span>{item.name}</span>
                        <b>
                          {currencySymbol} {item.total.toFixed(2)}
                        </b>
                      </label>
                      <i className="horizontal-bar-track">
                        <span
                          style={{
                            width: `${(item.total / maxPayment) * 100}%`,
                          }}
                        />
                      </i>
                    </div>
                  ))}
                </div>
              </section>
              <section className="report-chart top-products-chart">
                <header>
                  <h2>Productos más vendidos</h2>
                </header>
                <div className="horizontal-bars">
                  {data?.topProducts.map((item) => (
                    <div key={item.name}>
                      <label className="horizontal-bar-label">
                        <span>{item.name}</span>
                        <b>{item.quantity.toFixed(2)} uds.</b>
                      </label>
                      <i className="horizontal-bar-track">
                        <span
                          className="gold-bar"
                          style={{
                            width: `${(item.quantity / maxProduct) * 100}%`,
                          }}
                        />
                      </i>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

function CashReportView({
  user,
  onSalesReport,
  onProducts,
  onInventoryReport,
  onSales,
  onDashboard,
  onInventory,
  onCash,
  onCustomers,
  onAdmin,
  onLogout,
}: {
  user: AuthUser;
  onSalesReport: () => void;
  onProducts: () => void;
  onInventoryReport: () => void;
  onSales: () => Promise<void>;
  onDashboard: () => void;
  onInventory: () => Promise<void>;
  onCash: () => Promise<void>;
  onCustomers: () => Promise<void>;
  onAdmin: () => Promise<void>;
  onLogout: () => void;
}) {
  const [filters, setFilters] = useState({
    dateFrom: "",
    dateTo: "",
    status: "",
  });
  const [data, setData] = useState<CashReportData | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        branchId: user.branches[0]?.id ?? "",
      });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      setLoading(true);
      authenticatedFetch(`${apiUrl}/cash/report?${params}`)
        .then(async (response) => {
          if (!response.ok)
            throw new Error(
              response.status === 403
                ? "No tiene permiso para consultar caja."
                : "No se pudo cargar el reporte de caja.",
            );
          setData((await response.json()) as CashReportData);
        })
        .catch(async (error) => {
          await Swal.fire({
            toast: true,
            position: "top-end",
            icon: "error",
            title:
              error instanceof Error ? error.message : "Error en el reporte",
            showConfirmButton: false,
            timer: 3010,
          });
        })
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters, user.branches]);
  const statusLabels: Record<string, string> = {
    OPEN: "Abierta",
    CLOSED: "Cerrada",
    WITH_DIFFERENCE: "Con diferencia",
  };
  const currencySymbol = businessCurrencySymbol(data?.business);
  function exportCash() {
    if (!data) return;
    const money = (value: number) => value.toFixed(2).replace(".", ",");
    downloadExcelCsv(
      `reporte-caja-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Caja",
        "Cajero",
        "Apertura",
        "Cierre",
        "Estado",
        "Facturas",
        `Ventas totales (${data.business.defaultCurrency})`,
        `Ventas efectivo (${data.business.defaultCurrency})`,
        `Monto inicial (${data.business.defaultCurrency})`,
        `Esperado (${data.business.defaultCurrency})`,
        `Contado (${data.business.defaultCurrency})`,
        `Diferencia (${data.business.defaultCurrency})`,
        "Ingresos",
        "Retiros",
        "Gastos",
        "Devoluciones",
      ],
      data.sessions.map((session) => [
        session.register,
        session.openedBy,
        new Date(session.openedAt).toLocaleString("es-NI"),
        session.closedAt
          ? new Date(session.closedAt).toLocaleString("es-NI")
          : "",
        statusLabels[session.status] ?? session.status,
        session.invoiceCount,
        money(session.salesTotal),
        money(session.cashSales),
        money(session.openingAmount),
        money(session.expectedCash),
        session.countedCash == null ? "" : money(session.countedCash),
        session.difference == null ? "" : money(session.difference),
        money(session.income),
        money(session.withdrawals),
        money(session.expenses),
        money(session.returns),
      ]),
      [
        "",
        "",
        "",
        "",
        "TOTALES",
        "",
        money(data.totals.salesTotal),
        money(data.totals.cashSales),
        "",
        "",
        "",
        money(data.totals.differences),
        "",
        "",
        money(data.totals.expenses),
        "",
      ],
    );
  }
  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="reports"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onDashboard,
          sales: () => {
            void onSales();
          },
          inventory: () => {
            void onInventory();
          },
          cash: () => {
            void onCash();
          },
          reports: onSalesReport,
          customers: () => {
            void onCustomers();
          },
          admin: () => {
            void onAdmin();
          },
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content history-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" onClick={onSalesReport}>
              ← Volver a ventas
            </button>
            <p className="eyebrow">Arqueos y movimientos</p>
            <h1>Reporte de caja</h1>
            <div className="report-export-actions">
              <button
                className="export-sales-button"
                type="button"
                disabled={!data?.sessions.length}
                onClick={exportCash}
              >
                ↓ Excel
              </button>
              <button
                className="export-sales-button"
                type="button"
                disabled={!data?.sessions.length}
                onClick={() => {
                  if (data) printCashPdf(data, filters);
                }}
              >
                ▣ PDF
              </button>
            </div>
          </div>
          <div className="branch-selector">
            <span className="live-dot" />
            {user.branches[0]?.name}
          </div>
        </header>
        <div className="dashboard-rule" />
        <div className="report-tabs">
          <button onClick={onSalesReport}>Ventas</button>
          <button onClick={onProducts}>Productos</button>
          <button onClick={onInventoryReport}>Inventario</button>
          <button className="active">Caja</button>
        </div>
        <section className="cash-report-filters">
          <label>
            Desde
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  dateFrom: event.target.value,
                }))
              }
            />
          </label>
          <label>
            Hasta
            <input
              type="date"
              value={filters.dateTo}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  dateTo: event.target.value,
                }))
              }
            />
          </label>
          <label>
            Estado
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  status: event.target.value,
                }))
              }
            >
              <option value="">Todos</option>
              <option value="OPEN">Abierta</option>
              <option value="CLOSED">Cerrada</option>
              <option value="WITH_DIFFERENCE">Con diferencia</option>
            </select>
          </label>
        </section>
        <div className="cash-report-metrics">
          <div>
            <span>Turnos</span>
            <strong>{data?.totals.sessions ?? 0}</strong>
          </div>
          <div>
            <span>Ventas totales</span>
            <strong>
              {currencySymbol} {Number(data?.totals.salesTotal ?? 0).toFixed(2)}
            </strong>
          </div>
          <div>
            <span>Ventas en efectivo</span>
            <strong>
              {currencySymbol} {Number(data?.totals.cashSales ?? 0).toFixed(2)}
            </strong>
          </div>
          <div>
            <span>Diferencias</span>
            <strong>
              {currencySymbol}{" "}
              {Number(data?.totals.differences ?? 0).toFixed(2)}
            </strong>
          </div>
        </div>
        <section className="cash-report-table">
          <div className="cash-report-row heading">
            <span>Caja / Cajero</span>
            <span>Apertura</span>
            <span>Estado</span>
            <span>Ventas</span>
            <span>Efectivo</span>
            <span>Esperado</span>
            <span>Contado</span>
            <span>Diferencia</span>
            <span>Gastos / Retiros</span>
          </div>
          {loading ? (
            <div className="catalog-empty">
              <span className="loading-spinner dark-spinner" />
            </div>
          ) : !data?.sessions.length ? (
            <div className="catalog-empty">
              <p>No hay turnos con estos filtros.</p>
            </div>
          ) : (
            data.sessions.map((session) => (
              <div className="cash-report-row" key={session.id}>
                <span>
                  <strong>{session.register}</strong>
                  <small>{session.openedBy}</small>
                </span>
                <span>
                  {new Date(session.openedAt).toLocaleString("es-NI")}
                  <small>
                    {session.closedAt
                      ? `Cierre: ${new Date(session.closedAt).toLocaleString("es-NI")}`
                      : ""}
                  </small>
                </span>
                <em
                  className={`cash-report-status status-${session.status.toLowerCase()}`}
                >
                  {statusLabels[session.status] ?? session.status}
                </em>
                <span>
                  {session.invoiceCount}
                  <small>
                    {currencySymbol} {session.salesTotal.toFixed(2)}
                  </small>
                </span>
                <strong>
                  {currencySymbol} {session.cashSales.toFixed(2)}
                </strong>
                <span>
                  {currencySymbol} {session.expectedCash.toFixed(2)}
                </span>
                <span>
                  {session.countedCash == null
                    ? "—"
                    : `${currencySymbol} ${session.countedCash.toFixed(2)}`}
                </span>
                <strong
                  className={
                    Number(session.difference ?? 0) === 0
                      ? "positive-profit"
                      : "negative-profit"
                  }
                >
                  {session.difference == null
                    ? "—"
                    : `${currencySymbol} ${session.difference.toFixed(2)}`}
                </strong>
                <span>
                  {currencySymbol}{" "}
                  {(session.expenses + session.withdrawals).toFixed(2)}
                  <small>
                    Ingresos {currencySymbol} {session.income.toFixed(2)} · Dev.{" "}
                    {currencySymbol} {session.returns.toFixed(2)}
                  </small>
                </span>
              </div>
            ))
          )}
        </section>
      </section>
    </main>
  );
}

function InventoryReportView({
  user,
  onSalesReport,
  onProducts,
  onCashReport,
  onSales,
  onDashboard,
  onInventory,
  onCash,
  onCustomers,
  onAdmin,
  onLogout,
}: {
  user: AuthUser;
  onSalesReport: () => void;
  onProducts: () => void;
  onCashReport: () => void;
  onSales: () => Promise<void>;
  onDashboard: () => void;
  onInventory: () => Promise<void>;
  onCash: () => Promise<void>;
  onCustomers: () => Promise<void>;
  onAdmin: () => Promise<void>;
  onLogout: () => void;
}) {
  const [filters, setFilters] = useState({
    search: "",
    categoryId: "",
    stockLevel: "",
  });
  const [data, setData] = useState<InventoryReportData | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        branchId: user.branches[0]?.id ?? "",
      });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      setLoading(true);
      authenticatedFetch(`${apiUrl}/catalog/inventory-report?${params}`)
        .then(async (response) => {
          if (!response.ok)
            throw new Error("No se pudo cargar el inventario valorizado.");
          setData((await response.json()) as InventoryReportData);
        })
        .catch(async (error) => {
          await Swal.fire({
            toast: true,
            position: "top-end",
            icon: "error",
            title:
              error instanceof Error ? error.message : "Error en el reporte",
            showConfirmButton: false,
            timer: 3010,
          });
        })
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters, user.branches]);
  const currencySymbol = businessCurrencySymbol(data?.business);
  function exportInventory() {
    if (!data) return;
    const number = (value: number) => value.toFixed(2).replace(".", ",");
    downloadExcelCsv(
      `inventario-valorizado-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Código",
        "Código de barras",
        "Producto",
        "Categoría",
        "Existencia",
        "Mínimo",
        "Nivel",
        `Costo unitario (${data.business.defaultCurrency})`,
        `Valor total (${data.business.defaultCurrency})`,
        "Último movimiento",
      ],
      data.products.map((product) => [
        product.internalCode,
        product.barcode ?? "",
        product.name,
        product.category.name,
        number(product.quantity),
        number(product.minimumQuantity),
        getStockAlert(product.quantity, product.minimumQuantity).label,
        number(product.unitCost),
        number(product.inventoryValue),
        product.lastMovementAt
          ? new Date(product.lastMovementAt).toLocaleDateString("es-NI")
          : "Sin movimientos",
      ]),
      [
        "",
        "",
        "",
        "TOTALES",
        number(data.totals.units),
        "",
        `${data.totals.alerts} alertas`,
        "",
        number(data.totals.value),
        "",
      ],
    );
  }
  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="reports"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onDashboard,
          sales: () => {
            void onSales();
          },
          inventory: () => {
            void onInventory();
          },
          cash: () => {
            void onCash();
          },
          reports: onSalesReport,
          customers: () => {
            void onCustomers();
          },
          admin: () => {
            void onAdmin();
          },
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content history-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" onClick={onSalesReport}>
              ← Volver a ventas
            </button>
            <p className="eyebrow">Existencias y reposición</p>
            <h1>Inventario valorizado</h1>
            <div className="report-export-actions">
              <button
                className="export-sales-button"
                type="button"
                disabled={!data?.products.length}
                onClick={exportInventory}
              >
                ↓ Excel
              </button>
              <button
                className="export-sales-button"
                type="button"
                disabled={!data?.products.length}
                onClick={() => {
                  if (data) printInventoryPdf(data, filters);
                }}
              >
                ▣ PDF
              </button>
            </div>
          </div>
          <div className="branch-selector">
            <span className="live-dot" />
            {user.branches[0]?.name}
          </div>
        </header>
        <div className="dashboard-rule" />
        <div className="report-tabs">
          <button type="button" onClick={onSalesReport}>
            Ventas
          </button>
          <button type="button" onClick={onProducts}>
            Productos
          </button>
          <button className="active" type="button">
            Inventario
          </button>
          <button type="button" onClick={onCashReport}>
            Caja
          </button>
        </div>
        <section className="inventory-report-filters">
          <label>
            Buscar producto
            <input
              value={filters.search}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  search: event.target.value,
                }))
              }
              placeholder="Nombre, código o barras"
            />
          </label>
          <label>
            Categoría
            <select
              value={filters.categoryId}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  categoryId: event.target.value,
                }))
              }
            >
              <option value="">Todas</option>
              {data?.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nivel de existencia
            <select
              value={filters.stockLevel}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  stockLevel: event.target.value,
                }))
              }
            >
              <option value="">Todos</option>
              <option value="OUT_OF_STOCK">Sin existencia</option>
              <option value="BELOW_MINIMUM">Debajo del mínimo</option>
              <option value="AT_MINIMUM">En el mínimo</option>
              <option value="NEAR_MINIMUM">Cerca del mínimo</option>
              <option value="HEALTHY">Disponible</option>
            </select>
          </label>
        </section>
        <div className="inventory-report-metrics">
          <div>
            <span>Productos</span>
            <strong>{data?.totals.products ?? 0}</strong>
          </div>
          <div>
            <span>Unidades</span>
            <strong>{Number(data?.totals.units ?? 0).toFixed(2)}</strong>
          </div>
          <div>
            <span>Valor del inventario</span>
            <strong>
              {currencySymbol} {Number(data?.totals.value ?? 0).toFixed(2)}
            </strong>
          </div>
          <div>
            <span>Con alerta</span>
            <strong>{data?.totals.alerts ?? 0}</strong>
          </div>
        </div>
        <section className="inventory-report-table">
          <div className="inventory-report-row heading">
            <span>Producto</span>
            <span>Categoría</span>
            <span>Existencia</span>
            <span>Mínimo</span>
            <span>Nivel</span>
            <span>Costo unit.</span>
            <span>Valor</span>
            <span>Último movimiento</span>
          </div>
          {loading ? (
            <div className="catalog-empty">
              <span className="loading-spinner dark-spinner" />
            </div>
          ) : !data?.products.length ? (
            <div className="catalog-empty">
              <p>No hay productos con estos filtros.</p>
            </div>
          ) : (
            data.products.map((product) => {
              const alert = getStockAlert(
                product.quantity,
                product.minimumQuantity,
              );
              return (
                <div className="inventory-report-row" key={product.id}>
                  <span>
                    <strong>{product.name}</strong>
                    <small>
                      {product.internalCode}
                      {product.barcode ? ` · ${product.barcode}` : ""}
                    </small>
                  </span>
                  <span>{product.category.name}</span>
                  <strong>{product.quantity.toFixed(2)}</strong>
                  <span>{product.minimumQuantity.toFixed(2)}</span>
                  <em className={`stock-badge ${alert.className}`}>
                    {alert.label}
                  </em>
                  <span>
                    {currencySymbol} {product.unitCost.toFixed(2)}
                  </span>
                  <strong>
                    {currencySymbol} {product.inventoryValue.toFixed(2)}
                  </strong>
                  <span>
                    {product.lastMovementAt
                      ? new Date(product.lastMovementAt).toLocaleDateString(
                          "es-NI",
                        )
                      : "Sin movimientos"}
                  </span>
                </div>
              );
            })
          )}
        </section>
      </section>
    </main>
  );
}

function ProductReportView({
  user,
  onSales,
  onReports,
  onInventoryReport,
  onCashReport,
  onDashboard,
  onInventory,
  onCash,
  onCustomers,
  onAdmin,
  onLogout,
}: {
  user: AuthUser;
  onSales: () => Promise<void>;
  onReports: () => void;
  onInventoryReport: () => void;
  onCashReport: () => void;
  onDashboard: () => void;
  onInventory: () => Promise<void>;
  onCash: () => Promise<void>;
  onCustomers: () => Promise<void>;
  onAdmin: () => Promise<void>;
  onLogout: () => void;
}) {
  const [filters, setFilters] = useState({
    search: "",
    dateFrom: "",
    dateTo: "",
  });
  const [data, setData] = useState<ProductReportData | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        branchId: user.branches[0]?.id ?? "",
      });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      setLoading(true);
      authenticatedFetch(`${apiUrl}/sales/products-report?${params}`)
        .then(async (response) => {
          if (!response.ok) throw new Error("No se pudo cargar el reporte.");
          setData((await response.json()) as ProductReportData);
        })
        .catch(async (error) => {
          await Swal.fire({
            toast: true,
            position: "top-end",
            icon: "error",
            title:
              error instanceof Error ? error.message : "Error en el reporte",
            showConfirmButton: false,
            timer: 3010,
          });
        })
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters, user.branches]);
  const margin =
    Number(data?.totals.netSales ?? 0) > 0
      ? (Number(data?.totals.estimatedProfit ?? 0) /
          Number(data?.totals.netSales ?? 0)) *
        100
      : 0;
  const currencySymbol = businessCurrencySymbol(data?.business);
  function exportProducts() {
    if (!data) return;
    const number = (value: number, decimals = 2) =>
      value.toFixed(decimals).replace(".", ",");
    downloadExcelCsv(
      `rentabilidad-productos-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Código",
        "Producto",
        "Categoría",
        "Vendidas",
        "Devueltas",
        "Unidades netas",
        `Venta sin impuesto (${data.business.defaultCurrency})`,
        `Costo (${data.business.defaultCurrency})`,
        `Utilidad estimada (${data.business.defaultCurrency})`,
        "Margen %",
      ],
      data.products.map((product) => [
        product.internalCode,
        product.name,
        product.category,
        number(product.soldQuantity, 3),
        number(product.returnedQuantity, 3),
        number(product.netQuantity, 3),
        number(product.netSales),
        number(product.cost),
        number(product.estimatedProfit),
        product.netSales > 0
          ? number((product.estimatedProfit / product.netSales) * 100)
          : number(0),
      ]),
      [
        "",
        "",
        "TOTALES",
        number(data.totals.soldQuantity, 3),
        number(data.totals.returnedQuantity, 3),
        number(data.totals.netQuantity, 3),
        number(data.totals.netSales),
        number(data.totals.cost),
        number(data.totals.estimatedProfit),
        number(margin),
      ],
    );
  }
  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="reports"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onDashboard,
          sales: () => {
            void onSales();
          },
          inventory: () => {
            void onInventory();
          },
          cash: () => {
            void onCash();
          },
          reports: onReports,
          customers: () => {
            void onCustomers();
          },
          admin: () => {
            void onAdmin();
          },
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content history-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" onClick={onReports}>
              ← Volver a ventas
            </button>
            <p className="eyebrow">Rentabilidad por producto</p>
            <h1>Productos vendidos</h1>
            <div className="report-export-actions">
              <button
                className="export-sales-button"
                type="button"
                disabled={!data?.products.length}
                onClick={exportProducts}
              >
                ↓ Excel
              </button>
              <button
                className="export-sales-button"
                type="button"
                disabled={!data?.products.length}
                onClick={() => {
                  if (data) printProductsPdf(data, filters);
                }}
              >
                ▣ PDF
              </button>
            </div>
          </div>
          <div className="branch-selector">
            <span className="live-dot" />
            {user.branches[0]?.name}
          </div>
        </header>
        <div className="dashboard-rule" />
        <div className="report-tabs">
          <button type="button" onClick={onReports}>
            Ventas
          </button>
          <button className="active" type="button">
            Productos
          </button>
          <button type="button" onClick={onInventoryReport}>
            Inventario
          </button>
          <button type="button" onClick={onCashReport}>
            Caja
          </button>
        </div>
        <section className="product-report-filters">
          <label>
            Buscar producto
            <input
              value={filters.search}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  search: event.target.value,
                }))
              }
              placeholder="Nombre, código o barras"
            />
          </label>
          <label>
            Desde
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  dateFrom: event.target.value,
                }))
              }
            />
          </label>
          <label>
            Hasta
            <input
              type="date"
              value={filters.dateTo}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  dateTo: event.target.value,
                }))
              }
            />
          </label>
        </section>
        <div className="product-report-metrics">
          <div>
            <span>Unidades netas</span>
            <strong>{Number(data?.totals.netQuantity ?? 0).toFixed(2)}</strong>
          </div>
          <div>
            <span>Venta sin impuesto</span>
            <strong>
              {currencySymbol} {Number(data?.totals.netSales ?? 0).toFixed(2)}
            </strong>
          </div>
          <div>
            <span>Costo estimado</span>
            <strong>
              {currencySymbol} {Number(data?.totals.cost ?? 0).toFixed(2)}
            </strong>
          </div>
          <div>
            <span>Utilidad estimada</span>
            <strong>
              {currencySymbol}{" "}
              {Number(data?.totals.estimatedProfit ?? 0).toFixed(2)}
            </strong>
            <small>{margin.toFixed(1)}% de margen</small>
          </div>
        </div>
        <section className="product-report-table">
          <div className="product-report-row heading">
            <span>Producto</span>
            <span>Categoría</span>
            <span>Vendidas</span>
            <span>Devueltas</span>
            <span>Neto</span>
            <span>Venta neta</span>
            <span>Costo</span>
            <span>Utilidad</span>
          </div>
          {loading ? (
            <div className="catalog-empty">
              <span className="loading-spinner dark-spinner" />
            </div>
          ) : !data?.products.length ? (
            <div className="catalog-empty">
              <p>No hay productos vendidos con estos filtros.</p>
            </div>
          ) : (
            data.products.map((product) => (
              <div className="product-report-row" key={product.productId}>
                <span>
                  <strong>{product.name}</strong>
                  <small>{product.internalCode}</small>
                </span>
                <span>{product.category}</span>
                <span>{product.soldQuantity.toFixed(2)}</span>
                <span>{product.returnedQuantity.toFixed(2)}</span>
                <strong>{product.netQuantity.toFixed(2)}</strong>
                <span>
                  {currencySymbol} {product.netSales.toFixed(2)}
                </span>
                <span>
                  {currencySymbol} {product.cost.toFixed(2)}
                </span>
                <strong
                  className={
                    product.estimatedProfit < 0
                      ? "negative-profit"
                      : "positive-profit"
                  }
                >
                  {currencySymbol} {product.estimatedProfit.toFixed(2)}
                </strong>
              </div>
            ))
          )}
        </section>
      </section>
    </main>
  );
}

function SalesHistoryView({
  user,
  onProducts,
  onInventoryReport,
  onCashReport,
  onBack,
  onDashboard,
  onInventory,
  onCash,
  onCustomers,
  onAdmin,
  onLogout,
}: {
  user: AuthUser;
  onProducts: () => void;
  onInventoryReport: () => void;
  onCashReport: () => void;
  onBack: () => void;
  onDashboard: () => void;
  onInventory: () => Promise<void>;
  onCash: () => Promise<void>;
  onCustomers: () => Promise<void>;
  onAdmin: () => Promise<void>;
  onLogout: () => void;
}) {
  const [data, setData] = useState<SalesHistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState<SalesInvoice | null>(
    null,
  );
  const [filters, setFilters] = useState({
    search: "",
    dateFrom: "",
    dateTo: "",
    status: "",
    userId: "",
    paymentMethodId: "",
    page: 1,
    pageSize: 10,
  });
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        branchId: user.branches[0]?.id ?? "",
        page: String(filters.page),
        pageSize: String(filters.pageSize),
      });
      Object.entries(filters).forEach(([key, value]) => {
        if (!["page", "pageSize"].includes(key) && value)
          params.set(key, String(value));
      });
      setLoading(true);
      authenticatedFetch(`${apiUrl}/sales/history?${params}`)
        .then(async (response) => {
          if (!response.ok) throw new Error("No se pudo cargar el historial.");
          setData((await response.json()) as SalesHistoryData);
        })
        .catch(async (error) => {
          await Swal.fire({
            toast: true,
            position: "top-end",
            icon: "error",
            title:
              error instanceof Error
                ? error.message
                : "Error al cargar historial",
            showConfirmButton: false,
            timer: 3010,
          });
        })
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters, user.branches]);
  const updateFilter = (update: Partial<typeof filters>) =>
    setFilters((current) => ({ ...current, page: 1, ...update }));
  async function exportSalesPdf() {
    const params = new URLSearchParams({
      branchId: user.branches[0]?.id ?? "",
      pageSize: "100",
    });
    Object.entries(filters).forEach(([key, value]) => {
      if (!["page", "pageSize"].includes(key) && value)
        params.set(key, String(value));
    });
    const invoices: SalesInvoice[] = [];
    let page = 1;
    let pages = 1;
    let business = data?.business;
    do {
      params.set("page", String(page));
      const response = await authenticatedFetch(
        `${apiUrl}/sales/history?${params}`,
      );
      if (!response.ok) {
        await Swal.fire({ icon: "error", title: "No se pudo generar el PDF" });
        return;
      }
      const result = (await response.json()) as SalesHistoryData;
      invoices.push(...result.items);
      business = result.business;
      pages = result.pagination.totalPages;
      page += 1;
    } while (page <= pages);
    const statusLabels: Record<string, string> = {
      PAID: "Pagada",
      VOIDED: "Anulada",
      PARTIALLY_RETURNED: "Devuelta parcialmente",
      FULLY_RETURNED: "Devuelta totalmente",
    };
    const totals = invoices.reduce(
      (sum, invoice) => ({
        subtotal:
          sum.subtotal +
          toBusinessCurrency(invoice.subtotal, invoice, business),
        discounts:
          sum.discounts +
          toBusinessCurrency(invoice.discountTotal, invoice, business),
        taxes:
          sum.taxes + toBusinessCurrency(invoice.taxTotal, invoice, business),
        total: sum.total + toBusinessCurrency(invoice.total, invoice, business),
      }),
      { subtotal: 0, discounts: 0, taxes: 0, total: 0 },
    );
    const symbol = businessCurrencySymbol(business);
    const filterText = [
      filters.search && `Búsqueda: ${filters.search}`,
      filters.dateFrom && `Desde: ${filters.dateFrom}`,
      filters.dateTo && `Hasta: ${filters.dateTo}`,
      filters.status && `Estado: ${filters.status}`,
    ]
      .filter(Boolean)
      .join(" | ");
    printReportPdf(
      "Reporte de ventas",
      business,
      filterText,
      [
        ["Subtotal", `${symbol} ${totals.subtotal.toFixed(2)}`],
        ["Descuentos", `${symbol} ${totals.discounts.toFixed(2)}`],
        ["Impuestos", `${symbol} ${totals.taxes.toFixed(2)}`],
        ["Total", `${symbol} ${totals.total.toFixed(2)}`],
      ],
      [
        "Factura",
        "Fecha",
        "Cliente",
        "Cajero",
        "Estado",
        "Subtotal",
        "Descuentos",
        "Impuestos",
        "Total",
      ],
      invoices.map((invoice) => [
        invoice.number,
        new Date(invoice.createdAt).toLocaleString("es-NI"),
        invoice.customer?.name ?? "Consumidor final",
        invoice.createdBy
          ? `${invoice.createdBy.firstName} ${invoice.createdBy.lastName}`
          : "",
        statusLabels[invoice.status] ?? invoice.status,
        `${businessCurrencySymbol({ defaultCurrency: invoice.currency })} ${Number(invoice.subtotal).toFixed(2)}`,
        `${businessCurrencySymbol({ defaultCurrency: invoice.currency })} ${Number(invoice.discountTotal).toFixed(2)}`,
        `${businessCurrencySymbol({ defaultCurrency: invoice.currency })} ${Number(invoice.taxTotal).toFixed(2)}`,
        `${businessCurrencySymbol({ defaultCurrency: invoice.currency })} ${Number(invoice.total).toFixed(2)}`,
      ]),
    );
  }
  async function exportSales() {
    if (exporting) return;
    setExporting(true);
    try {
      const baseParams = new URLSearchParams({
        branchId: user.branches[0]?.id ?? "",
        pageSize: "100",
      });
      Object.entries(filters).forEach(([key, value]) => {
        if (!["page", "pageSize"].includes(key) && value)
          baseParams.set(key, String(value));
      });
      const invoices: SalesInvoice[] = [];
      let page = 1;
      let totalPages = 1;
      let business = data?.business;
      do {
        baseParams.set("page", String(page));
        const response = await authenticatedFetch(
          `${apiUrl}/sales/history?${baseParams}`,
        );
        if (!response.ok)
          throw new Error("No se pudo preparar la exportación.");
        const result = (await response.json()) as SalesHistoryData;
        invoices.push(...result.items);
        business = result.business;
        totalPages = result.pagination.totalPages;
        page += 1;
      } while (page <= totalPages);
      const quote = (value: unknown) =>
        `"${String(value ?? "").replaceAll('"', '""')}"`;
      const amount = (value: string | number) =>
        Number(value).toFixed(2).replace(".", ",");
      const statusLabels: Record<string, string> = {
        PAID: "Pagada",
        VOIDED: "Anulada",
        PARTIALLY_RETURNED: "Devuelta parcialmente",
        FULLY_RETURNED: "Devuelta totalmente",
        DRAFT: "Borrador",
      };
      const rows = invoices.map((invoice) =>
        [
          invoice.number,
          new Date(invoice.createdAt).toLocaleString("es-NI"),
          invoice.customer?.name ?? "Consumidor final",
          invoice.createdBy
            ? `${invoice.createdBy.firstName} ${invoice.createdBy.lastName}`
            : "",
          statusLabels[invoice.status] ?? invoice.status,
          invoice.currency,
          amount(invoice.subtotal),
          amount(invoice.discountTotal),
          amount(invoice.taxTotal),
          amount(invoice.total),
          invoice.payments
            .map((payment) => payment.paymentMethod.name)
            .join(" + "),
        ]
          .map(quote)
          .join(";"),
      );
      const header = [
        "Factura",
        "Fecha",
        "Cliente",
        "Cajero",
        "Estado",
        "Moneda",
        "Subtotal",
        "Descuentos",
        "Impuestos",
        "Total",
        "Métodos de pago",
      ]
        .map(quote)
        .join(";");
      const totals = invoices.reduce(
        (summary, invoice) => ({
          subtotal:
            summary.subtotal +
            toBusinessCurrency(invoice.subtotal, invoice, business),
          discounts:
            summary.discounts +
            toBusinessCurrency(invoice.discountTotal, invoice, business),
          taxes:
            summary.taxes +
            toBusinessCurrency(invoice.taxTotal, invoice, business),
          total:
            summary.total +
            toBusinessCurrency(invoice.total, invoice, business),
        }),
        { subtotal: 0, discounts: 0, taxes: 0, total: 0 },
      );
      const totalRow = [
        "",
        "",
        "",
        "",
        "TOTALES",
        business?.defaultCurrency ?? "",
        amount(totals.subtotal),
        amount(totals.discounts),
        amount(totals.taxes),
        amount(totals.total),
        "",
      ]
        .map(quote)
        .join(";");
      const blob = new Blob(
        [`\uFEFFsep=;\r\n${header}\r\n${rows.join("\r\n")}\r\n${totalRow}`],
        { type: "text/csv;charset=utf-8" },
      );
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `reporte-ventas-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: `${invoices.length} ventas exportadas`,
        showConfirmButton: false,
        timer: 2200,
      });
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo exportar",
        text:
          error instanceof Error
            ? error.message
            : "Ocurrió un error inesperado.",
      });
    } finally {
      setExporting(false);
    }
  }
  async function printInvoice(invoice: SalesInvoice) {
    await printThermalReceipt(invoice, data?.business);
  }
  const statusLabel: Record<string, string> = {
    PAID: "Pagada",
    VOIDED: "Anulada",
    PARTIALLY_RETURNED: "Devuelta parcialmente",
    FULLY_RETURNED: "Devuelta totalmente",
    DRAFT: "Borrador",
  };
  const currencySymbol = businessCurrencySymbol(data?.business);
  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="reports"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onDashboard,
          sales: onBack,
          inventory: () => {
            void onInventory();
          },
          cash: () => {
            void onCash();
          },
          reports: onBack,
          customers: () => {
            void onCustomers();
          },
          admin: () => {
            void onAdmin();
          },
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content history-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" onClick={onBack}>
              ← Volver al punto de venta
            </button>
            <p className="eyebrow">Consulta y auditoría</p>
            <h1>Historial de ventas</h1>
            <div className="report-export-actions">
              <button
                className="export-sales-button"
                type="button"
                disabled={exporting}
                onClick={() => {
                  void exportSales();
                }}
              >
                {exporting ? `Exportando...` : `↓ Excel`}
              </button>
              <button
                className="export-sales-button"
                type="button"
                disabled={exporting}
                onClick={() => {
                  void exportSalesPdf();
                }}
              >
                ▣ PDF
              </button>
            </div>
          </div>
          <div className="branch-selector">
            <span className="live-dot" />
            {user.branches[0]?.name}
          </div>
        </header>
        <div className="dashboard-rule" />
        <div className="report-tabs">
          <button className="active" type="button">
            Ventas
          </button>
          <button type="button" onClick={onProducts}>
            Productos
          </button>
          <button type="button" onClick={onInventoryReport}>
            Inventario
          </button>
          <button type="button" onClick={onCashReport}>
            Caja
          </button>
        </div>
        <section className="history-filters">
          <label className="history-search">
            Buscar
            <input
              value={filters.search}
              onChange={(event) => updateFilter({ search: event.target.value })}
              placeholder="Factura, cliente, producto o referencia"
            />
          </label>
          <label>
            Desde
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(event) =>
                updateFilter({ dateFrom: event.target.value })
              }
            />
          </label>
          <label>
            Hasta
            <input
              type="date"
              value={filters.dateTo}
              onChange={(event) => updateFilter({ dateTo: event.target.value })}
            />
          </label>
          <label>
            Estado
            <select
              value={filters.status}
              onChange={(event) => updateFilter({ status: event.target.value })}
            >
              <option value="">Todos</option>
              <option value="PAID">Pagada</option>
              <option value="VOIDED">Anulada</option>
              <option value="PARTIALLY_RETURNED">Devuelta parcialmente</option>
              <option value="FULLY_RETURNED">Devuelta totalmente</option>
            </select>
          </label>
          <label>
            Cajero
            <select
              value={filters.userId}
              onChange={(event) => updateFilter({ userId: event.target.value })}
            >
              <option value="">Todos</option>
              {data?.filters.users.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.firstName} {item.lastName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Método
            <select
              value={filters.paymentMethodId}
              onChange={(event) =>
                updateFilter({ paymentMethodId: event.target.value })
              }
            >
              <option value="">Todos</option>
              {data?.filters.paymentMethods.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </section>
        <div className="history-metrics">
          <div>
            <span>Subtotal</span>
            <strong>
              {currencySymbol} {Number(data?.totals.subtotal ?? 0).toFixed(2)}
            </strong>
          </div>
          <div>
            <span>Descuentos</span>
            <strong>
              - {currencySymbol}{" "}
              {Number(data?.totals.discounts ?? 0).toFixed(2)}
            </strong>
          </div>
          <div>
            <span>Impuestos</span>
            <strong>
              {currencySymbol} {Number(data?.totals.taxes ?? 0).toFixed(2)}
            </strong>
          </div>
          <div>
            <span>Total facturado</span>
            <strong>
              {currencySymbol} {Number(data?.totals.total ?? 0).toFixed(2)}
            </strong>
          </div>
        </div>
        <section className="history-table">
          <div className="history-row history-heading">
            <span>Factura</span>
            <span>Fecha</span>
            <span>Cliente</span>
            <span>Cajero</span>
            <span>Estado</span>
            <span>Total</span>
          </div>
          {loading ? (
            <div className="catalog-empty">
              <span className="loading-spinner dark-spinner" />
            </div>
          ) : !data?.items.length ? (
            <div className="catalog-empty">
              <p>No hay ventas con estos filtros.</p>
            </div>
          ) : (
            data.items.map((invoice) => (
              <button
                className="history-row"
                key={invoice.id}
                onClick={() => setSelectedInvoice(invoice)}
              >
                <strong>{invoice.number}</strong>
                <span>
                  {new Date(invoice.createdAt).toLocaleString("es-NI")}
                </span>
                <span>{invoice.customer?.name ?? "Consumidor final"}</span>
                <span>
                  {invoice.createdBy
                    ? `${invoice.createdBy.firstName} ${invoice.createdBy.lastName}`
                    : "—"}
                </span>
                <em
                  className={`history-status status-${invoice.status.toLowerCase()}`}
                >
                  {statusLabel[invoice.status] ?? invoice.status}
                </em>
                <strong>
                  {businessCurrencySymbol({
                    defaultCurrency: invoice.currency,
                  })}{" "}
                  {Number(invoice.total).toFixed(2)}
                </strong>
              </button>
            ))
          )}
        </section>
        <footer className="history-pagination">
          <span>
            Mostrando {data?.items.length ?? 0} de{" "}
            {data?.pagination.totalRecords ?? 0}
          </span>
          <label>
            Mostrar
            <select
              value={filters.pageSize}
              onChange={(event) =>
                updateFilter({ pageSize: Number(event.target.value) })
              }
            >
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>{" "}
            registros
          </label>
          <div>
            <button
              disabled={(data?.pagination.page ?? 1) <= 1}
              onClick={() =>
                setFilters((current) => ({
                  ...current,
                  page: current.page - 1,
                }))
              }
            >
              ← Anterior
            </button>
            <b>
              {data?.pagination.page ?? 1} / {data?.pagination.totalPages ?? 1}
            </b>
            <button
              disabled={
                (data?.pagination.page ?? 1) >=
                (data?.pagination.totalPages ?? 1)
              }
              onClick={() =>
                setFilters((current) => ({
                  ...current,
                  page: current.page + 1,
                }))
              }
            >
              Siguiente →
            </button>
          </div>
        </footer>
        {selectedInvoice && (
          <SaleDetailModal
            invoice={selectedInvoice}
            canVoid={false}
            canReturn={false}
            onVoid={() => undefined}
            onReturn={() => undefined}
            onPrint={() => {
              void printInvoice(selectedInvoice);
            }}
            onClose={() => setSelectedInvoice(null)}
          />
        )}
      </section>
    </main>
  );
}

function CashView({
  user,
  data,
  loading,
  onRefresh,
  onBack,
  onSales,
  onInventory,
  onReports,
  onCustomers,
  onAdmin,
  onLogout,
}: {
  user: AuthUser;
  data: CashData;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onBack: () => void;
  onSales: () => Promise<void>;
  onInventory: () => Promise<void>;
  onReports: () => void;
  onCustomers: () => Promise<void>;
  onAdmin: () => Promise<void>;
  onLogout: () => void;
}) {
  async function openSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await authenticatedFetch(`${apiUrl}/cash/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cashRegisterId: form.get("cashRegisterId"),
        openingAmount: Number(form.get("openingAmount")),
      }),
    });
    const result = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    if (!response.ok) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo abrir la caja",
        text: result.message,
      });
      return;
    }
    await onRefresh();
    await Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Caja abierta",
      showConfirmButton: false,
      timer: 2200,
    });
  }
  async function addMovement(
    type: "INCOME" | "WITHDRAWAL" | "EXPENSE" | "ADJUSTMENT",
  ) {
    if (!data.openSession) return;
    const amount = await Swal.fire({
      title:
        type === "INCOME"
          ? "Registrar ingreso"
          : type === "WITHDRAWAL"
            ? "Registrar retiro"
            : type === "EXPENSE"
              ? "Registrar gasto"
              : "Ajustar caja",
      input: "number",
      inputLabel: "Monto",
      inputAttributes: { min: "0.01", step: "0.01" },
      showCancelButton: true,
      confirmButtonText: "Continuar",
    });
    if (!amount.isConfirmed) return;
    const reason = await Swal.fire({
      title: "Motivo del movimiento",
      input: "textarea",
      inputValidator: (value) =>
        value.trim().length < 3 ? "Escribe al menos 3 caracteres." : undefined,
      showCancelButton: true,
      confirmButtonText: "Registrar",
    });
    if (!reason.isConfirmed) return;
    const response = await authenticatedFetch(
      `${apiUrl}/cash/sessions/${data.openSession.id}/movements`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          amount: Number(amount.value),
          reason: reason.value.trim(),
        }),
      },
    );
    const result = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    if (!response.ok) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo registrar",
        text: result.message,
      });
      return;
    }
    await onRefresh();
  }
  async function closeSession() {
    if (!data.openSession) return;
    const counted = await Swal.fire({
      title: "Cerrar caja",
      text: `Efectivo esperado: C$ ${Number(data.openSession.expectedCash).toFixed(2)}`,
      input: "number",
      inputLabel: "Efectivo contado",
      inputAttributes: { min: "0", step: "0.01" },
      showCancelButton: true,
      confirmButtonText: "Cerrar caja",
      confirmButtonColor: "#e45f48",
    });
    if (!counted.isConfirmed) return;
    const response = await authenticatedFetch(
      `${apiUrl}/cash/sessions/${data.openSession.id}/close`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ countedCash: Number(counted.value) }),
      },
    );
    const result = (await response.json().catch(() => ({}))) as {
      message?: string;
      difference?: string | number;
    };
    if (!response.ok) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo cerrar",
        text: result.message,
      });
      return;
    }
    await onRefresh();
    await Swal.fire({
      icon: Number(result.difference) === 0 ? "success" : "warning",
      title: "Caja cerrada",
      text: `Diferencia: C$ ${Number(result.difference).toFixed(2)}`,
    });
  }
  const movementLabels: Record<string, string> = {
    SALE_CASH: "Venta en efectivo",
    INCOME: "Ingreso",
    WITHDRAWAL: "Retiro",
    EXPENSE: "Gasto",
    ADJUSTMENT: "Ajuste",
    RETURN_CASH: "Devolución",
  };
  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="cash"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onBack,
          sales: () => {
            void onSales();
          },
          inventory: () => {
            void onInventory();
          },
          cash: () => {
            void onRefresh();
          },
          reports: onReports,
          customers: () => {
            void onCustomers();
          },
          admin: () => {
            void onAdmin();
          },
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" onClick={onBack}>
              ← Volver al resumen
            </button>
            <p className="eyebrow">Control de efectivo</p>
            <h1>Caja</h1>
          </div>
          <div className="branch-selector">
            <span className="live-dot" />
            {user.branches[0]?.name}
          </div>
        </header>
        <div className="dashboard-rule" />
        {loading ? (
          <div className="catalog-empty">
            <span className="loading-spinner dark-spinner" />
          </div>
        ) : data.openSession ? (
          <>
            <div className="cash-summary">
              <div>
                <span>Estado</span>
                <strong className="cash-open">Abierta</strong>
              </div>
              <div>
                <span>Monto inicial</span>
                <strong>
                  C$ {Number(data.openSession.openingAmount).toFixed(2)}
                </strong>
              </div>
              <div>
                <span>Efectivo esperado</span>
                <strong>
                  C$ {Number(data.openSession.expectedCash).toFixed(2)}
                </strong>
              </div>
              <div>
                <span>Ventas del turno</span>
                <strong>{data.openSession.invoices.length}</strong>
              </div>
            </div>
            <div className="cash-actions">
              <button
                onClick={() => {
                  void addMovement("INCOME");
                }}
              >
                ＋ Ingreso
              </button>
              <button
                onClick={() => {
                  void addMovement("WITHDRAWAL");
                }}
              >
                − Retiro
              </button>
              <button
                onClick={() => {
                  void addMovement("EXPENSE");
                }}
              >
                Registrar gasto
              </button>
              <button
                className="cash-close"
                onClick={() => {
                  void closeSession();
                }}
              >
                Cerrar caja
              </button>
            </div>
            <section className="cash-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Turno actual</p>
                  <h2>Movimientos de efectivo</h2>
                </div>
                <small>
                  Abierta{" "}
                  {new Date(data.openSession.openedAt).toLocaleString("es-NI")}
                </small>
              </div>
              {data.openSession.movements.length === 0 ? (
                <p className="cash-empty">Todavía no hay movimientos.</p>
              ) : (
                data.openSession.movements.map((movement) => (
                  <div className="cash-movement" key={movement.id}>
                    <span>
                      <strong>
                        {movementLabels[movement.type] ?? movement.type}
                      </strong>
                      <small>
                        {movement.reason ||
                          new Date(movement.createdAt).toLocaleString("es-NI")}
                      </small>
                    </span>
                    <b
                      className={
                        ["WITHDRAWAL", "EXPENSE", "RETURN_CASH"].includes(
                          movement.type,
                        )
                          ? "cash-negative"
                          : ""
                      }
                    >
                      {["WITHDRAWAL", "EXPENSE", "RETURN_CASH"].includes(
                        movement.type,
                      )
                        ? "−"
                        : "+"}{" "}
                      C$ {Number(movement.amount).toFixed(2)}
                    </b>
                  </div>
                ))
              )}
            </section>
          </>
        ) : (
          <section className="cash-open-layout">
            <div>
              <p className="eyebrow">Inicio de turno</p>
              <h2>No hay una caja abierta</h2>
              <p>Abre una caja antes de recibir pagos en efectivo.</p>
            </div>
            <form onSubmit={openSession}>
              <label>
                Caja registradora
                <select
                  name="cashRegisterId"
                  required
                  defaultValue={data.registers[0]?.id}
                >
                  {data.registers.map((register) => (
                    <option key={register.id} value={register.id}>
                      {register.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Monto inicial
                <input
                  name="openingAmount"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue="0"
                  required
                />
              </label>
              <button
                className="primary-action"
                disabled={!data.registers.length}
              >
                Abrir caja
              </button>
              {!data.registers.length && (
                <small>
                  No hay cajas registradoras configuradas. Ejecuta nuevamente el
                  seed.
                </small>
              )}
            </form>
          </section>
        )}
      </section>
    </main>
  );
}

function SalesView({
  user,
  products,
  setup,
  invoices,
  loading,
  onRefresh,
  onReports,
  onBack,
  onInventory,
  onCash,
  onCustomers,
  onAdmin,
  onKitchen,
  onLogout,
}: {
  user: AuthUser;
  products: CatalogProduct[];
  setup: SalesSetup;
  invoices: SalesInvoice[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onReports: () => void;
  onBack: () => void;
  onInventory: () => Promise<void>;
  onCash: () => Promise<void>;
  onCustomers: () => Promise<void>;
  onAdmin: () => Promise<void>;
  onKitchen: () => void;
  onLogout: () => void;
}) {
  type CartLine = {
    lineId: string;
    product: CatalogProduct;
    quantity: number;
    discountPercent: number;
    discountReason: string;
    notes: string;
    modifiers: Array<{ optionId: string; groupName: string; optionName: string; priceDelta: number }>;
  };
  type PaymentLine = {
    paymentMethodId: string;
    amount: number;
    bankId: string;
    posTerminalId: string;
    cardType: "DEBIT" | "CREDIT";
    reference: string;
  };
  type PosTable = {
    id: string;
    code: string;
    name: string;
    capacity: number;
    status: string;
    active: boolean;
  };
  type PosFloorPlan = {
    id: string;
    name: string;
    active: boolean;
    tables: PosTable[];
  };
  type OpenOrder = {
    id: string;
    tableId?: string | null;
    branchId: string;
    serviceType: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
    customerName?: string | null;
    customerPhone?: string | null;
    deliveryAddress?: string | null;
    deliveryFee?: string | number;
    deliveryStatus?: "PENDING" | "PREPARING" | "READY" | "DISPATCHED" | "DELIVERED" | "CANCELLED" | null;
    driverId?: string | null;
    driver?: { id: string; firstName: string; lastName: string } | null;
    promisedAt?: string | null;
    openedAt: string;
    status: "OPEN" | "PAID" | "CANCELLED";
    guestCount: number;
    servedAt?: string | null;
    assignedWaiterId?: string | null;
    assignedWaiter?: { id: string; firstName: string; lastName: string } | null;
    settledData?: { quantities?: Record<string, number> };
    data: {
      items?: Array<{
        lineId?: string;
        productId: string;
        quantity: number;
        discountPercent: number;
        discountReason: string;
        notes?: string;
        modifiers?: Array<{ optionId: string; groupName: string; optionName: string; priceDelta: number }>;
      }>;
    };
    kitchenTickets?: Array<{
      id: string;
      number: number;
      createdAt: string;
      status: "PENDING" | "PREPARING" | "READY" | "CANCELLED";
      items: Array<{
        id: string;
        orderLineId?: string | null;
        productId: string;
        productName: string;
        quantity: string | number;
        notes?: string | null;
        status: "PENDING" | "PREPARING" | "READY" | "CANCELLED";
      }>;
    }>;
    branch?: { id: string; name: string };
    table?: (PosTable & { floorPlan: { name: string } }) | null;
  };
  const [search, setSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [invoiceDiscount, setInvoiceDiscount] = useState(0);
  const [invoiceDiscountReason, setInvoiceDiscountReason] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [saleCurrency, setSaleCurrency] = useState<"NIO" | "USD">(() =>
    setup.business.defaultCurrency === "USD" ? "USD" : "NIO",
  );
  const [payments, setPayments] = useState<PaymentLine[]>([
    {
      paymentMethodId: setup.paymentMethods[0]?.id ?? "",
      amount: 0,
      bankId: "",
      posTerminalId: "",
      cardType: "DEBIT",
      reference: "",
    },
  ]);
  const [tipAmount, setTipAmount] = useState(0);
  const [tipPaymentMethodId, setTipPaymentMethodId] = useState(setup.paymentMethods[0]?.id ?? "");
  const [processing, setProcessing] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<SalesInvoice | null>(
    null,
  );
  const [returningInvoice, setReturningInvoice] = useState<SalesInvoice | null>(
    null,
  );
  const [suspendedSales, setSuspendedSales] = useState<SuspendedSale[]>([]);
  const [showSuspended, setShowSuspended] = useState(false);
  const [showExternalOrders, setShowExternalOrders] = useState(false);
  const [externalSearch, setExternalSearch] = useState("");
  const [externalType, setExternalType] = useState<"ALL" | "TAKEAWAY" | "DELIVERY">("ALL");
  const [externalStatus, setExternalStatus] = useState("ALL");
  const [paymentAttemptId, setPaymentAttemptId] = useState(() =>
    globalThis.crypto.randomUUID(),
  );
  const [floorPlans, setFloorPlans] = useState<PosFloorPlan[]>([]);
  const [openOrders, setOpenOrders] = useState<OpenOrder[]>([]);
  const [serviceStaff, setServiceStaff] = useState<Array<{ id: string; firstName: string; lastName: string; roles: Array<{ role: { name: string } }> }>>([]);
  const [activeOrder, setActiveOrder] = useState<OpenOrder | null>(null);
  const [splitMode, setSplitMode] = useState(false);
  const [splitQuantities, setSplitQuantities] = useState<Record<string, number>>({});
  const canManageOrders = Boolean(user.permissions?.includes("restaurant.orders.manage"));
  const canServeOrders = Boolean(user.permissions?.includes("restaurant.orders.serve"));
  const canUseKitchen = Boolean(user.permissions?.some((permission) => ["restaurant.kitchen.read", "restaurant.kitchen.manage"].includes(permission)));
  const canCheckout = Boolean(user.permissions?.includes("sales.checkout"));
  const canCancelKitchenItems = Boolean(user.permissions?.includes("restaurant.orders.cancel_items"));
  const deliveryStatusLabels: Record<string, string> = { PENDING: "Pendiente", PREPARING: "En preparación", READY: "Listo", DISPATCHED: "Despachado", DELIVERED: "Entregado", CANCELLED: "Cancelado" };
  const externalOrders = openOrders
    .filter((order) => order.serviceType !== "DINE_IN")
    .filter((order) => externalType === "ALL" || order.serviceType === externalType)
    .filter((order) => externalStatus === "ALL" || (order.serviceType === "TAKEAWAY" ? externalStatus === "TAKEAWAY" : (order.deliveryStatus ?? "PENDING") === externalStatus))
    .filter((order) => {
      const query = externalSearch.trim().toLocaleLowerCase();
      return !query || [order.customerName, order.customerPhone, order.deliveryAddress, order.driver ? `${order.driver.firstName} ${order.driver.lastName}` : ""].some((value) => value?.toLocaleLowerCase().includes(query));
    })
    .sort((a, b) => new Date(a.promisedAt ?? a.openedAt).getTime() - new Date(b.promisedAt ?? b.openedAt).getTime());
  const refreshOpenOrders = useCallback(async () => {
    const branchId = user.branches[0]?.id ?? "";
    const response = await authenticatedFetch(
      `${apiUrl}/restaurant/orders?branchId=${branchId}`,
    );
    if (!response.ok) return;
    const orders = (await response.json()) as OpenOrder[];
    setOpenOrders(orders);
    setActiveOrder((current) =>
      current ? orders.find(({ id }) => id === current.id) ?? null : null,
    );
  }, [apiUrl, user.branches]);
  const exchangeRate = Number(setup.business.exchangeRate);
  const currencyFactor =
    saleCurrency === setup.business.defaultCurrency
      ? 1
      : setup.business.defaultCurrency === "NIO"
        ? 1 / exchangeRate
        : exchangeRate;
  const currencySymbol = saleCurrency === "USD" ? "US$" : "C$";
  useEffect(() => {
    authenticatedFetch(
      `${apiUrl}/sales/suspended/list?branchId=${user.branches[0]?.id ?? ""}`,
    )
      .then(async (response) => {
        if (response.ok)
          setSuspendedSales((await response.json()) as SuspendedSale[]);
      })
      .catch(() => undefined);
  }, [user.branches]);
  useEffect(() => {
    if (!activeOrder || !canManageOrders) return;
    const timer = window.setInterval(() => void refreshOpenOrders(), 10000);
    return () => window.clearInterval(timer);
  }, [activeOrder?.id, refreshOpenOrders]);
  useEffect(() => {
    const branchId = user.branches[0]?.id ?? "";
    Promise.all([
      authenticatedFetch(
        `${apiUrl}/restaurant/floor-plans?branchId=${branchId}`,
      ),
      authenticatedFetch(`${apiUrl}/restaurant/orders?branchId=${branchId}`),
      authenticatedFetch(`${apiUrl}/restaurant/staff?branchId=${branchId}`),
    ])
      .then(async ([plansResponse, ordersResponse, staffResponse]) => {
        if (plansResponse.ok)
          setFloorPlans((await plansResponse.json()) as PosFloorPlan[]);
        if (ordersResponse.ok)
          setOpenOrders((await ordersResponse.json()) as OpenOrder[]);
        if (staffResponse.ok)
          setServiceStaff((await staffResponse.json()) as typeof serviceStaff);
      })
      .catch(() => undefined);
  }, [user.branches]);
  useEffect(() => {
    if (!activeOrder) return;
    const timer = window.setTimeout(() => {
      const data = {
        currency: saleCurrency,
        customerId,
        invoiceDiscount,
        invoiceDiscountReason,
        items: cart.map((line) => ({
          lineId: line.lineId,
          productId: line.product.id,
          quantity: line.quantity,
          discountPercent: line.discountPercent,
          discountReason: line.discountReason,
          notes: line.notes,
          modifiers: line.modifiers,
        })),
        payments,
      };
      void authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data }),
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    activeOrder,
    cart,
    customerId,
    invoiceDiscount,
    invoiceDiscountReason,
    payments,
    saleCurrency,
    canManageOrders,
  ]);
  const normalized = search.trim().toLocaleLowerCase();
  const results = normalized
    ? products
        .filter(
          (product) =>
            product.status === "ACTIVE" &&
            product.availableForSale &&
            [product.name, product.internalCode, product.barcode ?? ""].some(
              (value) => value.toLocaleLowerCase().includes(normalized),
            ),
        )
        .slice(0, 8)
    : [];
  const checkoutCart = splitMode
    ? cart.flatMap((line) => {
        const quantity = Math.min(line.quantity, Math.max(0, splitQuantities[line.lineId] ?? 0));
        return quantity > 0 ? [{ ...line, quantity }] : [];
      })
    : cart;
  const itemSubtotal = checkoutCart.reduce(
    (sum, line) =>
      sum + (Number(line.product.salePrice) + line.modifiers.reduce((total, modifier) => total + modifier.priceDelta, 0)) * currencyFactor * line.quantity,
    0,
  );
  const itemDiscountTotal = checkoutCart.reduce(
    (sum, line) =>
      sum +
      ((Number(line.product.salePrice) + line.modifiers.reduce((total, modifier) => total + modifier.priceDelta, 0)) *
        currencyFactor *
        line.quantity *
        line.discountPercent) /
        100,
    0,
  );
  const afterItemDiscount = itemSubtotal - itemDiscountTotal;
  const invoiceDiscountAmount = (afterItemDiscount * invoiceDiscount) / 100;
  const taxTotal = checkoutCart.reduce((sum, line) => {
    const lineNet =
      (Number(line.product.salePrice) + line.modifiers.reduce((total, modifier) => total + modifier.priceDelta, 0)) *
      currencyFactor *
      line.quantity *
      (1 - line.discountPercent / 100) *
      (1 - invoiceDiscount / 100);
    const rate = Number(line.product.taxRate) || Number(setup.business.ivaRate);
    return (
      sum +
      (setup.business.taxesEnabled && !line.product.taxExempt
        ? (lineNet * rate) / 100
        : 0)
    );
  }, 0);
  const deliveryFee = activeOrder?.serviceType === "DELIVERY" ? Number(activeOrder.deliveryFee ?? 0) : 0;
  const total =
    Math.round((afterItemDiscount - invoiceDiscountAmount + taxTotal + deliveryFee) * 100) /
    100;
  const payableTotal = Math.round((total + Math.max(0, tipAmount)) * 100) / 100;
  const paid = payments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0,
  );
  const change = Math.max(0, Math.round((paid - payableTotal) * 100) / 100);
  const activeKitchenItems = (activeOrder?.kitchenTickets ?? [])
    .flatMap((ticket) => ticket.items)
    .filter((item) => item.status !== "CANCELLED");
  const allKitchenItemsReady =
    activeKitchenItems.length > 0 &&
    activeKitchenItems.every((item) => item.status === "READY");
  const hasPendingPreparation = cart.some(
    (line) =>
      line.product.requiresPreparation &&
      line.quantity > kitchenProgress(line.lineId, line.product.id).sent,
  );

  async function addProduct(product: CatalogProduct) {
    if (activeOrder && !canManageOrders) return;
    const groups = product.modifierGroups ?? [];
    let modifiers: CartLine["modifiers"] = [];
    if (groups.length) {
      const result = await Swal.fire({
        title: product.name,
        html: groups.map((group) => `<fieldset class="swal-modifier-group"><legend>${receiptText(group.name)}${group.required ? " *" : ""}</legend>${group.options.map((option) => `<label><input type="${group.maxSelections === 1 ? "radio" : "checkbox"}" name="modifier-${group.id}" value="${option.id}"> <span>${receiptText(option.name)}</span>${Number(option.priceDelta) > 0 ? `<em>+ C$ ${Number(option.priceDelta).toFixed(2)}</em>` : ""}</label>`).join("")}<small>Seleccione ${group.minSelections} a ${group.maxSelections}</small></fieldset>`).join(""),
        showCancelButton: true,
        confirmButtonText: "Agregar",
        cancelButtonText: "Cancelar",
        preConfirm: () => {
          const selected: CartLine["modifiers"] = [];
          for (const group of groups) {
            const ids = [...document.querySelectorAll<HTMLInputElement>(`[name="modifier-${group.id}"]:checked`)].map((input) => input.value);
            const minimum = group.required ? Math.max(1, group.minSelections) : group.minSelections;
            if (ids.length < minimum || ids.length > group.maxSelections) { Swal.showValidationMessage(`${group.name}: seleccione entre ${minimum} y ${group.maxSelections}.`); return false; }
            for (const option of group.options.filter((candidate) => ids.includes(candidate.id))) selected.push({ optionId: option.id, groupName: group.name, optionName: option.name, priceDelta: Number(option.priceDelta) });
          }
          return selected;
        },
      });
      if (!result.isConfirmed) return;
      modifiers = (result.value ?? []) as CartLine["modifiers"];
    }
    const modifierKey = modifiers.map((modifier) => modifier.optionId).sort().join("|");
    setCart((current) =>
      current.some((line) => line.product.id === product.id && line.modifiers.map((modifier) => modifier.optionId).sort().join("|") === modifierKey)
        ? current.map((line) =>
            line.product.id === product.id && line.modifiers.map((modifier) => modifier.optionId).sort().join("|") === modifierKey
              ? { ...line, quantity: line.quantity + 1, modifiers }
              : line,
          )
        : [
            ...current,
            { lineId: globalThis.crypto.randomUUID(), product, quantity: 1, discountPercent: 0, discountReason: "", notes: "", modifiers },
          ],
    );
    setSearch("");
  }
  function updateCart(
    lineId: string,
    update: Partial<Omit<CartLine, "product">>,
  ) {
    setCart((current) =>
      current.map((line) =>
        line.lineId === lineId ? { ...line, ...update } : line,
      ),
    );
  }
  function kitchenProgress(lineId: string, productId: string) {
    const items = (activeOrder?.kitchenTickets ?? [])
      .flatMap((ticket) => ticket.items)
      .filter((item) => (item.orderLineId ? item.orderLineId === lineId : item.productId === productId) && item.status !== "CANCELLED");
    const summary = items.reduce(
      (summary, item) => {
        const quantity = Number(item.quantity);
        summary.sent += quantity;
        if (item.status === "READY") summary.ready += quantity;
        else if (item.status === "PREPARING") summary.preparing += quantity;
        else summary.pending += quantity;
        return summary;
      },
      { sent: 0, pending: 0, preparing: 0, ready: 0 },
    );
    let settled = Number(activeOrder?.settledData?.quantities?.[lineId] ?? activeOrder?.settledData?.quantities?.[productId] ?? 0);
    for (const key of ["ready", "preparing", "pending"] as const) {
      const deduction = Math.min(summary[key], settled);
      summary[key] -= deduction;
      settled -= deduction;
    }
    summary.sent = summary.pending + summary.preparing + summary.ready;
    return summary;
  }
  function printKitchenTicket(ticket: NonNullable<OpenOrder["kitchenTickets"]>[number]) {
    if (!activeOrder) return;
    const printWindow = window.open("", "_blank", "width=420,height=720");
    if (!printWindow) return;
    const orderTitle = activeOrder.table?.name ?? activeOrder.customerName ?? (activeOrder.serviceType === "DELIVERY" ? "Delivery" : "Para llevar");
    const orderArea = activeOrder.table?.floorPlan.name ?? (activeOrder.serviceType === "DELIVERY" ? "Delivery" : "Para llevar");
    if (!activeOrder.table) activeOrder.table = { id: "", code: "", name: orderTitle, capacity: 0, status: "", active: true, floorPlan: { name: orderArea } };
    const rows = ticket.items.filter((item) => item.status !== "CANCELLED").map((item) => `<div class="item"><b>${Number(item.quantity).toFixed(2)} × ${receiptText(item.productName)}</b>${item.notes ? `<small>${receiptText(item.notes)}</small>` : ""}</div>`).join("");
    printWindow.document.write(`<!doctype html><html><head><title>Comanda ${ticket.number}</title><style>@page{size:80mm auto;margin:4mm}body{font-family:Arial,sans-serif;width:72mm;margin:0;color:#111}header{text-align:center;border-bottom:2px dashed #111;padding-bottom:10px}h1{font-size:22px;margin:4px}.meta{font-size:13px}.item{border-bottom:1px dashed #777;padding:10px 0;font-size:16px}.item small{display:block;margin:5px 0 0 16px;font-weight:bold}footer{text-align:center;font-size:11px;margin-top:12px}</style></head><body><header><div>COMANDA DE COCINA</div><h1>${receiptText(activeOrder.table.name)}</h1><div class="meta">${receiptText(activeOrder.table.floorPlan.name)} · Ronda #${ticket.number}</div></header>${rows}<footer>${new Date(ticket.createdAt).toLocaleString("es-NI")}</footer><script>window.onload=()=>{window.print();window.close();}<\/script></body></html>`);
    printWindow.document.close();
  }
  async function cancelKitchenProduct(lineId: string, productId: string) {
    if (!activeOrder || !canCancelKitchenItems) return;
    const product = cart.find((line) => line.product.id === productId)?.product;
    const confirmation = await Swal.fire({ icon: "warning", title: `Cancelar ${product?.name ?? "producto"}`, input: "textarea", inputLabel: "Motivo obligatorio", inputPlaceholder: "Explique por qué se cancela el producto", inputValidator: (value) => value.trim().length < 3 ? "Ingrese un motivo de al menos 3 caracteres." : undefined, showCancelButton: true, confirmButtonText: "Autorizar cancelación", cancelButtonText: "Volver" });
    if (!confirmation.isConfirmed) return;
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}/lines/${lineId}/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: confirmation.value }) });
    const result = await response.json().catch(() => ({})) as OpenOrder & { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "error", title: "No se pudo cancelar", text: result.message }); return; }
    setCart((current) => current.filter((line) => line.lineId !== lineId));
    setActiveOrder(result);
    setOpenOrders((current) => current.map((order) => order.id === result.id ? result : order));
    await Swal.fire({ toast: true, position: "top-end", icon: "success", title: "Producto cancelado", showConfirmButton: false, timer: 1800 });
  }
  function updatePayment(index: number, update: Partial<PaymentLine>) {
    setPayments((current) =>
      current.map((payment, paymentIndex) =>
        paymentIndex === index ? { ...payment, ...update } : payment,
      ),
    );
  }
  async function chooseTable(table: PosTable) {
    const existing = openOrders.find((order) => order.tableId === table.id);
    if (existing) {
      const restored = (existing.data.items ?? []).flatMap((item) => {
        const product = products.find(
          (candidate) => candidate.id === item.productId,
        );
        return product
          ? [
              {
                lineId: item.lineId ?? item.productId,
                product,
                quantity: product.allowFractionalSale
                  ? item.quantity
                  : Math.max(1, Math.trunc(item.quantity)),
                discountPercent: item.discountPercent,
                discountReason: item.discountReason,
                notes: item.notes ?? "",
                modifiers: item.modifiers ?? [],
              },
            ]
          : [];
      });
      let nextCart = restored;
      if (!activeOrder && cart.length > 0) {
        const confirmation = await Swal.fire({
          icon: "question",
          title: `Agregar pedido a ${table.name}`,
          text: `Se agregarán los ${cart.length} productos de mostrador a la comanda existente.`,
          showCancelButton: true,
          confirmButtonText: "Agregar a la mesa",
          cancelButtonText: "Cancelar",
        });
        if (!confirmation.isConfirmed) return;
        nextCart = [...restored];
        for (const incoming of cart) {
          const index = nextCart.findIndex(
            (line) => line.product.id === incoming.product.id && line.modifiers.map((modifier) => modifier.optionId).sort().join("|") === incoming.modifiers.map((modifier) => modifier.optionId).sort().join("|"),
          );
          if (index < 0) nextCart.push(incoming);
          else {
            const current = nextCart[index];
            nextCart[index] = {
              ...current,
              quantity: current.quantity + incoming.quantity,
              notes: [current.notes, incoming.notes].filter(Boolean).join(" · "),
            };
          }
        }
        const saveResponse = await authenticatedFetch(
          `${apiUrl}/restaurant/orders/${existing.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: {
                ...existing.data,
                currency: saleCurrency,
                customerId,
                invoiceDiscount,
                invoiceDiscountReason,
                payments,
                items: nextCart.map((line) => ({
                  lineId: line.lineId,
                  productId: line.product.id,
                  quantity: line.quantity,
                  discountPercent: line.discountPercent,
                  discountReason: line.discountReason,
                  notes: line.notes,
                  modifiers: line.modifiers,
                })),
              },
            }),
          },
        );
        if (!saveResponse.ok) {
          const detail = await saveResponse.json().catch(() => ({})) as { message?: string };
          await Swal.fire({ icon: "error", title: "No se pudo agregar el pedido", text: detail.message });
          return;
        }
      }
      setCart(nextCart);
      setActiveOrder(existing);
      setOpenOrders((current) => current.map((order) => order.id === existing.id ? { ...order, data: { ...order.data, items: nextCart.map((line) => ({ lineId: line.lineId, productId: line.product.id, quantity: line.quantity, discountPercent: line.discountPercent, discountReason: line.discountReason, notes: line.notes, modifiers: line.modifiers })) } } : order));
      return;
    }
    if (!canManageOrders) {
      await Swal.fire({ icon: "info", title: "Mesa disponible", text: "Su rol solo puede abrir comandas existentes para cobrarlas." });
      return;
    }
    const guests = await Swal.fire({
      title: `Abrir ${table.name}`,
      input: "number",
      inputLabel: "Cantidad de personas",
      inputValue: Math.min(4, table.capacity),
      inputAttributes: { min: "1", max: String(table.capacity) },
      showCancelButton: true,
      confirmButtonText: "Abrir comanda",
    });
    if (!guests.isConfirmed) return;
    const response = await authenticatedFetch(
      `${apiUrl}/restaurant/tables/${table.id}/orders`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestCount: Number(guests.value) }),
      },
    );
    const order = (await response.json().catch(() => ({}))) as OpenOrder & {
      message?: string;
    };
    if (!response.ok) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo abrir la mesa",
        text: order.message,
      });
      return;
    }
    const opened = {
      ...order,
      table: {
        ...table,
        floorPlan: {
          name:
            floorPlans.find((plan) =>
              plan.tables.some(({ id }) => id === table.id),
            )?.name ?? "",
        },
      },
    };
    setOpenOrders((current) => [...current, opened]);
    if (cart.length > 0) {
      const data = {
        currency: saleCurrency,
        customerId,
        invoiceDiscount,
        invoiceDiscountReason,
        payments,
        items: cart.map((line) => ({
          lineId: line.lineId,
          productId: line.product.id,
          quantity: line.quantity,
          discountPercent: line.discountPercent,
          discountReason: line.discountReason,
          notes: line.notes,
          modifiers: line.modifiers,
        })),
      };
      const saveResponse = await authenticatedFetch(
        `${apiUrl}/restaurant/orders/${opened.id}`,
        { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) },
      );
      if (!saveResponse.ok) {
        const detail = await saveResponse.json().catch(() => ({})) as { message?: string };
        await Swal.fire({ icon: "warning", title: "La mesa se abrió, pero no se guardó el pedido", text: detail.message });
      } else {
        opened.data = data;
      }
    }
    setActiveOrder(opened);
  }
  async function assignActiveWaiter(waiterId: string) {
    if (!activeOrder) return;
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}/waiter`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ waiterId }) });
    const updated = await response.json().catch(() => ({})) as OpenOrder & { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "error", title: "No se pudo asignar", text: updated.message }); return; }
    setActiveOrder(updated);
    setOpenOrders((current) => current.map((order) => order.id === updated.id ? updated : order));
  }
  async function openWaiterClose() {
    const today = new Date().toLocaleDateString("en-CA");
    const dateSelection = await Swal.fire({ title: "Cierre por mesero", input: "date", inputLabel: "Fecha del turno", inputValue: today, showCancelButton: true, confirmButtonText: "Consultar", cancelButtonText: "Cancelar" });
    if (!dateSelection.isConfirmed) return;
    const date = String(dateSelection.value || today);
    const branchId = user.branches[0]?.id ?? "";
    const response = await authenticatedFetch(`${apiUrl}/restaurant/waiter-summary?branchId=${branchId}&from=${date}&to=${date}`);
    const rows = await response.json().catch(() => []) as Array<{ waiter: { id: string; name: string }; tables: number; guests: number; sales: number; tips: number }> & { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "error", title: "No se pudo generar el cierre", text: rows.message }); return; }
    if (!rows.length) { await Swal.fire({ icon: "info", title: "Sin actividad", text: "No hay ventas de mesa ni propinas para la fecha seleccionada." }); return; }
    const totals = rows.reduce((sum, row) => ({ tables: sum.tables + row.tables, guests: sum.guests + row.guests, sales: sum.sales + row.sales, tips: sum.tips + row.tips }), { tables: 0, guests: 0, sales: 0, tips: 0 });
    const tableRows = rows.map((row) => `<tr><td>${receiptText(row.waiter.name)}</td><td>${row.tables}</td><td>${row.guests}</td><td>${currencySymbol} ${row.sales.toFixed(2)}</td><td>${currencySymbol} ${row.tips.toFixed(2)}</td></tr>`).join("");
    const result = await Swal.fire({ title: "Cierre por mesero", html: `<div class="waiter-close-date">${receiptText(date)}</div><div class="waiter-close-scroll"><table class="waiter-close-table"><thead><tr><th>Mesero</th><th>Mesas</th><th>Clientes</th><th>Ventas</th><th>Propinas</th></tr></thead><tbody>${tableRows}</tbody><tfoot><tr><th>Totales</th><th>${totals.tables}</th><th>${totals.guests}</th><th>${currencySymbol} ${totals.sales.toFixed(2)}</th><th>${currencySymbol} ${totals.tips.toFixed(2)}</th></tr></tfoot></table></div>`, width: "760px", showCancelButton: true, confirmButtonText: "Imprimir cierre", cancelButtonText: "Cerrar" });
    if (!result.isConfirmed) return;
    const printWindow = window.open("", "_blank", "width=760,height=720");
    if (!printWindow) { await Swal.fire({ icon: "warning", title: "Ventana bloqueada", text: "Permita ventanas emergentes para imprimir el cierre." }); return; }
    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Cierre por mesero ${receiptText(date)}</title><style>@page{size:auto;margin:12mm}body{font-family:Arial,sans-serif;color:#102c43}h1{margin:0 0 4px}p{margin:0 0 20px;color:#607985}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #ccd9de;padding:9px;text-align:right}th:first-child,td:first-child{text-align:left}tfoot{font-weight:bold}footer{margin-top:20px;font-size:12px}</style></head><body><h1>Cierre por mesero</h1><p>${receiptText(date)} · ${receiptText(user.branches[0]?.name ?? "Sucursal")}</p><table><thead><tr><th>Mesero</th><th>Mesas</th><th>Clientes</th><th>Ventas</th><th>Propinas</th></tr></thead><tbody>${tableRows}</tbody><tfoot><tr><th>Totales</th><th>${totals.tables}</th><th>${totals.guests}</th><th>${currencySymbol} ${totals.sales.toFixed(2)}</th><th>${currencySymbol} ${totals.tips.toFixed(2)}</th></tr></tfoot></table><footer>Generado ${receiptText(new Date().toLocaleString("es-NI"))}</footer><script>window.onload=()=>{window.print();window.close();}<\/script></body></html>`);
    printWindow.document.close();
  }
  async function openReservations() {
    const today = new Date().toLocaleDateString("en-CA");
    const datePrompt = await Swal.fire({ title: "Agenda de reservas", input: "date", inputValue: today, showCancelButton: true, confirmButtonText: "Ver agenda", cancelButtonText: "Cerrar" });
    if (!datePrompt.isConfirmed) return;
    const date = String(datePrompt.value || today);
    const branchId = user.branches[0]?.id ?? "";
    const response = await authenticatedFetch(`${apiUrl}/restaurant/reservations?branchId=${branchId}&date=${date}`);
    const reservations = await response.json().catch(() => []) as Array<{ id: string; customerName: string; phone: string; partySize: number; reservedAt: string; durationMinutes: number; status: string; notes?: string | null; table?: { name: string; floorPlan: { name: string } } | null }> & { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "error", title: "No se pudo abrir la agenda", text: reservations.message }); return; }
    const labels: Record<string, string> = { PENDING: "Pendiente", CONFIRMED: "Confirmada", SEATED: "En mesa", COMPLETED: "Completada", CANCELLED: "Cancelada", NO_SHOW: "No llegó" };
    const rows = reservations.map((reservation) => `<tr><td>${receiptText(new Date(reservation.reservedAt).toLocaleTimeString("es-NI", { hour: "2-digit", minute: "2-digit" }))}</td><td>${receiptText(reservation.customerName)}<small>${receiptText(reservation.phone)}</small></td><td>${reservation.partySize}</td><td>${receiptText(reservation.table ? `${reservation.table.floorPlan.name} · ${reservation.table.name}` : "Sin mesa")}</td><td>${receiptText(labels[reservation.status] ?? reservation.status)}</td></tr>`).join("");
    const agenda = await Swal.fire({ title: `Reservas · ${date}`, html: reservations.length ? `<div class="waiter-close-scroll"><table class="waiter-close-table reservation-table"><thead><tr><th>Hora</th><th>Cliente</th><th>Personas</th><th>Mesa</th><th>Estado</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p>No hay reservas para esta fecha.</p>`, width: "820px", showCancelButton: true, showDenyButton: reservations.length > 0, confirmButtonText: "+ Nueva reserva", denyButtonText: "Cambiar estado", cancelButtonText: "Cerrar" });
    if (agenda.isConfirmed) {
      const tableOptions = floorPlans.filter((plan) => plan.active).flatMap((plan) => plan.tables.filter((table) => table.active).map((table) => `<option value="${table.id}">${receiptText(plan.name)} · ${receiptText(table.name)} (${table.capacity})</option>`)).join("");
      const created = await Swal.fire({ title: "Nueva reserva", html: `<div class="reservation-form"><label>Cliente<input id="reservation-name" maxlength="120"></label><label>Teléfono<input id="reservation-phone" maxlength="30"></label><label>Personas<input id="reservation-guests" type="number" min="1" max="100" value="2"></label><label>Fecha y hora<input id="reservation-time" type="datetime-local" value="${date}T18:00"></label><label>Duración (min)<input id="reservation-duration" type="number" min="15" max="720" value="90"></label><label>Mesa<select id="reservation-table"><option value="">Asignar después</option>${tableOptions}</select></label><label class="reservation-notes">Notas<textarea id="reservation-notes" maxlength="500"></textarea></label></div>`, width: "680px", showCancelButton: true, confirmButtonText: "Guardar reserva", cancelButtonText: "Cancelar", preConfirm: () => { const value = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement)?.value ?? ""; const customerName = value("reservation-name").trim(); const phone = value("reservation-phone").trim(); if (customerName.length < 2 || phone.length < 7) { Swal.showValidationMessage("Ingrese el nombre y un teléfono válido."); return false; } return { customerName, phone, partySize: Number(value("reservation-guests")), reservedAt: new Date(value("reservation-time")).toISOString(), durationMinutes: Number(value("reservation-duration")), tableId: value("reservation-table") || undefined, notes: value("reservation-notes").trim() || undefined }; } });
      if (created.isConfirmed) {
        const saveResponse = await authenticatedFetch(`${apiUrl}/restaurant/reservations`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ branchId, ...created.value }) });
        const saved = await saveResponse.json().catch(() => ({})) as { message?: string };
        await Swal.fire(saveResponse.ok ? { toast: true, position: "top-end", icon: "success", title: "Reserva registrada", showConfirmButton: false, timer: 1800 } : { icon: "error", title: "No se pudo reservar", text: saved.message });
      }
    } else if (agenda.isDenied) {
      const selection = await Swal.fire({ title: "Actualizar reserva", input: "select", inputOptions: Object.fromEntries(reservations.filter((reservation) => !["COMPLETED", "CANCELLED", "NO_SHOW"].includes(reservation.status)).map((reservation) => [reservation.id, `${new Date(reservation.reservedAt).toLocaleTimeString("es-NI", { hour: "2-digit", minute: "2-digit" })} · ${reservation.customerName}`])), showCancelButton: true, confirmButtonText: "Continuar" });
      if (!selection.isConfirmed) return;
      const reservation = reservations.find((item) => item.id === selection.value);
      const allowed = reservation?.status === "PENDING" ? { CONFIRMED: "Confirmar", CANCELLED: "Cancelar", NO_SHOW: "No llegó" } : reservation?.status === "CONFIRMED" ? { SEATED: "Sentar", CANCELLED: "Cancelar", NO_SHOW: "No llegó" } : { COMPLETED: "Completar", CANCELLED: "Cancelar" };
      const status = await Swal.fire({ title: reservation?.customerName, input: "select", inputOptions: allowed, showCancelButton: true, confirmButtonText: "Actualizar" });
      if (!status.isConfirmed) return;
      const updateResponse = await authenticatedFetch(`${apiUrl}/restaurant/reservations/${selection.value}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: status.value }) });
      const updated = await updateResponse.json().catch(() => ({})) as { message?: string };
      await Swal.fire(updateResponse.ok ? { toast: true, position: "top-end", icon: "success", title: "Reserva actualizada", showConfirmButton: false, timer: 1800 } : { icon: "error", title: "No se pudo actualizar", text: updated.message });
    }
  }
  async function openOffPremise(serviceType: "TAKEAWAY" | "DELIVERY") {
    if (!canManageOrders) return;
    const isDelivery = serviceType === "DELIVERY";
    const now = new Date(Date.now() + 30 * 60000); now.setSeconds(0, 0);
    const localPromised = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const prompt = await Swal.fire({ title: isDelivery ? "Nuevo delivery" : "Nuevo pedido para llevar", html: `<div class="reservation-form"><label>Cliente<input id="off-name" maxlength="120"></label><label>Teléfono<input id="off-phone" maxlength="30"></label><label>Hora prometida<input id="off-time" type="datetime-local" value="${localPromised}"></label>${isDelivery ? `<label>Costo de envío<input id="off-fee" type="number" min="0" step="0.01" value="0"></label><label class="reservation-notes">Dirección<textarea id="off-address" maxlength="300"></textarea></label>` : ""}<label class="reservation-notes">Notas<textarea id="off-notes" maxlength="500"></textarea></label></div>`, width: "650px", showCancelButton: true, confirmButtonText: "Abrir pedido", cancelButtonText: "Cancelar", preConfirm: () => { const value = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement)?.value ?? ""; const customerName = value("off-name").trim(); const customerPhone = value("off-phone").trim(); const deliveryAddress = value("off-address").trim(); if (customerName.length < 2 || customerPhone.length < 7 || (isDelivery && !deliveryAddress)) { Swal.showValidationMessage(isDelivery ? "Complete cliente, teléfono y dirección." : "Complete cliente y teléfono."); return false; } return { branchId: user.branches[0]?.id, serviceType, customerName, customerPhone, promisedAt: new Date(value("off-time")).toISOString(), deliveryAddress: isDelivery ? deliveryAddress : undefined, deliveryFee: isDelivery ? Number(value("off-fee")) : 0, notes: value("off-notes").trim() || undefined }; } });
    if (!prompt.isConfirmed) return;
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/off-premise`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(prompt.value) });
    const order = await response.json().catch(() => ({})) as OpenOrder & { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "error", title: "No se pudo abrir el pedido", text: order.message }); return; }
    setCart([]); setActiveOrder(order); setOpenOrders((current) => [...current, order]);
  }
  function selectExternalOrder(order: OpenOrder) {
    setActiveOrder(order);
    const restored = (order.data.items ?? []).flatMap((item) => {
      const product = products.find((candidate) => candidate.id === item.productId);
      return product ? [{ lineId: item.lineId ?? item.productId, product, quantity: item.quantity, discountPercent: item.discountPercent, discountReason: item.discountReason, notes: item.notes ?? "", modifiers: item.modifiers ?? [] }] : [];
    });
    setCart(restored);
    setShowExternalOrders(false);
  }
  async function updateActiveDelivery(update: { driverId?: string; status?: string }) {
    if (!activeOrder || activeOrder.serviceType !== "DELIVERY") return;
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}/delivery`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(update) });
    const result = await response.json().catch(() => ({})) as OpenOrder & { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "error", title: "No se pudo actualizar el delivery", text: result.message }); return; }
    setActiveOrder(result); setOpenOrders((current) => current.map((order) => order.id === result.id ? result : order));
  }
  async function cancelActiveOrder() {
    if (!activeOrder) return;
    if (!activeOrder.table) activeOrder.table = { id: "", code: "", name: activeOrder.customerName ?? (activeOrder.serviceType === "DELIVERY" ? "Delivery" : "Para llevar"), capacity: 0, status: "", active: true, floorPlan: { name: activeOrder.branch?.name ?? "Sucursal" } };
    const confirmation = await Swal.fire({ icon: "warning", title: `Cancelar comanda de ${activeOrder.table.name}`, text: "La mesa quedará disponible y se descartará el carrito.", showCancelButton: true, confirmButtonText: "Cancelar comanda", cancelButtonText: "Volver" });
    if (!confirmation.isConfirmed) return;
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}/cancel`, { method: "POST" });
    if (response.ok) { setOpenOrders((current) => current.filter(({ id }) => id !== activeOrder.id)); setActiveOrder(null); setCart([]); }
  }
  async function sendActiveOrderToKitchen() {
    if (!activeOrder || cart.length === 0) return;
    if (!hasPendingPreparation) {
      await Swal.fire({ icon: "info", title: "Sin productos para cocina", text: "Los productos pendientes son de entrega directa o ya fueron enviados." });
      return;
    }
    const saveResponse = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: {
          currency: saleCurrency,
          customerId,
          invoiceDiscount,
          invoiceDiscountReason,
          items: cart.map((line) => ({
            lineId: line.lineId,
            productId: line.product.id,
            quantity: line.quantity,
            discountPercent: line.discountPercent,
            discountReason: line.discountReason,
            notes: line.notes,
            modifiers: line.modifiers,
          })),
          payments,
        },
      }),
    });
    if (!saveResponse.ok) {
      const saveResult = await saveResponse.json().catch(() => ({})) as { message?: string };
      await Swal.fire({ icon: "warning", title: "No se pudo guardar la comanda", text: saveResult.message });
      return;
    }
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}/kitchen`, { method: "POST" });
    const result = await response.json().catch(() => ({})) as { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "warning", title: "No se pudo enviar", text: result.message }); return; }
    await refreshOpenOrders();
    await Swal.fire({ toast: true, position: "top-end", icon: "success", title: "Comanda enviada a cocina", showConfirmButton: false, timer: 1800 });
  }
  async function markActiveOrderServed() {
    if (!activeOrder) return;
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}/served`, { method: "POST" });
    const result = await response.json().catch(() => ({})) as OpenOrder & { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "warning", title: "No se pudo marcar como servida", text: result.message }); return; }
    setActiveOrder(result);
    setOpenOrders((current) => current.map((order) => order.id === result.id ? result : order));
    await Swal.fire({ toast: true, position: "top-end", icon: "success", title: "Pedido marcado como servido", showConfirmButton: false, timer: 1800 });
  }
  async function transferActiveOrder() {
    if (!activeOrder) return;
    if (!activeOrder.table) { await Swal.fire({ icon: "info", title: "Acción no disponible", text: "Los pedidos externos no necesitan cambio de mesa." }); return; }
    const available = floorPlans.flatMap((plan) => plan.tables.map((table) => ({ plan, table }))).filter(({ table }) => table.active && table.id !== activeOrder.tableId && !openOrders.some(({ tableId }) => tableId === table.id));
    if (!available.length) { await Swal.fire({ icon: "info", title: "No hay mesas libres" }); return; }
    const selection = await Swal.fire({ title: "Transferir comanda", input: "select", inputOptions: Object.fromEntries(available.map(({ plan, table }) => [table.id, `${plan.name} · ${table.name}`])), showCancelButton: true, confirmButtonText: "Transferir", cancelButtonText: "Cancelar" });
    if (!selection.isConfirmed) return;
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}/transfer`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tableId: selection.value }) });
    const moved = await response.json().catch(() => ({})) as OpenOrder & { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "error", title: "No se pudo transferir", text: moved.message }); return; }
    setActiveOrder(moved); setOpenOrders((current) => current.map((order) => order.id === moved.id ? moved : order));
    await Swal.fire({ toast: true, position: "top-end", icon: "success", title: `Comanda transferida a ${moved.table?.name ?? "mesa"}`, showConfirmButton: false, timer: 1800 });
  }
  function movableOrderTargets(requireOpenOrder = false) {
    return floorPlans
      .flatMap((plan) => plan.tables.map((table) => ({ plan, table, order: openOrders.find((order) => order.tableId === table.id) })))
      .filter(({ table, order }) => table.active && table.id !== activeOrder?.tableId && (requireOpenOrder ? Boolean(order) : Boolean(order) || table.status === "AVAILABLE"));
  }
  async function moveActiveOrderItem() {
    if (!activeOrder || !cart.length) return;
    if (!activeOrder.table) { await Swal.fire({ icon: "info", title: "Acción no disponible", text: "Los productos de pedidos externos no se trasladan a mesas." }); return; }
    const targets = movableOrderTargets();
    if (!targets.length) { await Swal.fire({ icon: "info", title: "No hay otra mesa disponible" }); return; }
    const productSelection = await Swal.fire({ title: "Trasladar producto", input: "select", inputOptions: Object.fromEntries(cart.map((line) => [line.product.id, `${line.product.name} · ${line.quantity}`])), showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Cancelar" });
    if (!productSelection.isConfirmed) return;
    const selectedLine = cart.find((line) => line.lineId === productSelection.value) ?? cart.find((line) => line.product.id === productSelection.value);
    if (!selectedLine) return;
    const quantitySelection = await Swal.fire({ title: selectedLine.product.name, input: "number", inputLabel: `Cantidad a trasladar (máximo ${selectedLine.quantity})`, inputValue: selectedLine.quantity, inputAttributes: { min: selectedLine.product.allowFractionalSale ? "0.01" : "1", max: String(selectedLine.quantity), step: selectedLine.product.allowFractionalSale ? "0.01" : "1" }, inputValidator: (value) => { const quantity = Number(value); return !Number.isFinite(quantity) || quantity <= 0 || quantity > selectedLine.quantity || (!selectedLine.product.allowFractionalSale && !Number.isInteger(quantity)) ? "Ingrese una cantidad válida." : undefined; }, showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Cancelar" });
    if (!quantitySelection.isConfirmed) return;
    const targetSelection = await Swal.fire({ title: "Mesa de destino", input: "select", inputOptions: Object.fromEntries(targets.map(({ plan, table, order }) => [table.id, `${plan.name} · ${table.name}${order ? " · comanda abierta" : " · disponible"}`])), showCancelButton: true, confirmButtonText: "Trasladar", cancelButtonText: "Cancelar" });
    if (!targetSelection.isConfirmed) return;
    const quantity = Number(quantitySelection.value);
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}/move-items`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetTableId: targetSelection.value, items: [{ lineId: selectedLine.lineId, productId: selectedLine.product.id, quantity }] }) });
    const result = await response.json().catch(() => ({})) as { message?: string; sourceClosed?: boolean };
    if (!response.ok) { await Swal.fire({ icon: "error", title: "No se pudo trasladar", text: result.message }); return; }
    if (result.sourceClosed) { setActiveOrder(null); setCart([]); }
    else setCart((current) => current.map((line) => line.lineId === selectedLine.lineId ? { ...line, quantity: line.quantity - quantity } : line).filter((line) => line.quantity > 0));
    await refreshOpenOrders();
    await Swal.fire({ toast: true, position: "top-end", icon: "success", title: "Producto trasladado", showConfirmButton: false, timer: 1800 });
  }
  async function mergeActiveOrder() {
    if (!activeOrder || !cart.length) return;
    if (!activeOrder.table) { await Swal.fire({ icon: "info", title: "Acción no disponible", text: "Los pedidos para llevar y delivery no se unen con mesas." }); return; }
    const targets = movableOrderTargets(true);
    if (!targets.length) { await Swal.fire({ icon: "info", title: "No hay otra mesa con comanda abierta" }); return; }
    if (!activeOrder.table) return;
    const selection = await Swal.fire({ icon: "warning", title: `Unir ${activeOrder.table.name}`, text: "Todos sus productos pasarán a la mesa seleccionada y esta mesa quedará libre.", input: "select", inputOptions: Object.fromEntries(targets.map(({ plan, table }) => [table.id, `${plan.name} · ${table.name}`])), showCancelButton: true, confirmButtonText: "Unir mesas", cancelButtonText: "Cancelar" });
    if (!selection.isConfirmed) return;
    const response = await authenticatedFetch(`${apiUrl}/restaurant/orders/${activeOrder.id}/move-items`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetTableId: selection.value, items: cart.map((line) => ({ lineId: line.lineId, productId: line.product.id, quantity: line.quantity })) }) });
    const result = await response.json().catch(() => ({})) as { message?: string };
    if (!response.ok) { await Swal.fire({ icon: "error", title: "No se pudieron unir", text: result.message }); return; }
    setActiveOrder(null); setCart([]); setSplitMode(false); setSplitQuantities({});
    await refreshOpenOrders();
    await Swal.fire({ toast: true, position: "top-end", icon: "success", title: "Mesas unidas", showConfirmButton: false, timer: 1800 });
  }
  async function completeSale() {
    if (!canCheckout) {
      await Swal.fire({ icon: "warning", title: "Cobro no autorizado", text: "Solicite a un cajero que finalice esta cuenta." });
      return;
    }
    if (!checkoutCart.length) {
      await Swal.fire({
        icon: "warning",
        title: "Agrega productos a la venta",
      });
      return;
    }
    if (paid < payableTotal) {
      await Swal.fire({
        icon: "warning",
        title: "Pago incompleto",
        text: `Faltan ${currencySymbol} ${(payableTotal - paid).toFixed(2)}.`,
      });
      return;
    }
    setProcessing(true);
    try {
      const response = await authenticatedFetch(`${apiUrl}/sales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: user.branches[0]?.id,
          orderId: activeOrder?.id,
          currency: saleCurrency,
          idempotencyKey: paymentAttemptId,
          customerId: customerId || undefined,
          tipAmount,
          tipWaiterId: activeOrder?.assignedWaiterId ?? activeOrder?.assignedWaiter?.id,
          tipPaymentMethodId: tipAmount > 0 ? tipPaymentMethodId : undefined,
          items: checkoutCart.map((line) => ({
            lineId: line.lineId,
            productId: line.product.id,
            quantity: line.quantity,
            discountPercent: line.discountPercent,
            discountReason: line.discountReason,
            modifierOptionIds: line.modifiers.map((modifier) => modifier.optionId),
          })),
          discountPercent: invoiceDiscount,
          discountReason: invoiceDiscountReason,
          payments: payments.map((payment) => ({
            ...payment,
            amount: Number(payment.amount),
            bankId: payment.bankId || undefined,
            posTerminalId: payment.posTerminalId || undefined,
            reference: payment.reference || undefined,
            cardType:
              setup.paymentMethods.find(
                (method) => method.id === payment.paymentMethodId,
              )?.kind === "POS"
                ? payment.cardType
                : undefined,
          })),
        }),
      });
      const result = (await response.json()) as SalesInvoice & {
        message?: string;
        orderRemaining?: boolean;
      };
      if (!response.ok)
        throw new Error(result.message ?? "No se pudo completar la venta.");
      if (result.orderRemaining) {
        const charged = new Map(checkoutCart.map((line) => [line.lineId, line.quantity]));
        setCart((current) => current.map((line) => ({ ...line, quantity: line.quantity - (charged.get(line.lineId) ?? 0) })).filter((line) => line.quantity > 0));
        setSplitMode(false);
        setSplitQuantities({});
        await refreshOpenOrders();
      } else {
        setCart([]);
      }
      setPayments([
        {
          paymentMethodId: setup.paymentMethods[0]?.id ?? "",
          amount: 0,
          bankId: "",
          posTerminalId: "",
          cardType: "DEBIT",
          reference: "",
        },
      ]);
      setInvoiceDiscount(0);
      setInvoiceDiscountReason("");
      setTipAmount(0);
      if (activeOrder && !result.orderRemaining)
        setOpenOrders((current) =>
          current.filter(({ id }) => id !== activeOrder.id),
        );
      if (!result.orderRemaining) setActiveOrder(null);
      setPaymentAttemptId(globalThis.crypto.randomUUID());
      await onRefresh();
      await Swal.fire({
        icon: "success",
        title: result.orderRemaining ? "Pago parcial completado" : "Venta completada",
        html: `<strong>${result.number}</strong><br>Venta ${currencySymbol} ${Number(result.total).toFixed(2)}${Number(result.tipAmount ?? 0) > 0 ? `<br>Propina ${currencySymbol} ${Number(result.tipAmount).toFixed(2)}` : ""}<br>Cambio ${currencySymbol} ${Number(result.changeAmount).toFixed(2)}`,
        confirmButtonText: "Aceptar",
      });
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo completar",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
    } finally {
      setProcessing(false);
    }
  }

  async function suspendCurrentSale() {
    if (!cart.length) {
      await Swal.fire({
        icon: "warning",
        title: "No hay productos para suspender",
      });
      return;
    }
    const prompt = await Swal.fire({
      title: "Suspender venta",
      input: "text",
      inputLabel: "Nombre o referencia",
      inputPlaceholder: "Ej. Mesa 3 o cliente esperando",
      showCancelButton: true,
      confirmButtonText: "Suspender",
      inputValidator: (value) =>
        value.trim().length < 2 ? "Escribe al menos 2 caracteres." : undefined,
    });
    if (!prompt.isConfirmed) return;
    const data = {
      currency: saleCurrency,
      customerId,
      invoiceDiscount,
      invoiceDiscountReason,
      items: cart.map((line) => ({
        lineId: line.lineId,
        productId: line.product.id,
        quantity: line.quantity,
        discountPercent: line.discountPercent,
        discountReason: line.discountReason,
        notes: line.notes,
        modifiers: line.modifiers,
      })),
      payments,
    };
    const response = await authenticatedFetch(`${apiUrl}/sales/suspended`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchId: user.branches[0]?.id,
        label: prompt.value.trim(),
        data,
      }),
    });
    const result = (await response
      .json()
      .catch(() => ({}))) as SuspendedSale & { message?: string };
    if (!response.ok) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo suspender",
        text: result.message,
      });
      return;
    }
    setSuspendedSales((current) => [result, ...current]);
    setCart([]);
    setCustomerId("");
    setInvoiceDiscount(0);
    setInvoiceDiscountReason("");
    setPayments([
      {
        paymentMethodId: setup.paymentMethods[0]?.id ?? "",
        amount: 0,
        bankId: "",
        posTerminalId: "",
        cardType: "DEBIT",
        reference: "",
      },
    ]);
    setPaymentAttemptId(globalThis.crypto.randomUUID());
    await Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Venta suspendida",
      showConfirmButton: false,
      timer: 2200,
    });
  }
  async function restoreSuspended(suspended: SuspendedSale) {
    const restored = (suspended.data.items ?? []).flatMap((item) => {
      const product = products.find(
        (candidate) => candidate.id === item.productId,
      );
      return product
        ? [
            {
              lineId: item.lineId ?? item.productId,
              product,
              quantity: item.quantity,
              discountPercent: item.discountPercent,
              discountReason: item.discountReason,
              notes: item.notes ?? "",
              modifiers: item.modifiers ?? [],
            },
          ]
        : [];
    });
    setCart(restored);
    setSaleCurrency(
      suspended.data.currency ??
        (setup.business.defaultCurrency === "USD" ? "USD" : "NIO"),
    );
    setCustomerId(suspended.data.customerId ?? "");
    setInvoiceDiscount(suspended.data.invoiceDiscount ?? 0);
    setInvoiceDiscountReason(suspended.data.invoiceDiscountReason ?? "");
    if (suspended.data.payments?.length) setPayments(suspended.data.payments);
    await cancelSuspended(suspended, false);
    setShowSuspended(false);
    setPaymentAttemptId(globalThis.crypto.randomUUID());
  }
  async function cancelSuspended(suspended: SuspendedSale, confirm = true) {
    if (confirm) {
      const decision = await Swal.fire({
        icon: "warning",
        title: `Cancelar ${suspended.label}`,
        text: "El borrador se eliminará sin afectar inventario ni caja.",
        showCancelButton: true,
        confirmButtonText: "Eliminar borrador",
        cancelButtonText: "Volver",
      });
      if (!decision.isConfirmed) return;
    }
    const response = await authenticatedFetch(
      `${apiUrl}/sales/suspended/${suspended.id}/cancel`,
      { method: "POST" },
    );
    if (response.ok)
      setSuspendedSales((current) =>
        current.filter((item) => item.id !== suspended.id),
      );
  }

  async function voidInvoice(invoice: SalesInvoice) {
    const confirmation = await Swal.fire({
      title: `Anular ${invoice.number}`,
      text: "El inventario y los movimientos de caja serán revertidos.",
      icon: "warning",
      input: "textarea",
      inputLabel: "Motivo obligatorio",
      inputPlaceholder: "Describe el motivo de la anulación",
      showCancelButton: true,
      confirmButtonText: "Anular venta",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#e45f48",
      inputValidator: (value) =>
        value.trim().length < 3
          ? "Escribe un motivo de al menos 3 caracteres."
          : undefined,
    });
    if (!confirmation.isConfirmed) return;
    const response = await authenticatedFetch(
      `${apiUrl}/sales/${invoice.id}/void`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: confirmation.value.trim() }),
      },
    );
    const result = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    if (!response.ok) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo anular",
        text: result.message ?? "Ocurrió un error inesperado.",
      });
      return;
    }
    setSelectedInvoice(null);
    await onRefresh();
    await Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Venta anulada e inventario restaurado",
      showConfirmButton: false,
      timer: 2600,
    });
  }

  async function printInvoice(invoice: SalesInvoice) {
    await printThermalReceipt(invoice, setup.business);
  }

  async function returnCompleted() {
    setReturningInvoice(null);
    setSelectedInvoice(null);
    await onRefresh();
    await Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Devolución completada e inventario restaurado",
      showConfirmButton: false,
      timer: 2800,
    });
  }

  async function createCustomer() {
    const prompt = await Swal.fire<{
      name: string;
      taxId: string;
      phone: string;
      email: string;
    }>({
      title: "Agregar cliente",
      html: '<div class="swal-customer-form"><label>Nombre completo o razón social<input id="customer-name" class="swal2-input" autocomplete="name" /></label><label>Cédula o RUC<input id="customer-tax-id" class="swal2-input" /></label><label>Teléfono<input id="customer-phone" class="swal2-input" autocomplete="tel" /></label><label>Correo electrónico<input id="customer-email" class="swal2-input" type="email" autocomplete="email" /></label></div>',
      showCancelButton: true,
      confirmButtonText: "Guardar cliente",
      cancelButtonText: "Cancelar",
      focusConfirm: false,
      preConfirm: () => {
        const popup = Swal.getPopup();
        const name =
          popup
            ?.querySelector<HTMLInputElement>("#customer-name")
            ?.value.trim() ?? "";
        const taxId =
          popup
            ?.querySelector<HTMLInputElement>("#customer-tax-id")
            ?.value.trim() ?? "";
        const phone =
          popup
            ?.querySelector<HTMLInputElement>("#customer-phone")
            ?.value.trim() ?? "";
        const email =
          popup
            ?.querySelector<HTMLInputElement>("#customer-email")
            ?.value.trim() ?? "";
        if (name.length < 2) {
          Swal.showValidationMessage(
            "Escribe el nombre completo o razón social.",
          );
          return false;
        }
        if (email && !/^\S+@\S+\.\S+$/.test(email)) {
          Swal.showValidationMessage("Escribe un correo electrónico válido.");
          return false;
        }
        return { name, taxId, phone, email };
      },
    });
    if (!prompt.isConfirmed || !prompt.value) return;
    const response = await authenticatedFetch(`${apiUrl}/sales/customers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: prompt.value.name,
        taxId: prompt.value.taxId || undefined,
        phone: prompt.value.phone || undefined,
        email: prompt.value.email || undefined,
      }),
    });
    const result = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };
    if (!response.ok || !result.id) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo crear el cliente",
        text: result.message ?? "Error inesperado.",
      });
      return;
    }
    await onRefresh();
    setCustomerId(result.id);
  }

  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="sales"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onBack,
          sales: () => {
            void onRefresh();
          },
          inventory: () => {
            void onInventory();
          },
          cash: () => {
            void onCash();
          },
          reports: onReports,
          customers: () => {
            void onCustomers();
          },
          admin: () => {
            void onAdmin();
          },
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content sales-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" type="button" onClick={onBack}>
              ← Volver al resumen
            </button>
            <p className="eyebrow">Punto de venta</p>
            <h1>Nueva venta</h1>
          </div>
          <div className="branch-selector">
            <label className="sale-currency-selector">
              Moneda
              <select
                aria-label="Moneda de la venta"
                value={saleCurrency}
                onChange={(event) =>
                  setSaleCurrency(event.target.value as "NIO" | "USD")
                }
              >
                <option value="NIO">NIO</option>
                <option value="USD">USD</option>
              </select>
            </label>
            <span className="live-dot" />
            {user.branches[0]?.name ?? "Sin sucursal"}
          </div>
        </header>
        <div className="dashboard-rule" />
        {loading ? (
          <div className="catalog-empty">
            <span className="loading-spinner dark-spinner" />
            <p>Cargando punto de venta...</p>
          </div>
        ) : (
          <div className="pos-layout">
            <section className="pos-products">
              <div className="pos-search">
                <span>⌕</span>
                <input
                  ref={searchInputRef}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && results[0])
                      addProduct(results[0]);
                  }}
                  placeholder="Buscar o escanear nombre, código interno o código de barras"
                  autoFocus
                />
              </div>
              {results.length > 0 && (
                <div className="pos-results">
                  {results.map((product) => (
                    <button
                      type="button"
                      key={product.id}
                      onClick={() => addProduct(product)}
                    >
                      <span>
                        <strong>{product.name}</strong>
                        <small>
                          {product.internalCode}
                          {product.barcode ? ` · ${product.barcode}` : ""}
                        </small>
                      </span>
                      <span>
                        {currencySymbol}{" "}
                        {(Number(product.salePrice) * currencyFactor).toFixed(
                          2,
                        )}
                        <small>
                          {Number(product.inventory[0]?.quantity ?? 0).toFixed(
                            2,
                          )}{" "}
                          disponibles
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div className="cart-table">
                <div className="cart-row cart-heading">
                  <span>Producto</span>
                  <span>Cantidad</span>
                  <span>Precio</span>
                  <span>Desc. %</span>
                  <span>Total</span>
                  <span />
                </div>
                {cart.length === 0 ? (
                  <div className="cart-empty">
                    Busca un producto para comenzar la venta.
                  </div>
                ) : (
                  cart.map((line) => {
                    const progress = kitchenProgress(line.lineId, line.product.id);
                    return (
                    <div className="cart-row" key={line.lineId}>
                      <span>
                        <strong>{line.product.name}</strong>
                        <small>{line.product.internalCode}</small>
                        {line.modifiers.length > 0 && <small className="cart-modifiers">{line.modifiers.map((modifier) => `${modifier.groupName}: ${modifier.optionName}`).join(" · ")}</small>}
                        {activeOrder && !line.product.requiresPreparation && (
                          <em className="direct-service-badge">Entrega directa · no va a cocina</em>
                        )}
                        {progress.sent > 0 && (
                          <span className="kitchen-line-progress">
                            {progress.pending > 0 && <em>{progress.pending} pendiente</em>}
                            {progress.preparing > 0 && <em>{progress.preparing} preparando</em>}
                            {progress.ready > 0 && <em className="ready">{progress.ready} listo</em>}
                            {canCancelKitchenItems && <button type="button" onClick={() => void cancelKitchenProduct(line.lineId, line.product.id)}>Cancelar enviado</button>}
                          </span>
                        )}
                        {activeOrder && <input className="kitchen-note" disabled={!canManageOrders} value={line.notes} maxLength={250} onChange={(event) => updateCart(line.lineId, { notes: event.target.value })} placeholder="Nota para cocina" />}
                      </span>
                      <span className="split-quantity-cell">
                        <input
                          type="number"
                          min={progress.sent || (line.product.allowFractionalSale ? 0.01 : 1)}
                          step={line.product.allowFractionalSale ? "0.01" : "1"}
                          disabled={splitMode || Boolean(activeOrder && !canManageOrders)}
                          value={line.quantity}
                          onKeyDown={(event) => {
                            if (!line.product.allowFractionalSale && [".", ",", "e", "-"].includes(event.key)) event.preventDefault();
                          }}
                          onChange={(event) => {
                            const entered = Number(event.target.value);
                            const normalized = line.product.allowFractionalSale ? entered : Math.trunc(entered);
                            updateCart(line.lineId, { quantity: Math.max(progress.sent, line.product.allowFractionalSale ? 0.01 : 1, normalized) });
                          }}
                        />
                        {splitMode && <label>Cobrar<input type="number" min="0" max={line.quantity} step={line.product.allowFractionalSale ? "0.01" : "1"} value={splitQuantities[line.lineId] ?? 0} onKeyDown={(event) => { if (!line.product.allowFractionalSale && [".", ",", "e", "-"].includes(event.key)) event.preventDefault(); }} onChange={(event) => { const entered = Number(event.target.value); const normalized = line.product.allowFractionalSale ? entered : Math.trunc(entered); setSplitQuantities((current) => ({ ...current, [line.lineId]: Math.min(line.quantity, Math.max(0, normalized)) })); }} /></label>}
                      </span>
                      <span>
                        {currencySymbol}{" "}
                        {(
                          (Number(line.product.salePrice) + line.modifiers.reduce((total, modifier) => total + modifier.priceDelta, 0)) * currencyFactor
                        ).toFixed(2)}
                      </span>
                      <span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={line.discountPercent}
                          onChange={(event) =>
                            updateCart(line.lineId, {
                              discountPercent: Number(event.target.value),
                            })
                          }
                        />
                        {line.discountPercent > 0 && (
                          <input
                            className="discount-reason"
                            value={line.discountReason}
                            onChange={(event) =>
                              updateCart(line.lineId, {
                                discountReason: event.target.value,
                              })
                            }
                            placeholder="Motivo"
                          />
                        )}
                      </span>
                      <strong>
                        {currencySymbol}{" "}
                        {(
                          (Number(line.product.salePrice) + line.modifiers.reduce((total, modifier) => total + modifier.priceDelta, 0)) *
                          currencyFactor *
                          line.quantity *
                          (1 - line.discountPercent / 100)
                        ).toFixed(2)}
                      </strong>
                      <button
                        type="button"
                        disabled={progress.sent > 0 || Boolean(activeOrder && !canManageOrders)}
                        title={progress.sent > 0 ? "Este producto ya fue enviado a cocina" : activeOrder && !canManageOrders ? "Su rol no puede modificar la comanda" : "Eliminar producto"}
                        onClick={() =>
                          setCart((current) =>
                            current.filter(
                              (item) => item.lineId !== line.lineId,
                            ),
                          )
                        }
                      >
                        ×
                      </button>
                    </div>
                    );
                  })
                )}
              </div>
              <div className="sales-history">
                <div className="sales-history-heading">
                  <h2>Ventas recientes</h2>
                  <button type="button" onClick={onReports}>
                    Ver historial completo →
                  </button>
                </div>
                {invoices.slice(0, 5).map((invoice) => (
                  <span key={invoice.id}>
                    <button
                      className="sale-number-link"
                      type="button"
                      onClick={() => setSelectedInvoice(invoice)}
                    >
                      {invoice.number}
                    </button>
                    <small>
                      {new Date(invoice.createdAt).toLocaleString("es-NI")}
                    </small>
                    <em>{saleStatusLabel(invoice.status)}</em>
                    <strong>
                      {businessCurrencySymbol({
                        defaultCurrency: invoice.currency,
                      })}{" "}
                      {Number(invoice.total).toFixed(2)}
                    </strong>
                  </span>
                ))}
              </div>
            </section>
            <aside className="checkout-panel">
              <section className="pos-service-card">
                <div className="pos-service-heading"><span className="pos-service-icon">▦</span><span><small>Tipo de servicio</small><strong>{activeOrder ? activeOrder.table ? `${activeOrder.table.floorPlan.name} · ${activeOrder.table.name}` : `${activeOrder.serviceType === "DELIVERY" ? "Delivery" : "Para llevar"} · ${activeOrder.customerName ?? "Cliente"}` : "Venta de mostrador"}</strong></span></div>
                {floorPlans.some(({ active, tables }) => active && tables.some((table) => table.active)) ? <select aria-label="Seleccionar mesa o comanda" value={activeOrder?.tableId ?? ""} onChange={(event) => { if (!event.target.value) { setActiveOrder(null); return; } const table = floorPlans.flatMap((plan) => plan.tables).find(({ id }) => id === event.target.value); if (table) void chooseTable(table); }}><option value="">Mostrador · sin mesa</option>{floorPlans.filter(({ active }) => active).map((plan) => <optgroup label={plan.name} key={plan.id}>{plan.tables.filter(({ active }) => active).map((table) => <option disabled={!canManageOrders && !openOrders.some(({ tableId }) => tableId === table.id)} value={table.id} key={table.id}>{table.name} · {table.capacity} pers.{openOrders.some(({ tableId }) => tableId === table.id) ? " · comanda abierta" : " · disponible"}</option>)}</optgroup>)}</select> : canManageOrders ? <button className="pos-configure-tables" type="button" onClick={() => void onAdmin()}>Configurar salones y mesas →</button> : null}
                {activeOrder && <div className="pos-order-state"><span><i />{activeOrder.servedAt ? "Pedido servido" : allKitchenItemsReady ? "Pedido listo para servir" : "Comanda abierta"} · {activeOrder.guestCount} personas</span><span className="pos-order-actions">{canManageOrders && <button className="add-order-products" type="button" onClick={() => { setSearch(""); window.requestAnimationFrame(() => searchInputRef.current?.focus()); }}>+ Agregar productos</button>}{canCheckout && <button className={splitMode ? "split-active" : ""} type="button" onClick={() => { setSplitMode((current) => !current); setSplitQuantities({}); }}>{splitMode ? "Cancelar división" : "Dividir cuenta"}</button>}{canManageOrders && <button type="button" disabled={!hasPendingPreparation} title={hasPendingPreparation ? "Enviar productos nuevos a preparación" : "No hay productos pendientes que requieran cocina"} onClick={() => void sendActiveOrderToKitchen()}>Enviar a cocina</button>}{activeOrder.kitchenTickets?.length ? <button type="button" onClick={() => printKitchenTicket(activeOrder.kitchenTickets![activeOrder.kitchenTickets!.length - 1])}>Imprimir comanda</button> : null}{canServeOrders && allKitchenItemsReady && !activeOrder.servedAt && <button className="serve-order-action" type="button" onClick={() => void markActiveOrderServed()}>Marcar servido</button>}{canManageOrders && <button type="button" onClick={() => void transferActiveOrder()}>Cambiar mesa</button>}{canManageOrders && <button type="button" disabled={!cart.length} onClick={() => void moveActiveOrderItem()}>Trasladar producto</button>}{canManageOrders && <button type="button" disabled={!cart.length} onClick={() => void mergeActiveOrder()}>Unir mesa</button>}{canManageOrders && <button type="button" onClick={() => void cancelActiveOrder()}>Cancelar</button>}</span></div>}
                {canUseKitchen && <button className="open-kitchen-display" type="button" onClick={onKitchen}>Ver pantalla de cocina →</button>}
                {activeOrder && <label className="waiter-selector"><span>Mesero responsable</span><select value={activeOrder.assignedWaiterId ?? activeOrder.assignedWaiter?.id ?? ""} disabled={!canManageOrders} onChange={(event) => void assignActiveWaiter(event.target.value)}><option value="" disabled>Seleccionar mesero</option>{serviceStaff.map((staff) => <option key={staff.id} value={staff.id}>{staff.firstName} {staff.lastName}</option>)}</select></label>}
                <button className="waiter-close-action" type="button" onClick={() => void openWaiterClose()}>Cierre por mesero</button>
                <button className="reservation-action" type="button" onClick={() => void openReservations()}>Agenda de reservas</button>
                <div className="off-premise-actions"><button type="button" onClick={() => void openOffPremise("TAKEAWAY")}>+ Para llevar</button><button type="button" onClick={() => void openOffPremise("DELIVERY")}>+ Delivery</button></div>
                <button className="external-orders-action" type="button" onClick={() => setShowExternalOrders(true)}>Pedidos externos <b>{openOrders.filter((order) => order.serviceType !== "DINE_IN").length}</b></button>
                {openOrders.some((order) => order.serviceType !== "DINE_IN") && <select className="off-premise-orders" value={activeOrder?.serviceType !== "DINE_IN" ? activeOrder?.id ?? "" : ""} onChange={(event) => { const order = openOrders.find((item) => item.id === event.target.value); if (order) selectExternalOrder(order); }}><option value="">Pedidos externos abiertos</option>{openOrders.filter((order) => order.serviceType !== "DINE_IN").map((order) => <option key={order.id} value={order.id}>{order.serviceType === "DELIVERY" ? "Delivery" : "Para llevar"} · {order.customerName}</option>)}</select>}
                {activeOrder?.serviceType === "DELIVERY" && <div className="delivery-tracking"><span>Estado: <strong>{({ PENDING: "Pendiente", PREPARING: "En preparación", READY: "Listo", DISPATCHED: "Despachado", DELIVERED: "Entregado", CANCELLED: "Cancelado" } as Record<string,string>)[activeOrder.deliveryStatus ?? "PENDING"]}</strong></span><label>Repartidor<select value={activeOrder.driverId ?? activeOrder.driver?.id ?? ""} onChange={(event) => void updateActiveDelivery({ driverId: event.target.value })}><option value="">Sin asignar</option>{serviceStaff.map((staff) => <option key={staff.id} value={staff.id}>{staff.firstName} {staff.lastName}</option>)}</select></label><div>{activeOrder.deliveryStatus === "READY" && <button type="button" onClick={() => void updateActiveDelivery({ status: "DISPATCHED" })}>Despachar</button>}{activeOrder.deliveryStatus === "DISPATCHED" && <button type="button" onClick={() => void updateActiveDelivery({ status: "DELIVERED" })}>Marcar entregado</button>}</div></div>}
              </section>
              <div className="customer-selector">
                <select
                  value={customerId}
                  onChange={(event) => setCustomerId(event.target.value)}
                >
                  <option value="">Consumidor final</option>
                  {setup.customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    void createCustomer();
                  }}
                >
                  ＋ Cliente
                </button>
              </div>
              <h2>Resumen</h2>
              <dl>
                <div>
                  <dt>Subtotal</dt>
                  <dd>
                    {currencySymbol} {itemSubtotal.toFixed(2)}
                  </dd>
                </div>
                <div>
                  <dt>Descuento productos</dt>
                  <dd>
                    - {currencySymbol} {itemDiscountTotal.toFixed(2)}
                  </dd>
                </div>
                <div className="invoice-discount">
                  <dt>Descuento factura %</dt>
                  <dd>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={invoiceDiscount}
                      onChange={(event) =>
                        setInvoiceDiscount(Number(event.target.value))
                      }
                    />
                  </dd>
                </div>
                {invoiceDiscount > 0 && (
                  <div>
                    <dt>Motivo</dt>
                    <dd>
                      <input
                        value={invoiceDiscountReason}
                        onChange={(event) =>
                          setInvoiceDiscountReason(event.target.value)
                        }
                      />
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Impuestos</dt>
                  <dd>
                    {currencySymbol} {taxTotal.toFixed(2)}
                  </dd>
                </div>
                {deliveryFee > 0 && <div><dt>Envío</dt><dd>{currencySymbol} {deliveryFee.toFixed(2)}</dd></div>}
                <div className="tip-entry">
                  <dt>Propina</dt>
                  <dd><input aria-label="Monto de propina" type="number" min="0" step="0.01" value={tipAmount} onChange={(event) => setTipAmount(Math.max(0, Number(event.target.value)))} /></dd>
                </div>
                {tipAmount > 0 && <div className="tip-entry"><dt>Método propina</dt><dd><select value={tipPaymentMethodId} onChange={(event) => setTipPaymentMethodId(event.target.value)}>{setup.paymentMethods.map((method) => <option key={method.id} value={method.id}>{method.name}</option>)}</select></dd></div>}
                <div className="checkout-total">
                  <dt>Total a pagar</dt>
                  <dd>
                    {currencySymbol} {payableTotal.toFixed(2)}
                  </dd>
                </div>
              </dl>
              <div className="payment-heading">
                <h3>Pagos</h3>
                <button
                  type="button"
                  onClick={() =>
                    setPayments((current) => [
                      ...current,
                      {
                        paymentMethodId: setup.paymentMethods[0]?.id ?? "",
                        amount: 0,
                        bankId: "",
                        posTerminalId: "",
                        cardType: "DEBIT",
                        reference: "",
                      },
                    ])
                  }
                >
                  ＋ Mixto
                </button>
              </div>
              <div className="payment-list">
                {payments.map((payment, index) => {
                  const method = setup.paymentMethods.find(
                    (item) => item.id === payment.paymentMethodId,
                  );
                  return (
                    <div className="payment-line" key={index}>
                      <select
                        value={payment.paymentMethodId}
                        onChange={(event) =>
                          updatePayment(index, {
                            paymentMethodId: event.target.value,
                            bankId: "",
                            posTerminalId: "",
                          })
                        }
                      >
                        {setup.paymentMethods.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={payment.amount}
                        onChange={(event) =>
                          updatePayment(index, {
                            amount: Number(event.target.value),
                          })
                        }
                        placeholder="Monto"
                      />
                      {(method?.kind === "BANK_TRANSFER" ||
                        method?.kind === "POS") && (
                        <select
                          value={payment.bankId}
                          onChange={(event) =>
                            updatePayment(index, {
                              bankId: event.target.value,
                              posTerminalId: "",
                            })
                          }
                        >
                          <option value="">Banco</option>
                          {setup.banks.map((bank) => (
                            <option key={bank.id} value={bank.id}>
                              {bank.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {method?.kind === "POS" && (
                        <>
                          <select
                            value={payment.posTerminalId}
                            onChange={(event) =>
                              updatePayment(index, {
                                posTerminalId: event.target.value,
                              })
                            }
                          >
                            <option value="">Terminal POS</option>
                            {setup.terminals
                              .filter(
                                (terminal) =>
                                  !payment.bankId ||
                                  terminal.bankId === payment.bankId,
                              )
                              .map((terminal) => (
                                <option key={terminal.id} value={terminal.id}>
                                  {terminal.name}
                                </option>
                              ))}
                          </select>
                          <select
                            value={payment.cardType}
                            onChange={(event) =>
                              updatePayment(index, {
                                cardType: event.target.value as
                                  | "DEBIT"
                                  | "CREDIT",
                              })
                            }
                          >
                            <option value="DEBIT">Débito</option>
                            <option value="CREDIT">Crédito</option>
                          </select>
                        </>
                      )}{" "}
                      {method?.kind !== "CASH" && (
                        <input
                          value={payment.reference}
                          onChange={(event) =>
                            updatePayment(index, {
                              reference: event.target.value,
                            })
                          }
                          placeholder="Referencia"
                        />
                      )}
                      {payments.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPayments((current) =>
                              current.filter(
                                (_, paymentIndex) => paymentIndex !== index,
                              ),
                            )
                          }
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="payment-balance">
                <span>
                  Pagado{" "}
                  <strong>
                    {currencySymbol} {paid.toFixed(2)}
                  </strong>
                </span>
                <span>
                  Pendiente{" "}
                  <strong>
                    {currencySymbol} {Math.max(0, payableTotal - paid).toFixed(2)}
                  </strong>
                </span>
                <span>
                  Cambio{" "}
                  <strong>
                    {currencySymbol} {change.toFixed(2)}
                  </strong>
                </span>
              </div>
              <div className="sale-final-actions">
                <button
                  className="suspend-sale"
                  type="button"
                  disabled={processing || cart.length === 0}
                  onClick={() => {
                    void suspendCurrentSale();
                  }}
                >
                  Suspender
                </button>
                <button
                  className="complete-sale"
                  type="button"
                  disabled={processing || cart.length === 0 || !canCheckout}
                  onClick={() => {
                    void completeSale();
                  }}
                >
                  {!canCheckout
                    ? "Solo el cajero puede cobrar"
                    : processing
                    ? "Procesando..."
                    : `Cobrar ${currencySymbol} ${total.toFixed(2)}`}
                </button>
              </div>
              <button
                className="suspended-sales-link"
                type="button"
                onClick={() => setShowSuspended(true)}
              >
                Ventas suspendidas <b>{suspendedSales.length}</b>
              </button>
            </aside>
          </div>
        )}
        {selectedInvoice && (
          <SaleDetailModal
            invoice={selectedInvoice}
            canVoid={Boolean(user.permissions?.includes("sales.void"))}
            canReturn={Boolean(user.permissions?.includes("returns.process"))}
            onVoid={() => {
              void voidInvoice(selectedInvoice);
            }}
            onReturn={() => setReturningInvoice(selectedInvoice)}
            onPrint={() => {
              void printInvoice(selectedInvoice);
            }}
            onClose={() => setSelectedInvoice(null)}
          />
        )}
        {returningInvoice && (
          <SaleReturnModal
            invoice={returningInvoice}
            setup={setup}
            onComplete={returnCompleted}
            onClose={() => setReturningInvoice(null)}
          />
        )}
        {showExternalOrders && (
          <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowExternalOrders(false); }}>
            <section className="external-orders-modal">
              <header className="modal-heading"><div><p className="eyebrow">Operación en curso</p><h2>Pedidos externos</h2><p>Para llevar y delivery ordenados por hora prometida.</p></div><button type="button" onClick={() => setShowExternalOrders(false)}>×</button></header>
              <div className="external-order-filters"><input value={externalSearch} onChange={(event) => setExternalSearch(event.target.value)} placeholder="Buscar cliente, teléfono, dirección o repartidor" /><select value={externalType} onChange={(event) => setExternalType(event.target.value as typeof externalType)}><option value="ALL">Todos los tipos</option><option value="TAKEAWAY">Para llevar</option><option value="DELIVERY">Delivery</option></select><select value={externalStatus} onChange={(event) => setExternalStatus(event.target.value)}><option value="ALL">Todos los estados</option><option value="TAKEAWAY">Para llevar abierto</option><option value="PENDING">Pendiente</option><option value="PREPARING">En preparación</option><option value="READY">Listo</option><option value="DISPATCHED">Despachado</option></select></div>
              <div className="external-order-summary"><span><b>{externalOrders.length}</b> pedidos visibles</span><button type="button" onClick={() => void refreshOpenOrders()}>Actualizar</button></div>
              <div className="external-order-list">{externalOrders.length === 0 ? <p className="cash-empty">No hay pedidos que coincidan con los filtros.</p> : externalOrders.map((order) => { const promised = order.promisedAt ? new Date(order.promisedAt) : null; const delayed = Boolean(promised && promised.getTime() < Date.now() && !["DELIVERED", "CANCELLED"].includes(order.deliveryStatus ?? "")); const itemCount = (order.data.items ?? []).reduce((sum, item) => sum + Number(item.quantity), 0); return <article key={order.id} className={delayed ? "is-delayed" : ""}><div className="external-order-kind"><span>{order.serviceType === "DELIVERY" ? "Delivery" : "Para llevar"}</span><em>{order.serviceType === "DELIVERY" ? deliveryStatusLabels[order.deliveryStatus ?? "PENDING"] : "Abierto"}</em></div><div><strong>{order.customerName}</strong><small>{order.customerPhone}{order.deliveryAddress ? ` · ${order.deliveryAddress}` : ""}</small></div><div><strong>{promised ? promised.toLocaleTimeString("es-NI", { hour: "2-digit", minute: "2-digit" }) : "Sin hora"}</strong><small>{delayed ? "Pedido atrasado" : `${itemCount} productos`}</small></div><div><strong>{order.driver ? `${order.driver.firstName} ${order.driver.lastName}` : order.serviceType === "DELIVERY" ? "Sin repartidor" : "Retiro en local"}</strong><small>{order.status === "PAID" ? "Pagado" : "Pendiente de cobro"}</small></div><button type="button" onClick={() => selectExternalOrder(order)}>Abrir pedido</button></article>; })}</div>
            </section>
          </div>
        )}
        {showSuspended && (
          <div
            className="modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowSuspended(false);
            }}
          >
            <section className="suspended-modal">
              <header>
                <div>
                  <p className="eyebrow">Borradores</p>
                  <h2>Ventas suspendidas</h2>
                  <span>
                    No afectan inventario ni caja hasta que se cobran.
                  </span>
                </div>
                <button type="button" onClick={() => setShowSuspended(false)}>
                  ×
                </button>
              </header>
              {suspendedSales.length === 0 ? (
                <p className="cash-empty">No hay ventas suspendidas.</p>
              ) : (
                <div className="suspended-list">
                  {suspendedSales.map((suspended) => (
                    <div key={suspended.id}>
                      <span>
                        <strong>{suspended.label}</strong>
                        <small>
                          {new Date(suspended.createdAt).toLocaleString(
                            "es-NI",
                          )}{" "}
                          · {suspended.data.items?.length ?? 0} productos
                        </small>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void restoreSuspended(suspended);
                        }}
                      >
                        Recuperar
                      </button>
                      <button
                        className="danger"
                        type="button"
                        onClick={() => {
                          void cancelSuspended(suspended);
                        }}
                      >
                        Cancelar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </section>
    </main>
  );
}

function SaleReturnModal({
  invoice,
  setup,
  onComplete,
  onClose,
}: {
  invoice: SalesInvoice;
  setup: SalesSetup;
  onComplete: () => Promise<void>;
  onClose: () => void;
}) {
  const currencySymbol = invoice.currency === "USD" ? "US$" : "C$";
  const available = invoice.items.map((item) => ({
    item,
    returned:
      invoice.returns
        ?.flatMap((returnDoc) => returnDoc.items)
        .filter((returnedItem) => returnedItem.invoiceItemId === item.id)
        .reduce(
          (sum, returnedItem) => sum + Number(returnedItem.quantity),
          0,
        ) ?? 0,
  }));
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [reason, setReason] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState(
    invoice.payments[0]?.paymentMethod
      ? (setup.paymentMethods.find(
          (method) => method.name === invoice.payments[0].paymentMethod.name,
        )?.id ??
          setup.paymentMethods[0]?.id ??
          "")
      : (setup.paymentMethods[0]?.id ?? ""),
  );
  const [saving, setSaving] = useState(false);
  const total = available.reduce(
    (sum, { item }) =>
      sum +
      (Number(item.lineTotal) * (quantities[item.id] ?? 0)) /
        Number(item.quantity),
    0,
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const items = available
      .filter(({ item }) => (quantities[item.id] ?? 0) > 0)
      .map(({ item }) => ({
        invoiceItemId: item.id,
        quantity: quantities[item.id],
      }));
    if (!items.length) {
      await Swal.fire({
        icon: "warning",
        title: "Selecciona al menos una cantidad",
      });
      return;
    }
    setSaving(true);
    try {
      const response = await authenticatedFetch(
        `${apiUrl}/sales/${invoice.id}/returns`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reason,
            items,
            refunds: [
              { paymentMethodId, amount: Math.round(total * 100) / 100 },
            ],
          }),
        },
      );
      const result = (await response.json().catch(() => ({}))) as {
        message?: string | string[];
      };
      if (!response.ok)
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(", ")
            : (result.message ?? "No se pudo completar la devolución."),
        );
      await onComplete();
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo devolver",
        text: error instanceof Error ? error.message : "Error inesperado.",
      });
    } finally {
      setSaving(false);
    }
  }
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form className="sale-return-modal" onSubmit={submit}>
        <header>
          <div>
            <p className="eyebrow">Devolución</p>
            <h2>{invoice.number}</h2>
            <span>Selecciona los productos y cantidades que regresan.</span>
          </div>
          <button type="button" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="return-items">
          <div className="return-row return-heading">
            <span>Producto</span>
            <span>Vendido</span>
            <span>Disponible</span>
            <span>Devolver</span>
            <span>Reembolso</span>
          </div>
          {available.map(({ item, returned }) => {
            const remaining = Number(item.quantity) - returned;
            return (
              <div className="return-row" key={item.id}>
                <span>
                  <strong>{item.product.name}</strong>
                  <small>{item.product.internalCode}</small>
                </span>
                <span>{Number(item.quantity).toFixed(2)}</span>
                <span>{remaining.toFixed(2)}</span>
                <input
                  type="number"
                  min="0"
                  max={remaining}
                  step="0.01"
                  value={quantities[item.id] ?? 0}
                  onChange={(event) =>
                    setQuantities((current) => ({
                      ...current,
                      [item.id]: Number(event.target.value),
                    }))
                  }
                />
                <strong>
                  {currencySymbol}{" "}
                  {(
                    (Number(item.lineTotal) * (quantities[item.id] ?? 0)) /
                    Number(item.quantity)
                  ).toFixed(2)}
                </strong>
              </div>
            );
          })}
        </div>
        <div className="return-fields">
          <label>
            Motivo
            <textarea
              required
              minLength={3}
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Motivo de la devolución"
            />
          </label>
          <label>
            Método de reembolso
            <select
              required
              value={paymentMethodId}
              onChange={(event) => setPaymentMethodId(event.target.value)}
            >
              {setup.paymentMethods.map((method) => (
                <option key={method.id} value={method.id}>
                  {method.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="return-total">
          <span>Total a reembolsar</span>
          <strong>
            {currencySymbol} {total.toFixed(2)}
          </strong>
        </div>
        <footer>
          <button className="secondary-action" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-action" type="submit" disabled={saving}>
            {saving ? "Procesando..." : "Confirmar devolución"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function ThermalReceipt({ invoice }: { invoice: SalesInvoice }) {
  const paid = invoice.payments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0,
  );
  const currencySymbol = businessCurrencySymbol({
    defaultCurrency: invoice.currency,
  });
  const statusLabels: Record<string, string> = {
    PAID: "PAGADA",
    VOIDED: "ANULADA",
    PARTIALLY_RETURNED: "DEVUELTA PARCIAL",
    FULLY_RETURNED: "DEVUELTA TOTAL",
  };
  return (
    <section className="thermal-receipt" aria-hidden="true">
      <header>
        <strong>NEXOREST</strong>
        <span>Comprobante de venta</span>
      </header>
      <div className="thermal-separator" />
      <dl className="thermal-info">
        <div>
          <dt>Factura:</dt>
          <dd>{invoice.number}</dd>
        </div>
        <div>
          <dt>Fecha:</dt>
          <dd>
            {new Date(invoice.paidAt ?? invoice.createdAt).toLocaleString(
              "es-NI",
            )}
          </dd>
        </div>
        <div>
          <dt>Cliente:</dt>
          <dd>{invoice.customer?.name ?? "Consumidor final"}</dd>
        </div>
        <div>
          <dt>Cajero:</dt>
          <dd>
            {invoice.createdBy
              ? `${invoice.createdBy.firstName} ${invoice.createdBy.lastName}`
              : "No disponible"}
          </dd>
        </div>
        <div>
          <dt>Estado:</dt>
          <dd>{statusLabels[invoice.status] ?? invoice.status}</dd>
        </div>
      </dl>
      <div className="thermal-separator" />
      <div className="thermal-items">
        {invoice.items.map((item) => (
          <div className="thermal-item" key={item.id}>
            <strong>{item.product.name}</strong>
            <small>{item.product.internalCode}</small>
            <span>
              {Number(item.quantity).toFixed(2)} x {currencySymbol}{" "}
              {Number(item.unitPrice).toFixed(2)}
            </span>
            <b>
              {currencySymbol} {Number(item.lineTotal).toFixed(2)}
            </b>
            {Number(item.discountAmount) > 0 && (
              <em>
                Desc. -{currencySymbol} {Number(item.discountAmount).toFixed(2)}
              </em>
            )}
            {Number(item.taxAmount) > 0 && (
              <em>
                Impuesto {currencySymbol} {Number(item.taxAmount).toFixed(2)}
              </em>
            )}
          </div>
        ))}
      </div>
      <div className="thermal-separator" />
      <dl className="thermal-totals">
        <div>
          <dt>Subtotal</dt>
          <dd>
            {currencySymbol} {Number(invoice.subtotal).toFixed(2)}
          </dd>
        </div>
        {Number(invoice.discountTotal) > 0 && (
          <div>
            <dt>Descuentos</dt>
            <dd>
              - {currencySymbol} {Number(invoice.discountTotal).toFixed(2)}
            </dd>
          </div>
        )}
        <div>
          <dt>Impuestos</dt>
          <dd>
            {currencySymbol} {Number(invoice.taxTotal).toFixed(2)}
          </dd>
        </div>
        <div className="thermal-total">
          <dt>TOTAL</dt>
          <dd>
            {currencySymbol} {Number(invoice.total).toFixed(2)}
          </dd>
        </div>
        <div>
          <dt>Pagado</dt>
          <dd>
            {currencySymbol} {paid.toFixed(2)}
          </dd>
        </div>
        <div>
          <dt>Cambio</dt>
          <dd>
            {currencySymbol} {Number(invoice.changeAmount).toFixed(2)}
          </dd>
        </div>
      </dl>
      <div className="thermal-separator" />
      <section className="thermal-payments">
        <strong>FORMA DE PAGO</strong>
        {invoice.payments.map((payment) => (
          <div key={payment.id}>
            <span>{payment.paymentMethod.name}</span>
            <b>
              {currencySymbol} {Number(payment.amount).toFixed(2)}
            </b>
            {(payment.bank?.name || payment.reference) && (
              <small>
                {[
                  payment.bank?.name,
                  payment.reference ? `Ref. ${payment.reference}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            )}
          </div>
        ))}
      </section>
      <div className="thermal-separator" />
      <footer>Gracias por su compra</footer>
    </section>
  );
}

function SaleDetailModal({
  invoice,
  canVoid,
  canReturn,
  onVoid,
  onReturn,
  onPrint,
  onClose,
}: {
  invoice: SalesInvoice;
  canVoid: boolean;
  canReturn: boolean;
  onVoid: () => void;
  onReturn: () => void;
  onPrint: () => void;
  onClose: () => void;
}) {
  const paid = invoice.payments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0,
  );
  const currencySymbol = invoice.currency === "USD" ? "US$" : "C$";
  const status = saleStatusLabel(invoice.status);
  return (
    <div
      className="modal-backdrop sale-detail-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="sale-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sale-detail-title"
      >
        <ThermalReceipt invoice={invoice} />
        <header>
          <div>
            <p className="eyebrow">Detalle de venta</p>
            <h2 id="sale-detail-title">Factura {invoice.number}</h2>
            <span>
              {new Date(invoice.paidAt ?? invoice.createdAt).toLocaleString(
                "es-NI",
              )}{" "}
              · {invoice.customer?.name ?? "Consumidor final"}
            </span>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar">
            ×
          </button>
        </header>
        <div className="sale-detail-meta">
          <span>
            Estado
            <strong
              className={
                invoice.status === "PAID" ? "sale-paid" : "sale-voided"
              }
            >
              {status}
            </strong>
          </span>
          <span>
            Cajero
            <strong>
              {invoice.createdBy
                ? `${invoice.createdBy.firstName} ${invoice.createdBy.lastName}`
                : "No disponible"}
            </strong>
          </span>
          <span>
            Productos<strong>{invoice.items.length}</strong>
          </span>
        </div>
        <div className="sale-detail-table">
          <div className="sale-detail-row sale-detail-heading">
            <span>Producto</span>
            <span>Cant.</span>
            <span>Precio</span>
            <span>Desc.</span>
            <span>Impuesto</span>
            <span>Total</span>
          </div>
          {invoice.items.map((item) => (
            <div className="sale-detail-row" key={item.id}>
              <span>
                <strong>{item.product.name}</strong>
                <small>{item.product.internalCode}</small>
              </span>
              <span>{Number(item.quantity).toFixed(2)}</span>
              <span>
                {currencySymbol} {Number(item.unitPrice).toFixed(2)}
              </span>
              <span>
                {Number(item.discountPercent).toFixed(2)}%
                <small>
                  - {currencySymbol} {Number(item.discountAmount).toFixed(2)}
                </small>
              </span>
              <span>
                {Number(item.taxRate).toFixed(2)}%
                <small>
                  {currencySymbol} {Number(item.taxAmount).toFixed(2)}
                </small>
              </span>
              <strong>
                {currencySymbol} {Number(item.lineTotal).toFixed(2)}
              </strong>
            </div>
          ))}
        </div>
        <div className="sale-detail-footer">
          <section>
            <h3>Pagos</h3>
            {invoice.payments.map((payment) => (
              <div className="sale-payment-detail" key={payment.id}>
                <span>
                  <strong>{payment.paymentMethod.name}</strong>
                  <small>
                    {[
                      payment.bank?.name,
                      payment.posTerminal?.name,
                      payment.cardType === "DEBIT"
                        ? "Débito"
                        : payment.cardType === "CREDIT"
                          ? "Crédito"
                          : null,
                      payment.reference ? `Ref. ${payment.reference}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
                <b>
                  {currencySymbol} {Number(payment.amount).toFixed(2)}
                </b>
              </div>
            ))}
          </section>
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>
                {currencySymbol} {Number(invoice.subtotal).toFixed(2)}
              </dd>
            </div>
            <div>
              <dt>Descuentos</dt>
              <dd>
                - {currencySymbol} {Number(invoice.discountTotal).toFixed(2)}
              </dd>
            </div>
            <div>
              <dt>Impuestos</dt>
              <dd>
                {currencySymbol} {Number(invoice.taxTotal).toFixed(2)}
              </dd>
            </div>
            <div className="sale-detail-total">
              <dt>Total</dt>
              <dd>
                {currencySymbol} {Number(invoice.total).toFixed(2)}
              </dd>
            </div>
            <div>
              <dt>Pagado</dt>
              <dd>
                {currencySymbol} {paid.toFixed(2)}
              </dd>
            </div>
            <div>
              <dt>Cambio</dt>
              <dd>
                {currencySymbol} {Number(invoice.changeAmount).toFixed(2)}
              </dd>
            </div>
          </dl>
        </div>
        {invoice.discounts.length > 0 && (
          <div className="sale-discount-notes">
            <strong>Motivos de descuento</strong>
            {invoice.discounts.map((discount) => (
              <span key={discount.id}>
                {discount.scope === "INVOICE" ? "Factura" : "Producto"}:{" "}
                {discount.reason} ({Number(discount.percent).toFixed(2)}%)
              </span>
            ))}
          </div>
        )}
        <footer>
          <div>
            {canVoid && invoice.status === "PAID" && (
              <button
                className="sale-void-action"
                type="button"
                onClick={onVoid}
              >
                Anular venta
              </button>
            )}
            {canReturn &&
              ["PAID", "PARTIALLY_RETURNED"].includes(invoice.status) && (
                <button
                  className="sale-return-action"
                  type="button"
                  onClick={onReturn}
                >
                  Registrar devolución
                </button>
              )}
          </div>
          <button className="secondary-action" type="button" onClick={onPrint}>
            Imprimir comprobante
          </button>
          <button className="primary-action" type="button" onClick={onClose}>
            Cerrar
          </button>
        </footer>
      </section>
    </div>
  );
}

function InventoryView({
  user,
  products,
  categories,
  measurementUnits,
  movements,
  entries,
  counts,
  loading,
  onRefresh,
  onBack,
  onSales,
  onCash,
  onReports,
  onCustomers,
  onAdmin,
  onLogout,
}: {
  user: AuthUser;
  products: CatalogProduct[];
  categories: CatalogCategory[];
  measurementUnits: MeasurementUnit[];
  movements: InventoryMovement[];
  entries: InventoryEntry[];
  counts: InventoryCount[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onBack: () => void;
  onSales: () => Promise<void>;
  onCash: () => Promise<void>;
  onReports: () => void;
  onCustomers: () => Promise<void>;
  onAdmin: () => Promise<void>;
  onLogout: () => void;
}) {
  const totalProducts = products.length;
  const stockAlerts = products
    .map((product) => ({
      product,
      alert: getStockAlert(
        Number(product.inventory[0]?.quantity ?? 0),
        Number(product.inventory[0]?.minimumQuantity ?? 0),
      ),
    }))
    .filter(({ alert }) => alert.level !== "HEALTHY");
  const lowStock = stockAlerts.length;
  const [search, setSearch] = useState("");
  const [showProductForm, setShowProductForm] = useState(false);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [editingProduct, setEditingProduct] = useState<CatalogProduct | null>(
    null,
  );
  const availableUnitOptions = measurementUnits.length
    ? measurementUnits
        .filter(
          (unit) =>
            unit.active ||
            unit.code === editingProduct?.inventoryUnit ||
            unit.code === editingProduct?.saleUnit,
        )
        .map((unit) => ({
          value: unit.code as UnitOfMeasure,
          label: `${unit.name} (${unit.abbreviation})`,
          abbreviation: unit.abbreviation,
        }))
    : unitOptions;
  const [barcodeValue, setBarcodeValue] = useState("");
  const [productPage, setProductPage] = useState(1);
  const [productsPerPage, setProductsPerPage] = useState(8);
  const [categorySearch, setCategorySearch] = useState("");
  const [inventoryTab, setInventoryTab] = useState<
    "products" | "entries" | "counts" | "movements" | "alerts"
  >("products");
  const [movementSearch, setMovementSearch] = useState("");
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [entryItems, setEntryItems] = useState<
    Array<{ productId: string; quantity: number; unitCost: number }>
  >([{ productId: "", quantity: 1, unitCost: 0 }]);
  const [savingEntry, setSavingEntry] = useState(false);
  const [showCountForm, setShowCountForm] = useState(false);
  const [countedQuantities, setCountedQuantities] = useState<
    Record<string, number>
  >({});
  const [savingCount, setSavingCount] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [recipeItems, setRecipeItems] = useState<Array<{ ingredientProductId: string; quantity: number }>>([]);
  const [modifierGroups, setModifierGroups] = useState<Array<{ name: string; required: boolean; minSelections: number; maxSelections: number; options: Array<{ name: string; priceDelta: number }> }>>([]);
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const visibleProducts = normalizedSearch
    ? products.filter((product) =>
        [product.name, product.internalCode, product.barcode ?? ""].some(
          (value) => value.toLocaleLowerCase().includes(normalizedSearch),
        ),
      )
    : products;
  const productPageCount = Math.max(
    1,
    Math.ceil(visibleProducts.length / productsPerPage),
  );
  const paginatedProducts = visibleProducts.slice(
    (productPage - 1) * productsPerPage,
    productPage * productsPerPage,
  );
  const normalizedCategorySearch = categorySearch.trim().toLocaleLowerCase();
  const visibleCategories = normalizedCategorySearch
    ? categories.filter((category) =>
        category.name.toLocaleLowerCase().includes(normalizedCategorySearch),
      )
    : categories;
  const normalizedMovementSearch = movementSearch.trim().toLocaleLowerCase();
  const visibleMovements = normalizedMovementSearch
    ? movements.filter((movement) =>
        [
          movement.product.name,
          movement.product.internalCode,
          movement.type,
          movement.reason ?? "",
          movement.responsibleName,
        ].some((value) =>
          value.toLocaleLowerCase().includes(normalizedMovementSearch),
        ),
      )
    : movements;
  const alertProducts = stockAlerts;

  useEffect(() => {
    setProductPage(1);
  }, [search, products.length, productsPerPage]);

  useEffect(() => {
    if (productPage > productPageCount) setProductPage(productPageCount);
  }, [productPage, productPageCount]);

  function generateBarcode() {
    const base = `200${Date.now().toString().slice(-9)}`;
    const checksum =
      (10 -
        (base
          .split("")
          .reduce(
            (sum, digit, index) =>
              sum + Number(digit) * (index % 2 === 0 ? 1 : 3),
            0,
          ) %
          10)) %
      10;
    setBarcodeValue(`${base}${checksum}`);
  }

  useEffect(() => {
    if (
      !showProductForm &&
      !showCategoryManager &&
      !showEntryForm &&
      !showCountForm
    )
      return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowProductForm(false);
        setShowCategoryManager(false);
        setShowEntryForm(false);
        setShowCountForm(false);
        setEditingProduct(null);
      }
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [showProductForm, showCategoryManager, showEntryForm, showCountForm]);

  async function apiRequest(path: string, options: RequestInit) {
    const response = await authenticatedFetch(`${apiUrl}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
    });
    const result = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string | string[];
    };
    if (!response.ok)
      throw new Error(
        Array.isArray(result.message)
          ? result.message.join(", ")
          : (result.message ?? "No se pudo completar la operación."),
      );
    return result;
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const purchasePrice = Number(form.get("purchasePrice"));
    const profitMargin = Number(form.get("profitMargin"));
    const manualSalePrice = form.get("manualSalePrice") === "on";
    const payload = {
      internalCode: String(form.get("internalCode") ?? "").trim(),
      barcode: String(form.get("barcode") ?? "").trim(),
      name: String(form.get("name") ?? "").trim(),
      description: String(form.get("description") ?? "").trim(),
      categoryId: String(form.get("categoryId") ?? ""),
      purchasePrice,
      profitMargin,
      salePrice: manualSalePrice
        ? Number(form.get("salePrice"))
        : Math.round(purchasePrice * (1 + profitMargin / 100) * 100) / 100,
      manualSalePrice,
      availableForSale: form.get("availableForSale") === "on",
      requiresPreparation: form.get("requiresPreparation") === "on",
      preparationStation: String(form.get("preparationStation") ?? "KITCHEN"),
      taxExempt: form.get("taxExempt") === "on",
      taxRate: Number(form.get("taxRate") ?? 0),
      inventoryUnit: String(form.get("inventoryUnit") ?? "UNIT"),
      saleUnit: String(form.get("saleUnit") ?? "UNIT"),
      saleUnitFactor: Number(form.get("saleUnitFactor") ?? 1),
      allowFractionalSale: form.get("allowFractionalSale") === "on",
      presentation: String(form.get("presentation") ?? "").trim(),
      ...(String(form.get("imageUrl") ?? "").trim()
        ? { imageUrl: String(form.get("imageUrl")).trim() }
        : {}),
      minimumQuantity: Number(form.get("minimumQuantity") ?? 0),
      branchId: user.branches[0]?.id,
      ...(!editingProduct
        ? { initialQuantity: Number(form.get("initialQuantity") ?? 0) }
        : {}),
    };
    setSavingProduct(true);
    try {
      const savedProduct = await apiRequest(
        editingProduct
          ? `/catalog/products/${editingProduct.id}`
          : "/catalog/products",
        {
          method: editingProduct ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );
      const productId = editingProduct?.id ?? savedProduct.id;
      if (productId) await apiRequest(`/catalog/products/${productId}/recipe`, {
        method: "PATCH",
        body: JSON.stringify({ items: recipeItems }),
      });
      if (productId) await apiRequest(`/catalog/products/${productId}/modifiers`, {
        method: "PATCH",
        body: JSON.stringify({ groups: modifierGroups }),
      });
      await onRefresh();
      setShowProductForm(false);
      setEditingProduct(null);
      setBarcodeValue("");
      setRecipeItems([]);
      setModifierGroups([]);
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: editingProduct ? "Producto actualizado" : "Producto creado",
        timer: 1800,
        timerProgressBar: true,
        showConfirmButton: false,
        width: "18rem",
        padding: ".65rem",
        customClass: { popup: "compact-toast", title: "compact-toast-title" },
      });
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo guardar",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
    } finally {
      setSavingProduct(false);
    }
  }

  async function createCategory() {
    const prompt = await Swal.fire({
      title: "Nueva categoría",
      input: "text",
      inputLabel: "Nombre",
      inputPlaceholder: "Ej. Bebidas",
      showCancelButton: true,
      confirmButtonText: "Crear",
      cancelButtonText: "Cancelar",
      inputValidator: (value) =>
        value.trim().length < 2 ? "Escribe al menos 2 caracteres." : undefined,
    });
    if (!prompt.isConfirmed) return;
    try {
      await apiRequest("/catalog/categories", {
        method: "POST",
        body: JSON.stringify({ name: prompt.value }),
      });
      await onRefresh();
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo crear",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
    }
  }

  async function renameCategory(category: CatalogCategory) {
    const prompt = await Swal.fire({
      title: "Renombrar categoría",
      input: "text",
      inputValue: category.name,
      showCancelButton: true,
      confirmButtonText: "Guardar",
      cancelButtonText: "Cancelar",
      inputValidator: (value) =>
        value.trim().length < 2 ? "Escribe al menos 2 caracteres." : undefined,
    });
    if (!prompt.isConfirmed) return;
    try {
      await apiRequest(`/catalog/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: prompt.value.trim() }),
      });
      await onRefresh();
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo actualizar",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
    }
  }

  async function toggleCategory(category: CatalogCategory) {
    const nextActive = !category.active;
    const confirmation = await Swal.fire({
      icon: "question",
      title: `${nextActive ? "Activar" : "Inactivar"} categoría`,
      text: `¿Deseas ${nextActive ? "activar" : "inactivar"} “${category.name}”?`,
      showCancelButton: true,
      confirmButtonText: nextActive ? "Sí, activar" : "Sí, inactivar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: nextActive ? "#16858d" : "#e86f51",
    });
    if (!confirmation.isConfirmed) return;
    try {
      await apiRequest(`/catalog/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: nextActive }),
      });
      await onRefresh();
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: `Categoría ${nextActive ? "activada" : "inactivada"}`,
        timer: 1800,
        showConfirmButton: false,
        width: "18rem",
        customClass: { popup: "compact-toast", title: "compact-toast-title" },
      });
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo cambiar el estado",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
    }
  }

  async function toggleProduct(product: CatalogProduct) {
    const nextStatus = product.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const activating = nextStatus === "ACTIVE";
    const confirmation = await Swal.fire({
      icon: "question",
      title: `${activating ? "Activar" : "Inactivar"} producto`,
      text: `¿Deseas ${activating ? "activar" : "inactivar"} “${product.name}”?`,
      showCancelButton: true,
      confirmButtonText: activating ? "Sí, activar" : "Sí, inactivar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: activating ? "#16858d" : "#e86f51",
    });
    if (!confirmation.isConfirmed) return;
    try {
      await apiRequest(`/catalog/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await onRefresh();
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: `Producto ${activating ? "activado" : "inactivado"}`,
        timer: 1800,
        showConfirmButton: false,
        width: "18rem",
        customClass: { popup: "compact-toast", title: "compact-toast-title" },
      });
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo cambiar el estado",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
    }
  }

  async function adjustProduct(product: CatalogProduct) {
    const result = await Swal.fire({
      title: `Ajustar ${product.name}`,
      html: '<select id="adjust-type" class="swal2-select"><option value="ADJUSTMENT_IN">Entrada</option><option value="ADJUSTMENT_OUT">Salida</option></select><input id="adjust-quantity" class="swal2-input" type="number" min="0.01" step="0.01" placeholder="Cantidad"><input id="adjust-reason" class="swal2-input" placeholder="Motivo obligatorio">',
      showCancelButton: true,
      confirmButtonText: "Registrar",
      cancelButtonText: "Cancelar",
      preConfirm: () => {
        const type = (
          document.getElementById("adjust-type") as HTMLSelectElement
        ).value;
        const quantity = Number(
          (document.getElementById("adjust-quantity") as HTMLInputElement)
            .value,
        );
        const reason = (
          document.getElementById("adjust-reason") as HTMLInputElement
        ).value.trim();
        if (quantity <= 0 || reason.length < 3) {
          Swal.showValidationMessage("Indica una cantidad válida y un motivo.");
          return false;
        }
        return { type, quantity, reason };
      },
    });
    if (!result.isConfirmed || !result.value) return;
    try {
      await apiRequest(`/catalog/products/${product.id}/adjust-inventory`, {
        method: "POST",
        body: JSON.stringify({
          ...result.value,
          branchId: user.branches[0]?.id,
        }),
      });
      await onRefresh();
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo ajustar",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
    }
  }

  async function saveInventoryEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const validItems = entryItems.filter(
      (item) => item.productId && item.quantity > 0,
    );
    if (validItems.length === 0) {
      await Swal.fire({
        icon: "warning",
        title: "Agrega al menos un producto",
      });
      return;
    }
    setSavingEntry(true);
    try {
      await apiRequest("/catalog/inventory-entries", {
        method: "POST",
        body: JSON.stringify({
          branchId: user.branches[0]?.id,
          reference: String(form.get("reference") ?? ""),
          source: String(form.get("source") ?? ""),
          notes: String(form.get("notes") ?? ""),
          reason: String(form.get("reason") ?? ""),
          items: validItems,
        }),
      });
      await onRefresh();
      setShowEntryForm(false);
      setEntryItems([{ productId: "", quantity: 1, unitCost: 0 }]);
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Entrada confirmada",
        timer: 1800,
        showConfirmButton: false,
        width: "18rem",
        customClass: { popup: "compact-toast", title: "compact-toast-title" },
      });
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo registrar la entrada",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
    } finally {
      setSavingEntry(false);
    }
  }

  function openCountForm() {
    setCountedQuantities(
      Object.fromEntries(
        products
          .filter((product) => product.status === "ACTIVE")
          .map((product) => [
            product.id,
            Number(product.inventory[0]?.quantity ?? 0),
          ]),
      ),
    );
    setShowCountForm(true);
  }

  async function saveInventoryCount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSavingCount(true);
    try {
      await apiRequest("/catalog/inventory-counts", {
        method: "POST",
        body: JSON.stringify({
          branchId: user.branches[0]?.id,
          reason: String(form.get("reason") ?? ""),
          notes: String(form.get("notes") ?? ""),
          items: Object.entries(countedQuantities).map(
            ([productId, countedQuantity]) => ({ productId, countedQuantity }),
          ),
        }),
      });
      await onRefresh();
      setShowCountForm(false);
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Conteo aprobado",
        timer: 1800,
        showConfirmButton: false,
        width: "18rem",
        customClass: { popup: "compact-toast", title: "compact-toast-title" },
      });
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo aprobar el conteo",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Error inesperado.",
      });
    } finally {
      setSavingCount(false);
    }
  }

  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="inventory"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onBack,
          sales: () => {
            void onSales();
          },
          inventory: () => {
            void onRefresh();
          },
          cash: () => {
            void onCash();
          },
          reports: onReports,
          customers: () => {
            void onCustomers();
          },
          admin: () => {
            void onAdmin();
          },
        }}
        onLogout={onLogout}
      />
      <section
        className={`dashboard-content catalog-content inventory-tab-${inventoryTab}`}
      >
        <header className="dashboard-header">
          <div>
            <button className="back-action" type="button" onClick={onBack}>
              ← Volver al resumen
            </button>
            <p className="eyebrow">Catálogo / Inventario</p>
            <h1>Productos</h1>
          </div>
          <div className="branch-selector">
            <span className="live-dot" />
            {user.branches[0]?.name ?? "Sin sucursal"}
            <span className="chevron">⌄</span>
          </div>
        </header>
        <div className="dashboard-rule" />
        <nav className="inventory-tabs" aria-label="Secciones de inventario">
          <button
            className={inventoryTab === "products" ? "tab-active" : ""}
            type="button"
            onClick={() => setInventoryTab("products")}
          >
            Productos <span>{products.length}</span>
          </button>
          <button
            className={inventoryTab === "entries" ? "tab-active" : ""}
            type="button"
            onClick={() => setInventoryTab("entries")}
          >
            Entradas <span>{entries.length}</span>
          </button>
          <button
            className={inventoryTab === "counts" ? "tab-active" : ""}
            type="button"
            onClick={() => setInventoryTab("counts")}
          >
            Conteo físico <span>{counts.length}</span>
          </button>
          <button
            className={inventoryTab === "movements" ? "tab-active" : ""}
            type="button"
            onClick={() => setInventoryTab("movements")}
          >
            Movimientos / Kardex <span>{movements.length}</span>
          </button>
          <button
            className={inventoryTab === "alerts" ? "tab-active" : ""}
            type="button"
            onClick={() => setInventoryTab("alerts")}
          >
            Alertas <span>{alertProducts.length}</span>
          </button>
        </nav>
        {alertProducts.length > 0 && (
          <aside className="stock-alert-banner" role="alert">
            <span className="stock-alert-icon">!</span>
            <div>
              <strong>
                {alertProducts.length === 1
                  ? "Producto con existencia por revisar"
                  : `${alertProducts.length} productos con existencia por revisar`}
              </strong>
              <div className="stock-alert-items">
                {alertProducts.slice(0, 5).map(({ product, alert }) => (
                  <span key={product.id}>
                    <b>{product.name}</b>:{" "}
                    {Number(product.inventory[0]?.quantity ?? 0).toFixed(2)}{" "}
                    uds. · {alert.label}
                  </span>
                ))}
                {alertProducts.length > 5 && (
                  <span>＋ {alertProducts.length - 5} alertas adicionales</span>
                )}
              </div>
            </div>
            <button type="button" onClick={() => setInventoryTab("alerts")}>
              Ver alertas →
            </button>
          </aside>
        )}
        <div className="catalog-toolbar">
          <div>
            <strong>{totalProducts}</strong>
            <span> productos en catálogo</span>
          </div>
          <div className="catalog-toolbar-actions">
            <button
              className="secondary-action"
              type="button"
              onClick={() => setShowCategoryManager(true)}
            >
              Administrar categorías
            </button>
            <button
              className="primary-action"
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setBarcodeValue("");
                setRecipeItems([]);
                setModifierGroups([]);
                setShowProductForm(true);
              }}
            >
              <span aria-hidden="true">＋</span>Nuevo producto
            </button>
          </div>
        </div>
        {showCategoryManager && (
          <div
            className="modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget)
                setShowCategoryManager(false);
            }}
          >
            <section
              className="category-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="category-modal-title"
            >
              <div className="modal-heading">
                <div>
                  <p className="eyebrow">Catálogo</p>
                  <h2 id="category-modal-title">Administrar categorías</h2>
                  <p>Crea, renombra o cambia el estado de tus categorías.</p>
                </div>
                <button
                  className="form-close"
                  type="button"
                  onClick={() => setShowCategoryManager(false)}
                  aria-label="Cerrar"
                >
                  ×
                </button>
              </div>
              <div className="category-tools">
                <div className="category-search">
                  <span aria-hidden="true">⌕</span>
                  <input
                    value={categorySearch}
                    onChange={(event) => setCategorySearch(event.target.value)}
                    placeholder="Buscar categoría"
                    aria-label="Buscar categoría"
                  />
                </div>
                <button
                  className="primary-action category-create"
                  type="button"
                  onClick={() => {
                    void createCategory();
                  }}
                >
                  ＋ Nueva categoría
                </button>
              </div>
              <div className="category-list">
                {categories.length === 0 ? (
                  <p className="category-empty">Todavía no hay categorías.</p>
                ) : visibleCategories.length === 0 ? (
                  <p className="category-empty">
                    No hay categorías que coincidan con “{categorySearch}”.
                  </p>
                ) : (
                  visibleCategories.map((category) => (
                    <div className="category-row" key={category.id}>
                      <span>
                        <strong>{category.name}</strong>
                        <small>
                          {category._count?.products ?? 0} productos
                        </small>
                      </span>
                      <em
                        className={
                          category.active ? "status-active" : "status-inactive"
                        }
                      >
                        {category.active ? "Activa" : "Inactiva"}
                      </em>
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            void renameCategory(category);
                          }}
                        >
                          Renombrar
                        </button>
                        <button
                          className={category.active ? "danger" : ""}
                          type="button"
                          onClick={() => {
                            void toggleCategory(category);
                          }}
                        >
                          {category.active ? "Inactivar" : "Activar"}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}
        {showProductForm && (
          <form className="product-form" onSubmit={saveProduct}>
            <div className="product-form-heading">
              <div>
                <p className="eyebrow">
                  {editingProduct ? "Editar producto" : "Digitación manual"}
                </p>
                <h2>
                  {editingProduct ? editingProduct.name : "Nuevo producto"}
                </h2>
                <p>
                  Define cómo se controla el inventario y cómo se vende el
                  producto.
                </p>
              </div>
              <button
                className="form-close"
                type="button"
                onClick={() => {
                  setShowProductForm(false);
                  setEditingProduct(null);
                  setRecipeItems([]);
                  setModifierGroups([]);
                }}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>
            <div className="product-form-grid">
              <label>
                Código interno
                <input
                  name="internalCode"
                  required
                  defaultValue={editingProduct?.internalCode}
                />
              </label>
              <label>
                Código de barras (opcional)
                <span className="barcode-input-row">
                  <input
                    name="barcode"
                    inputMode="numeric"
                    autoFocus={!editingProduct}
                    value={barcodeValue}
                    onChange={(event) =>
                      setBarcodeValue(event.target.value.replace(/\D/g, ""))
                    }
                    placeholder="Escribe o genera el código"
                  />
                  <button type="button" onClick={generateBarcode}>
                    Generar EAN-13
                  </button>
                </span>
              </label>
              <label className="field-wide">
                Nombre
                <input
                  name="name"
                  required
                  minLength={2}
                  defaultValue={editingProduct?.name}
                />
              </label>
              <label className="field-wide">
                Descripción
                <textarea
                  name="description"
                  rows={2}
                  defaultValue={editingProduct?.description ?? ""}
                />
              </label>
              <label>
                Categoría
                <select
                  name="categoryId"
                  required
                  defaultValue={
                    editingProduct?.category.id ??
                    categories.find((item) => item.active)?.id
                  }
                >
                  {categories
                    .filter(
                      (item) =>
                        item.active || item.id === editingProduct?.category.id,
                    )
                    .map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Presentación
                <input
                  name="presentation"
                  maxLength={80}
                  defaultValue={editingProduct?.presentation ?? ""}
                  placeholder="Ej. Botella 12 oz"
                />
              </label>
              <label>
                Unidad de inventario
                <select
                  name="inventoryUnit"
                  defaultValue={editingProduct?.inventoryUnit ?? "UNIT"}
                >
                  {availableUnitOptions.map((unit) => (
                    <option key={unit.value} value={unit.value}>
                      {unit.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Unidad de venta
                <select
                  name="saleUnit"
                  defaultValue={editingProduct?.saleUnit ?? "UNIT"}
                >
                  {availableUnitOptions.map((unit) => (
                    <option key={unit.value} value={unit.value}>
                      {unit.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Equivalencia en inventario
                <input
                  name="saleUnitFactor"
                  type="number"
                  min="0.000001"
                  step="0.000001"
                  required
                  defaultValue={editingProduct?.saleUnitFactor ?? 1}
                />
                <small>Cantidad base descontada por cada unidad vendida.</small>
              </label>
              <label>
                Precio de compra
                <input
                  name="purchasePrice"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  defaultValue={editingProduct?.purchasePrice ?? 0}
                />
              </label>
              <label>
                Ganancia %
                <input
                  name="profitMargin"
                  type="number"
                  min="0"
                  max="999.99"
                  step="0.01"
                  required
                  defaultValue={editingProduct?.profitMargin ?? 0}
                />
              </label>
              <label>
                Precio de venta
                <input
                  name="salePrice"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={editingProduct?.salePrice ?? 0}
                />
              </label>
              {!editingProduct && (
                <label>
                  Existencia inicial
                  <input
                    name="initialQuantity"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    defaultValue="0"
                  />
                </label>
              )}
              <label>
                Existencia mínima
                <input
                  name="minimumQuantity"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  defaultValue={
                    editingProduct?.inventory[0]?.minimumQuantity ?? 0
                  }
                />
              </label>
              <label>
                Impuesto %
                <input
                  name="taxRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  defaultValue={editingProduct?.taxRate ?? 15}
                />
              </label>
              <label className="field-wide">
                URL de imagen (opcional)
                <input name="imageUrl" type="url" placeholder="https://..." />
              </label>
            </div>
            <section className="recipe-editor">
              <div className="recipe-editor-heading">
                <div>
                  <strong>Receta e ingredientes</strong>
                  <small>Cantidad consumida por cada unidad vendida. Déjala vacía si el producto controla su propio inventario.</small>
                </div>
                <button type="button" className="secondary-action" onClick={() => setRecipeItems((current) => [...current, { ingredientProductId: "", quantity: 1 }])}>+ Ingrediente</button>
              </div>
              {recipeItems.length === 0 ? <p className="recipe-empty">Sin receta: se descontará la existencia del producto.</p> : recipeItems.map((recipe, index) => {
                const ingredient = products.find((product) => product.id === recipe.ingredientProductId);
                return <div className="recipe-row" key={`${recipe.ingredientProductId}-${index}`}>
                  <select value={recipe.ingredientProductId} required onChange={(event) => setRecipeItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ingredientProductId: event.target.value } : item))}>
                    <option value="">Seleccionar insumo...</option>
                    {products.filter((product) => product.id !== editingProduct?.id && product.status === "ACTIVE").map((product) => <option key={product.id} value={product.id}>{product.name} · {product.internalCode}</option>)}
                  </select>
                  <input aria-label="Cantidad del ingrediente" type="number" min="0.01" step="0.01" required value={recipe.quantity} onChange={(event) => setRecipeItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: Number(event.target.value) } : item))} />
                  <span>{ingredient?.inventoryUnit ?? "unidad"}</span>
                  <button type="button" className="danger" onClick={() => setRecipeItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Quitar</button>
                </div>;
              })}
            </section>
            <section className="modifier-editor">
              <div className="recipe-editor-heading">
                <div><strong>Modificadores del menú</strong><small>Términos, acompañamientos, tamaños o extras con recargo.</small></div>
                <button type="button" className="secondary-action" onClick={() => setModifierGroups((current) => [...current, { name: "", required: true, minSelections: 1, maxSelections: 1, options: [{ name: "", priceDelta: 0 }] }])}>+ Grupo</button>
              </div>
              {modifierGroups.length === 0 ? <p className="recipe-empty">Este producto no solicita opciones adicionales.</p> : modifierGroups.map((group, groupIndex) => <article className="modifier-group" key={groupIndex}>
                <div className="modifier-group-fields">
                  <input aria-label="Nombre del grupo" placeholder="Ej. Término de cocción" required value={group.name} onChange={(event) => setModifierGroups((current) => current.map((item, index) => index === groupIndex ? { ...item, name: event.target.value } : item))} />
                  <label><input type="checkbox" checked={group.required} onChange={(event) => setModifierGroups((current) => current.map((item, index) => index === groupIndex ? { ...item, required: event.target.checked, minSelections: event.target.checked ? Math.max(1, item.minSelections) : item.minSelections } : item))} /> Obligatorio</label>
                  <label>Mín. <input type="number" min="0" max="20" value={group.minSelections} onChange={(event) => setModifierGroups((current) => current.map((item, index) => index === groupIndex ? { ...item, minSelections: Number(event.target.value) } : item))} /></label>
                  <label>Máx. <input type="number" min="1" max="20" value={group.maxSelections} onChange={(event) => setModifierGroups((current) => current.map((item, index) => index === groupIndex ? { ...item, maxSelections: Number(event.target.value) } : item))} /></label>
                  <button type="button" className="danger" onClick={() => setModifierGroups((current) => current.filter((_, index) => index !== groupIndex))}>Eliminar grupo</button>
                </div>
                {group.options.map((option, optionIndex) => <div className="modifier-option" key={optionIndex}>
                  <input placeholder="Nombre de la opción" required value={option.name} onChange={(event) => setModifierGroups((current) => current.map((item, index) => index === groupIndex ? { ...item, options: item.options.map((entry, entryIndex) => entryIndex === optionIndex ? { ...entry, name: event.target.value } : entry) } : item))} />
                  <label>Recargo <input type="number" min="0" step="0.01" value={option.priceDelta} onChange={(event) => setModifierGroups((current) => current.map((item, index) => index === groupIndex ? { ...item, options: item.options.map((entry, entryIndex) => entryIndex === optionIndex ? { ...entry, priceDelta: Number(event.target.value) } : entry) } : item))} /></label>
                  <button type="button" disabled={group.options.length === 1} onClick={() => setModifierGroups((current) => current.map((item, index) => index === groupIndex ? { ...item, options: item.options.filter((_, entryIndex) => entryIndex !== optionIndex) } : item))}>Quitar</button>
                </div>)}
                <button type="button" className="modifier-add-option" onClick={() => setModifierGroups((current) => current.map((item, index) => index === groupIndex ? { ...item, options: [...item.options, { name: "", priceDelta: 0 }] } : item))}>+ Agregar opción</button>
              </article>)}
            </section>
            <div className="product-checks">
              <label>
                <input name="manualSalePrice" type="checkbox" /> Editar precio
                de venta manualmente
              </label>
              <label>
                <input
                  name="allowFractionalSale"
                  type="checkbox"
                  defaultChecked={editingProduct?.allowFractionalSale ?? false}
                />{" "}
                Permitir venta fraccionada
              </label>
              <label>
                <input
                  name="availableForSale"
                  type="checkbox"
                  defaultChecked={editingProduct?.availableForSale ?? true}
                />{" "}
                Disponible para venta
              </label>
              <label>
                <input
                  name="requiresPreparation"
                  type="checkbox"
                  defaultChecked={editingProduct?.requiresPreparation ?? true}
                />{" "}
                Enviar a cocina para preparaciÃ³n
              </label>
              <label>
                Estación de preparación
                <select name="preparationStation" defaultValue={editingProduct?.preparationStation ?? "KITCHEN"}>
                  <option value="KITCHEN">Cocina</option>
                  <option value="BAR">Barra</option>
                  <option value="GRILL">Parrilla</option>
                  <option value="DESSERT">Postres</option>
                </select>
              </label>
              <label>
                <input
                  name="taxExempt"
                  type="checkbox"
                  defaultChecked={editingProduct?.taxExempt ?? false}
                />{" "}
                Exento de impuesto
              </label>
            </div>
            <div className="product-form-actions">
              <button
                className="secondary-action"
                type="button"
                onClick={() => setShowProductForm(false)}
              >
                Cancelar
              </button>
              <button
                className="primary-action"
                type="submit"
                disabled={savingProduct}
              >
                {savingProduct ? "Guardando..." : "Guardar producto"}
              </button>
            </div>
          </form>
        )}
        <section className="catalog-stats">
          <div>
            <span className="stat-dot teal-dot" />
            Productos activos
            <strong>
              {products.filter((product) => product.status === "ACTIVE").length}
            </strong>
          </div>
          <div>
            <span className="stat-dot coral-dot" />
            Alertas de stock<strong>{lowStock}</strong>
          </div>
          <div>
            <span className="stat-dot gold-dot" />
            Disponibles para venta
            <strong>
              {products.filter((product) => product.availableForSale).length}
            </strong>
          </div>
        </section>
        <section className="catalog-panel">
          <div className="catalog-search">
            <span aria-hidden="true">⌕</span>
            <input
              aria-label="Buscar productos"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Escanea o busca por nombre, código interno o código de barras"
            />
          </div>
          {loading ? (
            <div className="catalog-empty">
              <span className="loading-spinner dark-spinner" />
              <p>Cargando catálogo...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="catalog-empty">
              <span className="empty-icon">▦</span>
              <h2>Tu catálogo está listo</h2>
              <p>Aún no hay productos registrados en esta sucursal.</p>
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="catalog-empty">
              <h2>Sin coincidencias</h2>
              <p>No encontramos productos para “{search}”.</p>
            </div>
          ) : (
            <div className="product-table">
              <div className="product-row product-heading">
                <span>Producto / código</span>
                <span>Categoría</span>
                <span>Precio</span>
                <span>Existencia</span>
                <span>Estado</span>
                <span>Acciones</span>
              </div>
              {paginatedProducts.map((product) => {
                const quantity = Number(product.inventory[0]?.quantity ?? 0);
                const minimum = Number(
                  product.inventory[0]?.minimumQuantity ?? 0,
                );
                return (
                  <div className="product-row" key={product.id}>
                    <span>
                      <strong>{product.name}</strong>
                      <small>
                        {product.internalCode}
                        {product.barcode
                          ? ` · ${product.barcode}`
                          : " · Sin código de barras"}
                      </small>
                    </span>
                    <span>{product.category.name}</span>
                    <span>C$ {Number(product.salePrice).toFixed(2)}</span>
                    <span
                      className={
                        getStockAlert(quantity, minimum).level === "HEALTHY"
                          ? "stock-ok"
                          : getStockAlert(quantity, minimum).className
                      }
                    >
                      {quantity.toFixed(2)} uds.
                    </span>
                    <span>
                      <em
                        className={
                          product.status === "ACTIVE"
                            ? "status-active"
                            : "status-inactive"
                        }
                      >
                        {product.status === "ACTIVE" ? "Activo" : "Inactivo"}
                      </em>
                    </span>
                    <span className="product-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(product);
                          setBarcodeValue(product.barcode ?? "");
                          setRecipeItems((product.recipeItems ?? []).map((item) => ({ ingredientProductId: item.ingredientProductId, quantity: Number(item.quantity) })));
                          setModifierGroups((product.modifierGroups ?? []).map((group) => ({ name: group.name, required: group.required, minSelections: group.minSelections, maxSelections: group.maxSelections, options: group.options.map((option) => ({ name: option.name, priceDelta: Number(option.priceDelta) })) })));
                          setShowProductForm(true);
                        }}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void adjustProduct(product);
                        }}
                      >
                        Ajustar
                      </button>
                      <button
                        type="button"
                        className={product.status === "ACTIVE" ? "danger" : ""}
                        onClick={() => {
                          void toggleProduct(product);
                        }}
                      >
                        {product.status === "ACTIVE" ? "Inactivar" : "Activar"}
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {visibleProducts.length > 0 && (
            <div className="catalog-pagination">
              <div className="pagination-summary">
                <span>
                  Mostrando {(productPage - 1) * productsPerPage + 1}–
                  {Math.min(
                    productPage * productsPerPage,
                    visibleProducts.length,
                  )}{" "}
                  de {visibleProducts.length}
                </span>
                <label>
                  Mostrar{" "}
                  <select
                    value={productsPerPage}
                    onChange={(event) =>
                      setProductsPerPage(Number(event.target.value))
                    }
                  >
                    <option value={5}>5</option>
                    <option value={8}>8</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>{" "}
                  registros
                </label>
              </div>
              <nav aria-label="Paginación de productos">
                <button
                  type="button"
                  disabled={productPage === 1}
                  onClick={() => setProductPage((page) => page - 1)}
                >
                  ← Anterior
                </button>
                {Array.from(
                  { length: productPageCount },
                  (_, index) => index + 1,
                ).map((page) => (
                  <button
                    type="button"
                    className={page === productPage ? "page-active" : ""}
                    aria-current={page === productPage ? "page" : undefined}
                    key={page}
                    onClick={() => setProductPage(page)}
                  >
                    {page}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={productPage === productPageCount}
                  onClick={() => setProductPage((page) => page + 1)}
                >
                  Siguiente →
                </button>
              </nav>
            </div>
          )}
        </section>
        {inventoryTab === "entries" && (
          <section className="inventory-section">
            <div className="inventory-section-heading">
              <div>
                <p className="eyebrow">Recepción</p>
                <h2>Entradas de inventario</h2>
              </div>
              <button
                className="primary-action"
                type="button"
                onClick={() => setShowEntryForm(true)}
              >
                ＋ Nueva entrada
              </button>
            </div>
            {entries.length === 0 ? (
              <div className="catalog-empty">
                <h2>Sin entradas registradas</h2>
                <p>Crea un documento para recibir varios productos.</p>
              </div>
            ) : (
              <div className="entry-list">
                {entries.map((entry) => (
                  <article className="entry-row" key={entry.id}>
                    <span>
                      <strong>{entry.number}</strong>
                      <small>
                        {new Date(entry.createdAt).toLocaleString("es-NI")} ·{" "}
                        {entry.responsibleName}
                      </small>
                    </span>
                    <span>
                      <strong>{entry.source || "Origen no indicado"}</strong>
                      <small>{entry.reference || "Sin referencia"}</small>
                    </span>
                    <span>
                      <strong>{entry.items.length}</strong>
                      <small>productos</small>
                    </span>
                    <span>
                      <strong>
                        {entry.items
                          .reduce((sum, item) => sum + Number(item.quantity), 0)
                          .toFixed(2)}
                      </strong>
                      <small>unidades</small>
                    </span>
                    <em className="status-active">Confirmada</em>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {showEntryForm && (
          <div
            className="modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowEntryForm(false);
            }}
          >
            <form className="entry-modal" onSubmit={saveInventoryEntry}>
              <div className="modal-heading">
                <div>
                  <p className="eyebrow">Inventario</p>
                  <h2>Nueva entrada</h2>
                  <p>
                    Recibe varios productos en un único documento confirmado.
                  </p>
                </div>
                <button
                  className="form-close"
                  type="button"
                  onClick={() => setShowEntryForm(false)}
                >
                  ×
                </button>
              </div>
              <div className="entry-meta">
                <label>
                  Origen o proveedor
                  <input
                    name="source"
                    placeholder="Ej. Distribuidora Central"
                  />
                </label>
                <label>
                  Referencia
                  <input
                    name="reference"
                    placeholder="Factura, orden o remisión"
                  />
                </label>
                <label className="entry-wide">
                  Motivo
                  <input
                    name="reason"
                    required
                    minLength={3}
                    placeholder="Ej. Compra semanal"
                  />
                </label>
                <label className="entry-wide">
                  Observaciones
                  <textarea name="notes" rows={2} />
                </label>
              </div>
              <div className="entry-items-heading">
                <h3>Productos recibidos</h3>
                <button
                  className="secondary-action"
                  type="button"
                  onClick={() =>
                    setEntryItems((items) => [
                      ...items,
                      { productId: "", quantity: 1, unitCost: 0 },
                    ])
                  }
                >
                  ＋ Agregar producto
                </button>
              </div>
              <div className="entry-items">
                {entryItems.map((item, index) => (
                  <div className="entry-item" key={index}>
                    <label>
                      Producto
                      <select
                        value={item.productId}
                        required
                        onChange={(event) =>
                          setEntryItems((items) =>
                            items.map((current, itemIndex) =>
                              itemIndex === index
                                ? { ...current, productId: event.target.value }
                                : current,
                            ),
                          )
                        }
                      >
                        <option value="">Seleccionar producto</option>
                        {products
                          .filter((product) => product.status === "ACTIVE")
                          .map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.internalCode} · {product.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Cantidad
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        value={item.quantity}
                        onChange={(event) =>
                          setEntryItems((items) =>
                            items.map((current, itemIndex) =>
                              itemIndex === index
                                ? {
                                    ...current,
                                    quantity: Number(event.target.value),
                                  }
                                : current,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Costo unitario
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unitCost}
                        onChange={(event) =>
                          setEntryItems((items) =>
                            items.map((current, itemIndex) =>
                              itemIndex === index
                                ? {
                                    ...current,
                                    unitCost: Number(event.target.value),
                                  }
                                : current,
                            ),
                          )
                        }
                      />
                    </label>
                    <button
                      className="entry-remove"
                      type="button"
                      disabled={entryItems.length === 1}
                      onClick={() =>
                        setEntryItems((items) =>
                          items.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    >
                      Quitar
                    </button>
                  </div>
                ))}
              </div>
              <div className="entry-total">
                <span>Total estimado</span>
                <strong>
                  C${" "}
                  {entryItems
                    .reduce(
                      (sum, item) => sum + item.quantity * item.unitCost,
                      0,
                    )
                    .toFixed(2)}
                </strong>
              </div>
              <div className="product-form-actions">
                <button
                  className="secondary-action"
                  type="button"
                  onClick={() => setShowEntryForm(false)}
                >
                  Cancelar
                </button>
                <button
                  className="primary-action"
                  type="submit"
                  disabled={savingEntry}
                >
                  {savingEntry ? "Confirmando..." : "Confirmar entrada"}
                </button>
              </div>
            </form>
          </div>
        )}
        {inventoryTab === "counts" && (
          <section className="inventory-section">
            <div className="inventory-section-heading">
              <div>
                <p className="eyebrow">Control físico</p>
                <h2>Conteos de inventario</h2>
              </div>
              <button
                className="primary-action"
                type="button"
                onClick={openCountForm}
              >
                ＋ Nuevo conteo
              </button>
            </div>
            {counts.length === 0 ? (
              <div className="catalog-empty">
                <h2>Sin conteos realizados</h2>
                <p>
                  Registra las cantidades físicas para detectar diferencias.
                </p>
              </div>
            ) : (
              <div className="entry-list">
                {counts.map((count) => (
                  <article className="entry-row" key={count.id}>
                    <span>
                      <strong>{count.number}</strong>
                      <small>
                        {new Date(count.createdAt).toLocaleString("es-NI")}
                      </small>
                    </span>
                    <span>
                      <strong>{count.items.length}</strong>
                      <small>productos contados</small>
                    </span>
                    <span>
                      <strong>
                        {
                          count.items.filter(
                            (item) => Number(item.difference) !== 0,
                          ).length
                        }
                      </strong>
                      <small>diferencias</small>
                    </span>
                    <span>
                      <strong>
                        {count.items
                          .reduce(
                            (sum, item) =>
                              sum + Math.abs(Number(item.difference)),
                            0,
                          )
                          .toFixed(2)}
                      </strong>
                      <small>ajuste total</small>
                    </span>
                    <em className="status-active">Aprobado</em>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {showCountForm && (
          <div
            className="modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowCountForm(false);
            }}
          >
            <form className="entry-modal" onSubmit={saveInventoryCount}>
              <div className="modal-heading">
                <div>
                  <p className="eyebrow">Inventario</p>
                  <h2>Conteo físico</h2>
                  <p>
                    Compara la existencia del sistema con la cantidad
                    encontrada.
                  </p>
                </div>
                <button
                  className="form-close"
                  type="button"
                  onClick={() => setShowCountForm(false)}
                >
                  ×
                </button>
              </div>
              <div className="entry-meta">
                <label className="entry-wide">
                  Motivo
                  <input
                    name="reason"
                    required
                    minLength={3}
                    placeholder="Ej. Conteo mensual"
                  />
                </label>
                <label className="entry-wide">
                  Observaciones
                  <textarea name="notes" rows={2} />
                </label>
              </div>
              <div className="count-table">
                <div className="count-row count-heading">
                  <span>Producto</span>
                  <span>Sistema</span>
                  <span>Conteo físico</span>
                  <span>Diferencia</span>
                </div>
                {products
                  .filter((product) => product.status === "ACTIVE")
                  .map((product) => {
                    const expected = Number(
                      product.inventory[0]?.quantity ?? 0,
                    );
                    const counted = countedQuantities[product.id] ?? expected;
                    return (
                      <div className="count-row" key={product.id}>
                        <span>
                          <strong>{product.name}</strong>
                          <small>{product.internalCode}</small>
                        </span>
                        <span>{expected.toFixed(2)}</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={counted}
                          onChange={(event) =>
                            setCountedQuantities((current) => ({
                              ...current,
                              [product.id]: Number(event.target.value),
                            }))
                          }
                        />
                        <span
                          className={
                            counted - expected === 0 ? "stock-ok" : "stock-low"
                          }
                        >
                          {(counted - expected).toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
              </div>
              <div className="product-form-actions">
                <button
                  className="secondary-action"
                  type="button"
                  onClick={() => setShowCountForm(false)}
                >
                  Cancelar
                </button>
                <button
                  className="primary-action"
                  type="submit"
                  disabled={savingCount}
                >
                  {savingCount ? "Aprobando..." : "Aprobar y ajustar"}
                </button>
              </div>
            </form>
          </div>
        )}
        {inventoryTab === "movements" && (
          <section className="inventory-section">
            <div className="inventory-section-heading">
              <div>
                <p className="eyebrow">Trazabilidad</p>
                <h2>Movimientos de inventario</h2>
              </div>
              <span>{visibleMovements.length} registros</span>
            </div>
            <div className="catalog-search">
              <span aria-hidden="true">⌕</span>
              <input
                value={movementSearch}
                onChange={(event) => setMovementSearch(event.target.value)}
                placeholder="Buscar por producto, código, tipo, motivo o responsable"
              />
            </div>
            {visibleMovements.length === 0 ? (
              <div className="catalog-empty">
                <h2>Sin movimientos</h2>
                <p>Los ajustes y existencias iniciales aparecerán aquí.</p>
              </div>
            ) : (
              <div className="movement-table">
                <div className="movement-row movement-heading">
                  <span>Fecha</span>
                  <span>Producto</span>
                  <span>Tipo</span>
                  <span>Cantidad</span>
                  <span>Anterior → Resultado</span>
                  <span>Responsable / motivo</span>
                </div>
                {visibleMovements.map((movement) => (
                  <div className="movement-row" key={movement.id}>
                    <span>
                      {new Date(movement.createdAt).toLocaleString("es-NI")}
                    </span>
                    <span>
                      <strong>{movement.product.name}</strong>
                      <small>{movement.product.internalCode}</small>
                    </span>
                    <span>
                      <em>{movement.type.replaceAll("_", " ")}</em>
                    </span>
                    <span>{Number(movement.quantity).toFixed(2)}</span>
                    <span>
                      {Number(movement.previousQuantity).toFixed(2)} →{" "}
                      <strong>
                        {Number(movement.resultingQuantity).toFixed(2)}
                      </strong>
                    </span>
                    <span>
                      <strong>{movement.responsibleName}</strong>
                      <small>{movement.reason ?? "Sin observación"}</small>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
        {inventoryTab === "alerts" && (
          <section className="inventory-section">
            <div className="inventory-section-heading">
              <div>
                <p className="eyebrow">Reposición</p>
                <h2>Productos por revisar</h2>
              </div>
              <span>{alertProducts.length} alertas</span>
            </div>
            {alertProducts.length === 0 ? (
              <div className="catalog-empty">
                <h2>Inventario saludable</h2>
                <p>No hay productos agotados, cerca o debajo del mínimo.</p>
              </div>
            ) : (
              <div className="alert-grid">
                {alertProducts.map(({ product, alert }) => {
                  const quantity = Number(product.inventory[0]?.quantity ?? 0);
                  const minimum = Number(
                    product.inventory[0]?.minimumQuantity ?? 0,
                  );
                  return (
                    <article className="inventory-alert" key={product.id}>
                      <span className={alert.className}>{alert.label}</span>
                      <h3>{product.name}</h3>
                      <p>
                        {product.internalCode} · {product.category.name}
                      </p>
                      <div>
                        <span>
                          Existencia <strong>{quantity.toFixed(2)}</strong>
                        </span>
                        <span>
                          Mínimo <strong>{minimum.toFixed(2)}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void adjustProduct(product);
                        }}
                      >
                        Registrar entrada
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </section>
    </main>
  );
}

function AdminStatusView({
  loading,
  error,
  onRetry,
  onBack,
}: {
  loading: boolean;
  error: string;
  onRetry: () => Promise<void>;
  onBack: () => void;
}) {
  return (
    <main className="admin-status-page">
      <section className="admin-status-card">
        {loading ? (
          <>
            <span className="loading-spinner dark-spinner" />
            <h1>Cargando Administración</h1>
            <p>Consultando usuarios, roles y configuración.</p>
          </>
        ) : (
          <>
            <span className="admin-status-icon">!</span>
            <h1>No se pudo abrir Administración</h1>
            <p>{error || "La API no devolvió la información requerida."}</p>
            <div>
              <button
                className="secondary-action"
                type="button"
                onClick={onBack}
              >
                Volver al resumen
              </button>
              <button
                className="primary-action"
                type="button"
                onClick={() => {
                  void onRetry();
                }}
              >
                Reintentar
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

function AdminView({
  user,
  data,
  loading,
  onBack,
  onSales,
  onInventory,
  onCash,
  onReports,
  onCustomers,
  onRefresh,
  onLogout,
}: {
  user: AuthUser;
  data: AdminData;
  loading: boolean;
  onBack: () => void;
  onSales: () => Promise<void>;
  onInventory: () => Promise<void>;
  onCash: () => Promise<void>;
  onReports: () => void;
  onCustomers: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
}) {
  data = {
    ...data,
    banks: data.banks ?? [],
    branches: data.branches ?? [],
    customers: data.customers ?? [],
  };
  const [tab, setTabState] = useState<
    AdminSection | (string & { readonly __adminSection: unique symbol })
  >(
    user.permissions?.includes("settings.manage")
      ? "units"
      : user.permissions?.includes("users.manage")
        ? "users"
        : user.permissions?.includes("roles.manage")
          ? "roles"
          : "audit",
  );
  const setTab = (section: AdminSection) => setTabState(section);
  const [roleId, setRoleId] = useState(data.roles[0]?.id ?? "");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(
    data.roles[0]?.permissions.map(({ permission }) => permission.id) ?? [],
  );
  const [message, setMessage] = useState("");
  const [creatingUser, setCreatingUser] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const operationalRoleCodes = new Set(["WAITER", "KITCHEN", "CASHIER", "DRIVER"]);
  const operationalRoleIds = new Set(
    data.roles
      .filter((role) => operationalRoleCodes.has(role.code.toUpperCase()))
      .map((role) => role.id),
  );
  const staffUsers = data.users.filter((item) =>
    item.roles.some(({ role }) => operationalRoleIds.has(role.id)),
  );
  useEffect(() => {
    if (tab !== "users") return;
    const branchSelect = document.querySelector<HTMLSelectElement>(
      '.admin-layout .admin-form [name="branchId"]',
    );
    if (!branchSelect) return;
    branchSelect.name = "branchIds";
    branchSelect.multiple = true;
    branchSelect.setAttribute("aria-label", "Sucursales autorizadas");
    if (branchSelect.options[0]?.value === "") {
      branchSelect.options[0].text = "Seleccione una o varias sucursales";
      branchSelect.options[0].disabled = true;
    }
    branchSelect.classList.add("branch-multiselect-native");

    const wrapper = document.createElement("div");
    wrapper.className = "branch-multiselect";
    const caption = document.createElement("span");
    caption.className = "branch-multiselect-caption";
    caption.textContent = "Sucursales autorizadas";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "branch-multiselect-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    const selections = document.createElement("span");
    selections.className = "branch-multiselect-values";
    const chevron = document.createElement("span");
    chevron.className = "branch-multiselect-chevron";
    chevron.textContent = "⌄";
    trigger.append(selections, chevron);
    const panel = document.createElement("div");
    panel.className = "branch-multiselect-panel";
    panel.setAttribute("role", "listbox");
    panel.setAttribute("aria-multiselectable", "true");

    const selectableOptions = Array.from(branchSelect.options).filter(
      (option) => option.value && !option.disabled,
    );
    const render = () => {
      selections.replaceChildren();
      const selected = selectableOptions.filter((option) => option.selected);
      if (!selected.length) {
        const placeholder = document.createElement("span");
        placeholder.className = "branch-multiselect-placeholder";
        placeholder.textContent = "Seleccionar sucursales";
        selections.append(placeholder);
      } else {
        selected.forEach((option) => {
          const chip = document.createElement("span");
          chip.className = "branch-multiselect-chip";
          chip.textContent = option.text;
          const remove = document.createElement("button");
          remove.type = "button";
          remove.setAttribute("aria-label", `Quitar ${option.text}`);
          remove.textContent = "×";
          remove.addEventListener("click", (event) => {
            event.stopPropagation();
            option.selected = false;
            branchSelect.dispatchEvent(new Event("change"));
          });
          chip.append(remove);
          selections.append(chip);
        });
      }
      panel
        .querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
        .forEach((checkbox) => {
          checkbox.checked =
            branchSelect.options[Number(checkbox.dataset.optionIndex)].selected;
        });
    };

    selectableOptions.forEach((option) => {
      const label = document.createElement("label");
      label.className = "branch-multiselect-option";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.dataset.optionIndex = String(option.index);
      checkbox.checked = option.selected;
      checkbox.addEventListener("change", () => {
        option.selected = checkbox.checked;
        branchSelect.dispatchEvent(new Event("change"));
      });
      const text = document.createElement("span");
      text.textContent = option.text;
      label.append(checkbox, text);
      panel.append(label);
    });
    wrapper.append(caption, trigger, panel);
    branchSelect.before(wrapper);
    const toggle = () => {
      const open = wrapper.classList.toggle("open");
      trigger.setAttribute("aria-expanded", String(open));
    };
    const closeOutside = (event: MouseEvent) => {
      if (!wrapper.contains(event.target as Node)) {
        wrapper.classList.remove("open");
        trigger.setAttribute("aria-expanded", "false");
      }
    };
    trigger.addEventListener("click", toggle);
    branchSelect.addEventListener("change", render);
    document.addEventListener("click", closeOutside);
    render();
    return () => {
      document.removeEventListener("click", closeOutside);
      branchSelect.removeEventListener("change", render);
      wrapper.remove();
      branchSelect.classList.remove("branch-multiselect-native");
      branchSelect.name = "branchId";
      branchSelect.multiple = false;
    };
  }, [tab, data.branches]);
  function editUser(item: AdminData["users"][number]) {
    const form = document.querySelector<HTMLFormElement>(
      ".admin-layout .admin-form",
    );
    if (!form) return;
    setEditingUserId(item.id);
    form.querySelector<HTMLInputElement>('[name="firstName"]')!.value =
      item.firstName;
    form.querySelector<HTMLInputElement>('[name="lastName"]')!.value =
      item.lastName;
    form.querySelector<HTMLInputElement>('[name="email"]')!.value = item.email;
    form.querySelector<HTMLInputElement>('[name="password"]')!.value = "";
    form.querySelector<HTMLSelectElement>('[name="roleId"]')!.value =
      item.roles[0]?.role.id ?? "";
    const branchSelect =
      form.querySelector<HTMLSelectElement>('[name="branchIds"]')!;
    const assignedBranches = new Set(
      item.branches.map(({ branch }) => branch.id),
    );
    Array.from(branchSelect.options).forEach((option) => {
      option.selected = assignedBranches.has(option.value);
    });
    branchSelect.dispatchEvent(new Event("change"));
    form.querySelector("h2")!.textContent = "Editar usuario";
    form.querySelector('button[type="submit"]')!.textContent =
      "Guardar cambios";
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function editStaff(item: AdminData["users"][number]) {
    const form = document.querySelector<HTMLFormElement>("#staff-form");
    if (!form) return;
    setEditingUserId(item.id);
    form.querySelector<HTMLInputElement>('[name="firstName"]')!.value = item.firstName;
    form.querySelector<HTMLInputElement>('[name="lastName"]')!.value = item.lastName;
    form.querySelector<HTMLInputElement>('[name="email"]')!.value = item.email;
    form.querySelector<HTMLInputElement>('[name="password"]')!.value = "";
    form.querySelector<HTMLSelectElement>('[name="roleId"]')!.value =
      item.roles.find(({ role }) => operationalRoleIds.has(role.id))?.role.id ?? "";
    const assignedBranches = new Set(item.branches.map(({ branch }) => branch.id));
    Array.from(form.querySelector<HTMLSelectElement>('[name="branchIds"]')!.options).forEach(
      (option) => { option.selected = assignedBranches.has(option.value); },
    );
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function resetStaffForm() {
    setEditingUserId(null);
    const form = document.querySelector<HTMLFormElement>("#staff-form");
    form?.reset();
    form?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function changeUserStatus(
    userId: string,
    status: "ACTIVE" | "INACTIVE",
  ) {
    const confirmation = await Swal.fire({
      toast: true,
      position: "top-end",
      icon: "warning",
      title:
        status === "ACTIVE" ? "¿Reactivar usuario?" : "¿Inactivar usuario?",
      showCancelButton: true,
      confirmButtonText: status === "ACTIVE" ? "Reactivar" : "Inactivar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: status === "ACTIVE" ? "#167d86" : "#f06c4e",
    });
    if (!confirmation.isConfirmed) return;
    const response = await authenticatedFetch(
      `${apiUrl}/admin/users/${userId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      },
    );
    if (response.ok) {
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title:
          status === "ACTIVE" ? "Usuario reactivado" : "Usuario inactivado",
        showConfirmButton: false,
        timer: 2200,
      });
      await onRefresh();
    }
  }

  function selectRole(id: string) {
    setRoleId(id);
    setSelectedPermissions(
      data.roles
        .find((role) => role.id === id)
        ?.permissions.map(({ permission }) => permission.id) ?? [],
    );
  }

  async function savePermissions() {
    try {
      const response = await authenticatedFetch(
        `${apiUrl}/admin/roles/${roleId}/permissions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ permissionIds: selectedPermissions }),
        },
      );
      if (!response.ok) throw new Error("No se pudieron guardar los permisos.");
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Permisos guardados",
        showConfirmButton: false,
        timer: 2200,
      });
      await onRefresh();
    } catch (requestError) {
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: "Error al guardar permisos",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Ocurrió un error inesperado.",
        showConfirmButton: false,
        timer: 4000,
      });
    }
  }

  async function createRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const response = await authenticatedFetch(`${apiUrl}/admin/roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: form.get("code"),
          name: form.get("name"),
          description: form.get("description"),
        }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        message?: string | string[];
      };
      if (!response.ok)
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(", ")
            : (result.message ?? "No se pudo crear el rol."),
        );
      formElement.reset();
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Rol creado satisfactoriamente",
        showConfirmButton: false,
        timer: 2200,
      });
      await onRefresh();
    } catch (requestError) {
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: "No se pudo crear el rol",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Ocurrió un error inesperado.",
        showConfirmButton: false,
        timer: 4000,
      });
    }
  }

  async function createBank(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const response = await authenticatedFetch(`${apiUrl}/admin/banks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.get("name") }),
    });
    const result = (await response.json().catch(() => ({}))) as {
      message?: string | string[];
    };
    if (!response.ok) {
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: "No se pudo crear el banco",
        text: Array.isArray(result.message)
          ? result.message.join(", ")
          : result.message,
        showConfirmButton: false,
        timer: 3500,
      });
      return;
    }
    formElement.reset();
    await Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Banco agregado",
      showConfirmButton: false,
      timer: 2000,
    });
    await onRefresh();
  }

  async function toggleBank(bank: AdminData["banks"][number]) {
    const response = await authenticatedFetch(
      `${apiUrl}/admin/banks/${bank.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !bank.active }),
      },
    );
    if (!response.ok) {
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: "No se pudo actualizar el banco",
        showConfirmButton: false,
        timer: 3010,
      });
      return;
    }
    await onRefresh();
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creatingUser) return;
    setCreatingUser(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const editingSelf = editingUserId === user.id;
    try {
      const branchIds = form.getAll("branchIds").map(String).filter(Boolean);
      if (!branchIds.length)
        throw new Error("Selecciona al menos una sucursal.");
      const body = {
        email: form.get("email"),
        firstName: form.get("firstName"),
        lastName: form.get("lastName"),
        ...(form.get("password") ? { password: form.get("password") } : {}),
        branchIds,
        ...(editingUserId
          ? { roleId: form.get("roleId") }
          : { password: form.get("password"), roleIds: [form.get("roleId")] }),
      };
      const response = await authenticatedFetch(
        editingUserId
          ? `${apiUrl}/admin/users/${editingUserId}`
          : `${apiUrl}/admin/users`,
        {
          method: editingUserId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = (await response.json().catch(() => ({}))) as {
        message?: string | string[];
      };
      if (!response.ok) {
        const detail = Array.isArray(result.message)
          ? result.message.join(", ")
          : (result.message ?? "No se pudo crear el usuario.");
        throw new Error(detail);
      }
      formElement.reset();
      setEditingUserId(null);
      formElement.querySelector("h2")!.textContent = "Crear usuario";
      formElement.querySelector('button[type="submit"]')!.textContent =
        "＋ Crear usuario";
      setMessage("Usuario creado correctamente.");
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Usuario guardado",
        text: "Ya aparece en la tabla.",
        showConfirmButton: false,
        timer: 2800,
        timerProgressBar: true,
      });
      if (editingSelf) {
        window.location.reload();
        return;
      }
      await onRefresh();
    } catch (requestError) {
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: "No se pudo guardar",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Ocurrió un error inesperado.",
        showConfirmButton: false,
        timer: 4500,
        timerProgressBar: true,
      });
    } finally {
      setCreatingUser(false);
    }
  }

  async function saveTaxSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const businessResponse = await authenticatedFetch(
        `${apiUrl}/admin/settings/business`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            legalName: form.get("legalName"),
            commercialName: form.get("commercialName") || undefined,
            taxId: form.get("taxId") || undefined,
            address: form.get("address") || undefined,
            phone: form.get("phone") || undefined,
            email: form.get("email") || undefined,
            logoUrl: form.get("logoUrl") || undefined,
            defaultCurrency: form.get("defaultCurrency"),
            exchangeRate: Number(form.get("exchangeRate")),
            timezone: form.get("timezone"),
            receiptPaperWidth: Number(form.get("receiptPaperWidth")),
            receiptMessage: form.get("receiptMessage") || undefined,
          }),
        },
      );
      if (!businessResponse.ok) {
        const detail = (await businessResponse.json().catch(() => ({}))) as {
          message?: string | string[];
        };
        throw new Error(
          Array.isArray(detail.message)
            ? detail.message.join(", ")
            : (detail.message ?? "No se pudo guardar el negocio."),
        );
      }
      const response = await authenticatedFetch(
        `${apiUrl}/admin/settings/taxes`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            taxesEnabled: form.get("taxesEnabled") === "on",
            ivaRate: Number(form.get("ivaRate")),
          }),
        },
      );
      const result = (await response.json().catch(() => ({}))) as {
        message?: string | string[];
      };
      if (!response.ok)
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(", ")
            : (result.message ?? "No se pudo guardar la configuración."),
        );
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Configuración del negocio guardada",
        showConfirmButton: false,
        timer: 2400,
      });
      await onRefresh();
    } catch (requestError) {
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: "No se pudo guardar",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Ocurrió un error inesperado.",
        showConfirmButton: false,
        timer: 4000,
      });
    }
  }

  if (tab === "branches") {
    return (
      <BranchesView
        user={user}
        branches={data.branches}
        cashRegisters={data.cashRegisters}
        invoiceSequences={data.invoiceSequences}
        counts={{
          users: data.users.length,
          roles: data.roles.length,
          permissions: data.permissions.length,
          banks: data.banks.length,
        }}
        apiUrl={apiUrl}
        request={authenticatedFetch}
        onSection={setTab}
        onBack={onBack}
        onSales={onSales}
        onInventory={onInventory}
        onCash={onCash}
        onReports={onReports}
        onCustomers={onCustomers}
        onRefresh={onRefresh}
        onLogout={onLogout}
      />
    );
  }

  if (tab === "floor-plans") {
    return (
      <FloorPlansView
        user={user}
        counts={{
          users: data.users.length,
          roles: data.roles.length,
          permissions: data.permissions.length,
          branches: data.branches.length,
          banks: data.banks.length,
          units: data.measurementUnits.length,
        }}
        apiUrl={apiUrl}
        request={authenticatedFetch}
        onSection={setTab}
        onBack={onBack}
        onSales={onSales}
        onInventory={onInventory}
        onCash={onCash}
        onReports={onReports}
        onCustomers={onCustomers}
        onAdmin={onRefresh}
        onLogout={onLogout}
      />
    );
  }

  if ((tab as AdminSection) === "banks") {
    return (
      <BanksView
        user={user}
        banks={data.banks}
        branches={data.branches}
        terminals={data.terminals}
        paymentMethods={data.paymentMethods}
        counts={{
          users: data.users.length,
          roles: data.roles.length,
          permissions: data.permissions.length,
        }}
        apiUrl={apiUrl}
        request={authenticatedFetch}
        onSection={setTab}
        onBack={onBack}
        onSales={onSales}
        onInventory={onInventory}
        onCash={onCash}
        onReports={onReports}
        onCustomers={onCustomers}
        onRefresh={onRefresh}
        onLogout={onLogout}
      />
    );
  }

  if (tab === "units") {
    return (
      <MeasurementUnitsView
        user={user}
        units={data.measurementUnits}
        counts={{
          users: data.users.length,
          roles: data.roles.length,
          permissions: data.permissions.length,
          branches: data.branches.length,
          banks: data.banks.length,
        }}
        apiUrl={apiUrl}
        request={authenticatedFetch}
        onSection={setTab}
        onBack={onBack}
        onSales={onSales}
        onInventory={onInventory}
        onCash={onCash}
        onReports={onReports}
        onCustomers={onCustomers}
        onRefresh={onRefresh}
        onLogout={onLogout}
      />
    );
  }

  if (tab === "audit") {
    return (
      <AuditView
        user={user}
        counts={{
          users: data.users.length,
          roles: data.roles.length,
          permissions: data.permissions.length,
          branches: data.branches.length,
          banks: data.banks.length,
        }}
        apiUrl={apiUrl}
        request={authenticatedFetch}
        onSection={setTab}
        onBack={onBack}
        onSales={onSales}
        onInventory={onInventory}
        onCash={onCash}
        onReports={onReports}
        onCustomers={onCustomers}
        onAdmin={onRefresh}
        onLogout={onLogout}
      />
    );
  }

  if (tab === "taxes")
    return (
      <main className="dashboard-shell">
        <MainSidebar
          active="admin"
          userName={`${user.firstName} ${user.lastName}`}
          userRole="Administrador"
          actions={{
            dashboard: onBack,
            sales: () => {
              void onSales();
            },
            inventory: () => {
              void onInventory();
            },
            cash: () => {
              void onCash();
            },
            reports: onReports,
            customers: () => {
              void onCustomers();
            },
            admin: () => {
              void onRefresh();
            },
          }}
          onLogout={onLogout}
        />
        <section className="dashboard-content admin-content">
          <header className="dashboard-header">
            <div>
              <button className="back-action" type="button" onClick={onBack}>
                ← Volver al resumen
              </button>
              <p className="eyebrow">Configuración</p>
              <h1>Administración</h1>
            </div>
            <div className="branch-selector">
              <span className="live-dot" />
              {user.branches[0]?.name ?? "Sin sucursal"}
            </div>
          </header>
          <div className="dashboard-rule" />
          <AdminTabs
            active="taxes"
            counts={{
              users: data.users.length,
              roles: data.roles.length,
              permissions: data.permissions.length,
              branches: data.branches.length,
              banks: data.banks.length,
              units: data.measurementUnits.length,
            }}
            onChange={setTab}
          />
          <section className="tax-settings">
            <div className="tax-settings-intro">
              <p className="eyebrow">Datos del comercio</p>
              <h2>Negocio, factura e impuestos</h2>
              <p>
                Activa los impuestos cuando tu negocio esté listo para
                cobrarlos. Si están desactivados, las ventas no calcularán
                impuesto aunque el producto tenga una tasa asignada.
              </p>
            </div>
            <form
              className="tax-settings-form business-settings-form"
              onSubmit={saveTaxSettings}
            >
              <div className="business-fields">
                <label>
                  Razón social
                  <input
                    name="legalName"
                    required
                    defaultValue={data.business.legalName}
                  />
                </label>
                <label>
                  Nombre comercial
                  <input
                    name="commercialName"
                    defaultValue={data.business.commercialName ?? ``}
                  />
                </label>
                <label>
                  Identificación fiscal
                  <input
                    name="taxId"
                    defaultValue={data.business.taxId ?? ``}
                  />
                </label>
                <label>
                  Teléfono
                  <input
                    name="phone"
                    defaultValue={data.business.phone ?? ``}
                  />
                </label>
                <label className="field-wide">
                  Dirección
                  <input
                    name="address"
                    defaultValue={data.business.address ?? ``}
                  />
                </label>
                <label>
                  Correo
                  <input
                    name="email"
                    type="email"
                    defaultValue={data.business.email ?? ``}
                  />
                </label>
                <label>
                  Moneda
                  <select
                    name="defaultCurrency"
                    required
                    defaultValue={data.business.defaultCurrency}
                  >
                    <option value="NIO">NIO</option>
                    <option value="USD">USD</option>
                  </select>
                </label>
                <label>
                  Tasa NIO por USD
                  <input
                    name="exchangeRate"
                    type="number"
                    min="0.000001"
                    step="0.000001"
                    required
                    defaultValue={Number(data.business.exchangeRate)}
                  />
                </label>
                <label>
                  Zona horaria
                  <input
                    name="timezone"
                    required
                    defaultValue={data.business.timezone}
                  />
                </label>
                <label>
                  Ancho de impresora
                  <select
                    name="receiptPaperWidth"
                    defaultValue={data.business.receiptPaperWidth}
                  >
                    <option value="80">80 mm</option>
                    <option value="58">58 mm</option>
                  </select>
                </label>
                <label className="field-wide">
                  URL del logo
                  <input
                    name="logoUrl"
                    type="url"
                    defaultValue={data.business.logoUrl ?? ``}
                  />
                </label>
                <label className="field-wide">
                  Mensaje final del recibo
                  <textarea
                    name="receiptMessage"
                    rows={2}
                    defaultValue={
                      data.business.receiptMessage ?? `Gracias por su compra`
                    }
                  />
                </label>
              </div>
              <label className="tax-toggle">
                <span>
                  <strong>Cobrar impuestos</strong>
                  <small>Aplicar impuestos en las nuevas ventas.</small>
                </span>
                <input
                  name="taxesEnabled"
                  type="checkbox"
                  defaultChecked={data.business.taxesEnabled}
                />
              </label>
              <label>
                Tasa general (%)
                <input
                  name="ivaRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  defaultValue={Number(data.business.ivaRate)}
                />
              </label>
              <p className="tax-help">
                Esta tasa sirve como valor general. En Inventario puedes marcar
                cada producto como exento o asignarle una tasa específica.
              </p>
              <button className="primary-action" type="submit">
                Guardar configuración
              </button>
            </form>
          </section>
        </section>
      </main>
    );

  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="admin"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onBack,
          sales: () => {
            void onSales();
          },
          inventory: () => {
            void onInventory();
          },
          cash: () => {
            void onCash();
          },
          reports: onReports,
          customers: () => {
            void onCustomers();
          },
          admin: () => {
            void onRefresh();
          },
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content admin-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" type="button" onClick={onBack}>
              ← Volver al resumen
            </button>
            <p className="eyebrow">Control de acceso</p>
            <h1>Administración</h1>
          </div>
          <div className="branch-selector">
            <span className="live-dot" />
            {user.branches[0]?.name ?? "Sin sucursal"}
          </div>
        </header>
        <div className="dashboard-rule" />
        <AdminTabs
          active={tab as AdminSection}
          counts={{
            users: data.users.length,
            staff: staffUsers.length,
            roles: data.roles.length,
            permissions: data.permissions.length,
            branches: data.branches.length,
            banks: data.banks.length,
            units: data.measurementUnits.length,
          }}
          onChange={setTab}
        />
        {message && (
          <p className="admin-message" role="status">
            {message}
          </p>
        )}
        {loading ? (
          <div className="catalog-empty">
            <span className="loading-spinner dark-spinner" />
            <p>Cargando administración...</p>
          </div>
        ) : tab === "banks" ? (
          <section className="admin-layout bank-admin-layout">
            <div className="admin-list">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Medios financieros</p>
                  <h2>Bancos del negocio</h2>
                </div>
              </div>
              {data.banks.length === 0 ? (
                <div className="catalog-empty">
                  <p>No hay bancos registrados.</p>
                </div>
              ) : (
                data.banks.map((bank) => (
                  <div className="admin-user-row bank-row" key={bank.id}>
                    <span className="user-initial">B</span>
                    <span>
                      <strong>{bank.name}</strong>
                      <small>{bank._count.terminals} terminales POS</small>
                    </span>
                    <em
                      className={
                        bank.active ? "status-active" : "status-inactive"
                      }
                    >
                      {bank.active ? "Activo" : "Inactivo"}
                    </em>
                    <button
                      className={
                        bank.active
                          ? "user-action-button danger"
                          : "user-action-button"
                      }
                      type="button"
                      onClick={() => {
                        void toggleBank(bank);
                      }}
                    >
                      {bank.active ? "Inactivar" : "Reactivar"}
                    </button>
                  </div>
                ))
              )}
            </div>
            <form className="admin-form" onSubmit={createBank}>
              <p className="eyebrow">Nuevo banco</p>
              <h2>Agregar banco</h2>
              <input name="name" placeholder="Nombre del banco" required />
              <p className="tax-help">
                Los bancos activos estarán disponibles para transferencias y
                terminales POS.
              </p>
              <button className="primary-action" type="submit">
                ＋ Agregar banco
              </button>
            </form>
          </section>
        ) : tab === "staff" ? (
          <section className="staff-admin">
            <div className="section-heading staff-heading">
              <div>
                <p className="eyebrow">Equipo operativo</p>
                <h2>Personal del restaurante</h2>
                <p className="staff-intro">
                  Administra meseros, cocina, caja y reparto desde un solo lugar.
                </p>
              </div>
              <button
                className="primary-action"
                type="button"
                onClick={resetStaffForm}
              >
                + Agregar personal
              </button>
            </div>
            <div className="staff-role-summary">
              {["WAITER", "KITCHEN", "CASHIER", "DRIVER"].map((code) => {
                const role = data.roles.find((item) => item.code.toUpperCase() === code);
                const total = role
                  ? staffUsers.filter((item) =>
                      item.roles.some(({ role: assignedRole }) => assignedRole.id === role.id),
                    ).length
                  : 0;
                return (
                  <div key={code}>
                    <span>{role?.name ?? code}</span>
                    <strong>{total}</strong>
                  </div>
                );
              })}
            </div>
            <div className="staff-workspace">
              <div className="staff-directory">
                {staffUsers.length === 0 ? (
                  <div className="catalog-empty">
                    <p>Aún no hay personal operativo registrado.</p>
                    <button type="button" onClick={resetStaffForm}>Crear el primer usuario</button>
                  </div>
                ) : (
                  staffUsers.map((item) => (
                    <article className="staff-card" key={item.id}>
                      <span className="user-initial">{item.firstName[0]}</span>
                      <div className="staff-identity">
                        <strong>{item.firstName} {item.lastName}</strong>
                        <small>{item.email}</small>
                      </div>
                      <div className="staff-roles">
                        {item.roles
                          .filter(({ role }) => operationalRoleIds.has(role.id))
                          .map(({ role }) => <span key={role.id}>{role.name}</span>)}
                      </div>
                      <span className="staff-branches">
                        {item.branches.map(({ branch }) => branch.name).join(", ") || "Sin sucursal"}
                      </span>
                      <em className={item.status === "ACTIVE" ? "status-active" : "status-inactive"}>
                        {item.status === "ACTIVE" ? "Activo" : "Inactivo"}
                      </em>
                      <span className="staff-actions">
                        <button className="user-action-button" type="button" onClick={() => editStaff(item)}>Editar</button>
                        <button
                          className={item.status === "ACTIVE" ? "user-action-button danger" : "user-action-button"}
                          type="button"
                          onClick={() => void changeUserStatus(item.id, item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")}
                        >
                          {item.status === "ACTIVE" ? "Inactivar" : "Reactivar"}
                        </button>
                      </span>
                    </article>
                  ))
                )}
              </div>
              <form id="staff-form" className="admin-form staff-form" onSubmit={createUser}>
                <p className="eyebrow">Acceso operativo</p>
                <h2>{editingUserId ? "Editar personal" : "Agregar personal"}</h2>
                <input name="firstName" placeholder="Nombre" required />
                <input name="lastName" placeholder="Apellido" required />
                <input name="email" type="email" placeholder="Correo electrónico" required />
                <input
                  name="password"
                  type="password"
                  minLength={12}
                  placeholder={editingUserId ? "Nueva contraseña (opcional)" : "Contraseña (12+ caracteres)"}
                  required={!editingUserId}
                />
                <select name="roleId" defaultValue="" required>
                  <option value="" disabled>Seleccionar función</option>
                  {data.roles
                    .filter((role) => operationalRoleIds.has(role.id))
                    .map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                </select>
                <label className="staff-field-label" htmlFor="staff-branches">Sucursales autorizadas</label>
                <select id="staff-branches" name="branchIds" multiple required defaultValue={[]}>
                  {data.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
                <small className="staff-form-help">Puedes seleccionar varias sucursales con Ctrl + clic.</small>
                <button className="primary-action" type="submit" disabled={creatingUser}>
                  {creatingUser ? "Guardando..." : editingUserId ? "Guardar cambios" : "+ Crear personal"}
                </button>
                {editingUserId && <button className="secondary-action" type="button" onClick={resetStaffForm}>Cancelar edición</button>}
              </form>
            </div>
            <aside className="staff-help">
              <strong>¿Cómo agregar un mesero?</strong>
              <span>Selecciona “Agregar personal”, crea el usuario y asígnale el rol Mesero y su sucursal.</span>
            </aside>
          </section>
        ) : tab === "users" ? (
          <section className="admin-layout">
            <div className="admin-list">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Directorio</p>
                  <h2>Usuarios del negocio</h2>
                </div>
              </div>
              {data.users.map((item) => (
                <div className="admin-user-row" key={item.id}>
                  <span className="user-initial">{item.firstName[0]}</span>
                  <span>
                    <strong>
                      {item.firstName} {item.lastName}
                    </strong>
                    <small>{item.email}</small>
                  </span>
                  <span>
                    {item.roles.map(({ role }) => role.name).join(", ") ||
                      "Sin rol"}
                  </span>
                  <em
                    className={
                      item.status === "ACTIVE"
                        ? "status-active"
                        : "status-inactive"
                    }
                  >
                    {item.status === "ACTIVE" ? "Activo" : item.status}
                  </em>
                  <span className="admin-user-actions">
                    <button
                      className="user-action-button"
                      type="button"
                      onClick={() => editUser(item)}
                    >
                      Editar
                    </button>
                    <button
                      className={
                        item.status === "ACTIVE"
                          ? "user-action-button danger"
                          : "user-action-button"
                      }
                      type="button"
                      onClick={() => {
                        void changeUserStatus(
                          item.id,
                          item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                        );
                      }}
                    >
                      {item.status === "ACTIVE" ? "Inactivar" : "Reactivar"}
                    </button>
                  </span>
                </div>
              ))}
            </div>
            <form className="admin-form" onSubmit={createUser}>
              <p className="eyebrow">Nuevo acceso</p>
              <h2>Crear usuario</h2>
              <input name="firstName" placeholder="Nombre" required />
              <input name="lastName" placeholder="Apellido" required />
              <input
                name="email"
                type="email"
                placeholder="Correo electrónico"
                required
              />
              <input
                name="password"
                type="password"
                minLength={12}
                placeholder="Contraseña (12+ caracteres)"
                required
              />
              <select name="roleId" defaultValue={data.roles[0]?.id}>
                <option value="">Seleccionar rol</option>
                {data.roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
              <select name="branchId" defaultValue={data.branches[0]?.id}>
                <option value="">Seleccionar sucursal</option>
                {data.branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
              <button className="primary-action" type="submit">
                ＋ Crear usuario
              </button>
            </form>
          </section>
        ) : tab === "roles" ? (
          <section className="admin-layout">
            <div className="admin-list">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Perfiles de acceso</p>
                  <h2>Roles existentes</h2>
                </div>
              </div>
              {data.roles.map((role) => (
                <button
                  className={`role-row ${role.id === roleId ? "role-selected" : ""}`}
                  key={role.id}
                  type="button"
                  onClick={() => {
                    selectRole(role.id);
                    setTab("permissions");
                  }}
                >
                  <span>
                    <strong>{role.name}</strong>
                    <small>
                      {role.code} · {role.permissions.length} permisos
                    </small>
                  </span>
                  <b>{role._count.users} usuarios →</b>
                </button>
              ))}
            </div>
            <form className="admin-form" onSubmit={createRole}>
              <p className="eyebrow">Nuevo perfil</p>
              <h2>Crear rol</h2>
              <input
                name="code"
                placeholder="Código, ej. SUPERVISOR"
                required
              />
              <input name="name" placeholder="Nombre del rol" required />
              <textarea
                name="description"
                placeholder="Descripción (opcional)"
                rows={4}
              />
              <button className="primary-action" type="submit">
                ＋ Crear rol
              </button>
            </form>
          </section>
        ) : (
          <section className="permissions-layout">
            <div className="role-picker">
              <p className="eyebrow">Selecciona un rol</p>
              {data.roles.map((role) => (
                <button
                  className={role.id === roleId ? "role-picker-active" : ""}
                  key={role.id}
                  type="button"
                  onClick={() => selectRole(role.id)}
                >
                  {role.name}
                  <span>{role.code}</span>
                </button>
              ))}
            </div>
            <div className="permission-editor">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Autorizaciones</p>
                  <h2>Permisos del rol</h2>
                </div>
                <button
                  className="primary-action"
                  type="button"
                  onClick={savePermissions}
                >
                  Guardar cambios
                </button>
              </div>
              <div className="permission-grid">
                {data.permissions.map((permission) => (
                  <label className="permission-item" key={permission.id}>
                    <input
                      type="checkbox"
                      checked={selectedPermissions.includes(permission.id)}
                      onChange={() =>
                        setSelectedPermissions((current) =>
                          current.includes(permission.id)
                            ? current.filter((id) => id !== permission.id)
                            : [...current, permission.id],
                        )
                      }
                    />
                    <span>
                      <strong>{permission.name}</strong>
                      <small>{permission.code}</small>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}

function AdminDirectoryView({
  user,
  data,
  section,
  standalone = false,
  onSection,
  onBack,
  onSales,
  onInventory,
  onCash,
  onReports,
  onCustomers,
  onAdmin,
  onRefresh,
  onLogout,
}: {
  user: AuthUser;
  data: AdminData;
  section: "branches" | "customers";
  standalone?: boolean;
  onSection: (section: AdminSection) => void;
  onBack: () => void;
  onSales: () => Promise<void>;
  onInventory: () => Promise<void>;
  onCash: () => Promise<void>;
  onReports: () => void;
  onCustomers?: () => Promise<void>;
  onAdmin?: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(
    null,
  );
  const [customerForm, setCustomerForm] = useState({
    name: "",
    taxId: "",
    phone: "",
    email: "",
  });
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerPage, setCustomerPage] = useState(1);
  const [customersPerPage, setCustomersPerPage] = useState(8);
  const filteredCustomers = data.customers.filter((customer) =>
    [customer.name, customer.taxId, customer.phone, customer.email].some(
      (value) =>
        value?.toLowerCase().includes(customerSearch.trim().toLowerCase()),
    ),
  );
  const customerPageCount = Math.max(
    1,
    Math.ceil(filteredCustomers.length / customersPerPage),
  );
  const paginatedCustomers = filteredCustomers.slice(
    (customerPage - 1) * customersPerPage,
    customerPage * customersPerPage,
  );
  useEffect(() => {
    setCustomerPage(1);
  }, [customerSearch, customersPerPage]);
  useEffect(() => {
    if (customerPage > customerPageCount) setCustomerPage(customerPageCount);
  }, [customerPage, customerPageCount]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body =
      section === "branches"
        ? {
            code: form.get("code"),
            name: form.get("name"),
            address: form.get("address") || undefined,
            phone: form.get("phone") || undefined,
          }
        : {
            name: customerForm.name,
            taxId: customerForm.taxId,
            phone: customerForm.phone,
            email: customerForm.email,
          };
    try {
      const response = await authenticatedFetch(
        editingCustomerId
          ? `${apiUrl}/admin/customers/${editingCustomerId}`
          : `${apiUrl}/admin/${section}`,
        {
          method: editingCustomerId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = (await response.json().catch(() => ({}))) as {
        message?: string | string[];
      };
      if (!response.ok)
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(", ")
            : (result.message ?? "No se pudo guardar."),
        );
      formElement.reset();
      setEditingCustomerId(null);
      setCustomerForm({ name: "", taxId: "", phone: "", email: "" });
      await onRefresh();
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title:
          section === "branches"
            ? "Sucursal creada"
            : editingCustomerId
              ? "Cliente actualizado"
              : "Cliente creado",
        showConfirmButton: false,
        timer: 2200,
      });
    } catch (error) {
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: "No se pudo guardar",
        text:
          error instanceof Error
            ? error.message
            : "Ocurrió un error inesperado.",
        showConfirmButton: false,
        timer: 4000,
      });
    } finally {
      setSaving(false);
    }
  }

  async function toggle(id: string, active: boolean) {
    const response = await authenticatedFetch(
      `${apiUrl}/admin/${section}/${id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !active }),
      },
    );
    const result = (await response.json().catch(() => ({}))) as {
      message?: string | string[];
    };
    if (!response.ok) {
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: "No se pudo actualizar",
        text: Array.isArray(result.message)
          ? result.message.join(", ")
          : result.message,
        showConfirmButton: false,
        timer: 4000,
      });
      return;
    }
    await onRefresh();
  }

  function editCustomer(customer: AdminData["customers"][number]) {
    setEditingCustomerId(customer.id);
    setCustomerForm({
      name: customer.name,
      taxId: customer.taxId ?? "",
      phone: customer.phone ?? "",
      email: customer.email ?? "",
    });
    window.setTimeout(() =>
      document
        .querySelector(".directory-admin-layout .admin-form")
        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }

  const records = section === "branches" ? data.branches : paginatedCustomers;
  return (
    <main className="dashboard-shell">
      <MainSidebar
        active={standalone ? "customers" : "admin"}
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onBack,
          sales: () => {
            void onSales();
          },
          inventory: () => {
            void onInventory();
          },
          cash: () => {
            void onCash();
          },
          reports: onReports,
          customers: () => {
            void onCustomers?.();
          },
          admin: () => {
            void onAdmin?.();
          },
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content admin-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" onClick={onBack}>
              ← Volver al resumen
            </button>
            <p className="eyebrow">Administración del negocio</p>
            <h1>{section === "branches" ? "Sucursales" : "Clientes"}</h1>
          </div>
          <div className="branch-selector">
            <span className="live-dot" />
            {user.branches[0]?.name ?? "Sin sucursal"}
          </div>
        </header>
        <div className="dashboard-rule" />
        {!standalone && (
          <div className="admin-tabs">
            <button onClick={() => onSection("users")}>
              Usuarios <b>{data.users.length}</b>
            </button>
            <button onClick={() => onSection("roles")}>
              Roles <b>{data.roles.length}</b>
            </button>
            <button onClick={() => onSection("permissions")}>
              Permisos <b>{data.permissions.length}</b>
            </button>
            <button
              className={section === "branches" ? "tab-active" : ""}
              onClick={() => onSection("branches")}
            >
              Sucursales <b>{data.branches.length}</b>
            </button>
            <button onClick={() => onSection("banks")}>
              Bancos <b>{data.banks.length}</b>
            </button>
            <button onClick={() => onSection("taxes")}>Configuración</button>
          </div>
        )}
        <section className="admin-layout directory-admin-layout">
          <div className="admin-list">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Directorio</p>
                <h2>
                  {section === "branches"
                    ? "Sucursales del negocio"
                    : "Clientes registrados"}
                </h2>
              </div>
            </div>
            {section === "customers" && (
              <div className="catalog-search customer-search">
                <span aria-hidden="true">⌕</span>
                <input
                  value={customerSearch}
                  onChange={(event) => setCustomerSearch(event.target.value)}
                  placeholder="Buscar por nombre, identificación, teléfono o correo"
                />
              </div>
            )}
            {records.length === 0 ? (
              <div className="catalog-empty">
                <p>
                  {section === "customers" && customerSearch
                    ? "No hay clientes que coincidan con la búsqueda."
                    : "No hay registros todavía."}
                </p>
              </div>
            ) : section === "branches" ? (
              data.branches.map((branch) => (
                <div className="admin-user-row directory-row" key={branch.id}>
                  <span className="user-initial">S</span>
                  <span>
                    <strong>{branch.name}</strong>
                    <small>
                      {branch.code} · {branch.address || "Sin dirección"} ·{" "}
                      {branch.phone || "Sin teléfono"}
                    </small>
                  </span>
                  <span>
                    {branch._count.users} usuarios · {branch._count.invoices}{" "}
                    ventas
                  </span>
                  <em
                    className={
                      branch.active ? "status-active" : "status-inactive"
                    }
                  >
                    {branch.active ? "Activa" : "Inactiva"}
                  </em>
                  <button
                    className={
                      branch.active
                        ? "user-action-button danger"
                        : "user-action-button"
                    }
                    onClick={() => {
                      void toggle(branch.id, branch.active);
                    }}
                  >
                    {branch.active ? "Inactivar" : "Reactivar"}
                  </button>
                </div>
              ))
            ) : (
              paginatedCustomers.map((customer) => (
                <div className="admin-user-row directory-row" key={customer.id}>
                  <span className="user-initial">C</span>
                  <span>
                    <strong>{customer.name}</strong>
                    <small>
                      {customer.taxId || "Sin identificación"} ·{" "}
                      {customer.phone || customer.email || "Sin contacto"}
                    </small>
                  </span>
                  <span>{customer._count.invoices} compras</span>
                  <em
                    className={
                      customer.active ? "status-active" : "status-inactive"
                    }
                  >
                    {customer.active ? "Activo" : "Inactivo"}
                  </em>
                  <span className="directory-actions">
                    <button
                      className="user-action-button"
                      onClick={() => {
                        void editCustomer(customer);
                      }}
                    >
                      Editar
                    </button>
                    <button
                      className={
                        customer.active
                          ? "user-action-button danger"
                          : "user-action-button"
                      }
                      onClick={() => {
                        void toggle(customer.id, customer.active);
                      }}
                    >
                      {customer.active ? "Inactivar" : "Reactivar"}
                    </button>
                  </span>
                </div>
              ))
            )}
            {section === "customers" && filteredCustomers.length > 0 && (
              <div className="catalog-pagination">
                <div className="pagination-summary">
                  <span>
                    Mostrando {(customerPage - 1) * customersPerPage + 1}–
                    {Math.min(
                      customerPage * customersPerPage,
                      filteredCustomers.length,
                    )}{" "}
                    de {filteredCustomers.length}
                  </span>
                  <label>
                    Mostrar{" "}
                    <select
                      value={customersPerPage}
                      onChange={(event) =>
                        setCustomersPerPage(Number(event.target.value))
                      }
                    >
                      <option value={5}>5</option>
                      <option value={8}>8</option>
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                    </select>{" "}
                    registros
                  </label>
                </div>
                <nav aria-label="Paginación de clientes">
                  <button
                    type="button"
                    disabled={customerPage === 1}
                    onClick={() => setCustomerPage((page) => page - 1)}
                  >
                    ← Anterior
                  </button>
                  {Array.from(
                    { length: customerPageCount },
                    (_, index) => index + 1,
                  ).map((page) => (
                    <button
                      type="button"
                      className={page === customerPage ? "page-active" : ""}
                      aria-current={page === customerPage ? "page" : undefined}
                      key={page}
                      onClick={() => setCustomerPage(page)}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={customerPage === customerPageCount}
                    onClick={() => setCustomerPage((page) => page + 1)}
                  >
                    Siguiente →
                  </button>
                </nav>
              </div>
            )}
          </div>
          <form className="admin-form" onSubmit={submit}>
            <p className="eyebrow">
              {editingCustomerId ? "Edición" : "Nuevo registro"}
            </p>
            <h2>
              {section === "branches"
                ? "Agregar sucursal"
                : editingCustomerId
                  ? "Editar cliente"
                  : "Agregar cliente"}
            </h2>
            {section === "branches" ? (
              <>
                <input
                  name="code"
                  placeholder="Código, ej. MGA-02"
                  required
                  minLength={2}
                />
                <input
                  name="name"
                  placeholder="Nombre de la sucursal"
                  required
                />
                <input name="address" placeholder="Dirección" />
                <input name="phone" placeholder="Teléfono" />
              </>
            ) : (
              <>
                <input
                  name="name"
                  placeholder="Nombre completo o razón social"
                  required
                  value={customerForm.name}
                  onChange={(event) =>
                    setCustomerForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                />
                <input
                  name="taxId"
                  placeholder="Cédula o RUC"
                  value={customerForm.taxId}
                  onChange={(event) =>
                    setCustomerForm((current) => ({
                      ...current,
                      taxId: event.target.value,
                    }))
                  }
                />
                <input
                  name="phone"
                  placeholder="Teléfono"
                  value={customerForm.phone}
                  onChange={(event) =>
                    setCustomerForm((current) => ({
                      ...current,
                      phone: event.target.value,
                    }))
                  }
                />
                <input
                  name="email"
                  type="email"
                  placeholder="Correo electrónico"
                  value={customerForm.email}
                  onChange={(event) =>
                    setCustomerForm((current) => ({
                      ...current,
                      email: event.target.value,
                    }))
                  }
                />
              </>
            )}
            <p className="tax-help">
              {section === "branches"
                ? "Se creará automáticamente una caja principal y la numeración de facturas."
                : editingCustomerId
                  ? "Modifica los datos y guarda los cambios."
                  : "El cliente quedará disponible inmediatamente en el punto de venta."}
            </p>
            {editingCustomerId && (
              <button
                className="secondary-action"
                type="button"
                onClick={() => {
                  setEditingCustomerId(null);
                  setCustomerForm({
                    name: "",
                    taxId: "",
                    phone: "",
                    email: "",
                  });
                }}
              >
                Cancelar edición
              </button>
            )}
            <button className="primary-action" disabled={saving}>
              {saving
                ? "Guardando..."
                : editingCustomerId
                  ? "Guardar cambios"
                  : "＋ Guardar"}
            </button>
          </form>
        </section>
      </section>
    </main>
  );
}
