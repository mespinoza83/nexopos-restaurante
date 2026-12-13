"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import { AdminTabs, type AdminSection } from "../../admin-tabs";
import { MainSidebar } from "../../main-sidebar";

type TableStatus = "AVAILABLE" | "OCCUPIED" | "RESERVED" | "OUT_OF_SERVICE";
type TableShape = "SQUARE" | "RECTANGLE" | "ROUND";
type RestaurantTable = {
  id: string;
  code: string;
  name: string;
  capacity: number;
  status: TableStatus;
  shape: TableShape;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  active: boolean;
  orders?: Array<{ id: string; guestCount: number; servedAt?: string | null; kitchenTickets: Array<{ status: "PENDING" | "PREPARING" | "READY" }> }>;
};
type FloorPlan = {
  id: string;
  name: string;
  active: boolean;
  sortOrder: number;
  tables: RestaurantTable[];
};
type User = {
  firstName: string;
  lastName: string;
  branches: Array<{ id: string; name: string }>;
};

const statusLabels: Record<TableStatus, string> = {
  AVAILABLE: "Disponible",
  OCCUPIED: "Ocupada",
  RESERVED: "Reservada",
  OUT_OF_SERVICE: "Fuera de servicio",
};

type Props = {
  user: User;
  counts: {
    users: number;
    roles: number;
    permissions: number;
    branches: number;
    banks: number;
    units?: number;
  };
  apiUrl: string;
  request: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  onSection: (section: AdminSection) => void;
  onBack: () => void;
  onSales: () => Promise<void>;
  onInventory: () => Promise<void>;
  onCash: () => Promise<void>;
  onReports: () => void;
  onCustomers: () => Promise<void>;
  onAdmin: () => Promise<void>;
  onLogout: () => void;
};

export function FloorPlansView({
  user,
  counts,
  apiUrl,
  request,
  onSection,
  onBack,
  onSales,
  onInventory,
  onCash,
  onReports,
  onCustomers,
  onAdmin,
  onLogout,
}: Props) {
  const [plans, setPlans] = useState<FloorPlan[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const branchId = user.branches[0]?.id ?? "";
  const selected = plans.find((plan) => plan.id === selectedId) ?? plans[0];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await request(
        `${apiUrl}/restaurant/floor-plans?branchId=${branchId}`,
      );
      const result = (await response.json().catch(() => [])) as
        | FloorPlan[]
        | { message?: string };
      if (!response.ok)
        throw new Error(
          !Array.isArray(result) && result.message
            ? result.message
            : "No se pudieron cargar los salones.",
        );
      const next = result as FloorPlan[];
      setPlans(next);
      setSelectedId((current) =>
        next.some(({ id }) => id === current) ? current : (next[0]?.id ?? ""),
      );
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: "No se pudieron cargar los salones",
        text: error instanceof Error ? error.message : "Error inesperado.",
      });
    } finally {
      setLoading(false);
    }
  }, [apiUrl, branchId, request]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(
    url: string,
    method: "POST" | "PATCH",
    body: object,
    success: string,
  ) {
    setSaving(true);
    try {
      const response = await request(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json().catch(() => ({}))) as {
        message?: string | string[];
      };
      if (!response.ok)
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(", ")
            : (result.message ?? "No se pudo guardar."),
        );
      await load();
      await Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: success,
        showConfirmButton: false,
        timer: 1800,
      });
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo guardar",
        text: error instanceof Error ? error.message : "Error inesperado.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    await send(
      `${apiUrl}/restaurant/branches/${branchId}/floor-plans`,
      "POST",
      { name: data.get("name"), sortOrder: Number(data.get("sortOrder")) },
      "Salón creado",
    );
    form.reset();
  }
  async function createTable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    await send(
      `${apiUrl}/restaurant/floor-plans/${selected.id}/tables`,
      "POST",
      {
        code: data.get("code"),
        name: data.get("name"),
        capacity: Number(data.get("capacity")),
        shape: data.get("shape"),
      },
      "Mesa creada",
    );
    form.reset();
  }
  async function changeStatus(table: RestaurantTable, status: TableStatus) {
    await send(
      `${apiUrl}/restaurant/tables/${table.id}`,
      "PATCH",
      { status },
      "Estado actualizado",
    );
  }
  async function togglePlan(plan: FloorPlan) {
    await send(
      `${apiUrl}/restaurant/floor-plans/${plan.id}`,
      "PATCH",
      { active: !plan.active },
      plan.active ? "Salón inactivado" : "Salón reactivado",
    );
  }
  async function toggleTable(table: RestaurantTable) {
    await send(
      `${apiUrl}/restaurant/tables/${table.id}`,
      "PATCH",
      { active: !table.active },
      table.active ? "Mesa inactivada" : "Mesa reactivada",
    );
  }

  return (
    <main className="dashboard-shell">
      <MainSidebar
        active="admin"
        userName={`${user.firstName} ${user.lastName}`}
        userRole="Administrador"
        actions={{
          dashboard: onBack,
          sales: () => void onSales(),
          inventory: () => void onInventory(),
          cash: () => void onCash(),
          reports: onReports,
          customers: () => void onCustomers(),
          admin: () => void onAdmin(),
        }}
        onLogout={onLogout}
      />
      <section className="dashboard-content admin-content">
        <header className="dashboard-header">
          <div>
            <button className="back-action" type="button" onClick={onBack}>
              ← Volver al resumen
            </button>
            <p className="eyebrow">Distribución del restaurante</p>
            <h1>Salones y mesas</h1>
          </div>
          <div className="branch-selector">
            <span className="live-dot" />
            {user.branches[0]?.name ?? "Sin sucursal"}
          </div>
        </header>
        <div className="dashboard-rule" />
        <AdminTabs active="floor-plans" counts={counts} onChange={onSection} />
        {loading ? (
          <div className="catalog-empty">
            <span className="loading-spinner dark-spinner" />
            <p>Cargando salones...</p>
          </div>
        ) : (
          <div className="floor-plan-layout">
            <aside className="floor-plan-sidebar">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Espacios</p>
                  <h2>Salones</h2>
                </div>
              </div>
              <div className="floor-plan-list">
                {plans.map((plan) => (
                  <button
                    type="button"
                    className={selected?.id === plan.id ? "selected" : ""}
                    key={plan.id}
                    onClick={() => setSelectedId(plan.id)}
                  >
                    <span>
                      <strong>{plan.name}</strong>
                      <small>
                        {plan.tables.filter(({ active }) => active).length}{" "}
                        mesas
                      </small>
                    </span>
                    <em
                      className={
                        plan.active ? "status-active" : "status-inactive"
                      }
                    >
                      {plan.active ? "Activo" : "Inactivo"}
                    </em>
                  </button>
                ))}
              </div>
              <form className="compact-floor-form" onSubmit={createPlan}>
                <h3>Nuevo salón</h3>
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Ej. Terraza"
                />
                <input
                  name="sortOrder"
                  type="number"
                  min="0"
                  max="9999"
                  defaultValue="0"
                  aria-label="Orden"
                />
                <button
                  className="primary-action"
                  disabled={saving}
                  type="submit"
                >
                  ＋ Crear salón
                </button>
              </form>
            </aside>
            <section className="floor-plan-workspace">
              {!selected ? (
                <div className="catalog-empty">
                  <span className="empty-icon">▦</span>
                  <h2>Crea el primer salón</h2>
                  <p>Después podrás agregar y organizar sus mesas.</p>
                </div>
              ) : (
                <>
                  <header>
                    <div>
                      <p className="eyebrow">Plano actual</p>
                      <h2>{selected.name}</h2>
                      <span>
                        {selected.tables.filter(({ active }) => active).length}{" "}
                        mesas ·{" "}
                        {
                          selected.tables.filter(
                            ({ status }) => status === "OCCUPIED",
                          ).length
                        }{" "}
                        ocupadas
                      </span>
                    </div>
                    <button
                      className="user-action-button danger"
                      disabled={saving}
                      type="button"
                      onClick={() => void togglePlan(selected)}
                    >
                      {selected.active ? "Inactivar salón" : "Reactivar salón"}
                    </button>
                  </header>
                  <div className="table-status-legend">
                    <span>
                      <i className="available" />
                      Disponible
                    </span>
                    <span>
                      <i className="occupied" />
                      Ocupada
                    </span>
                    <span>
                      <i className="reserved" />
                      Reservada
                    </span>
                    <span>
                      <i className="out_of_service" />
                      Fuera de servicio
                    </span>
                  </div>
                  <div className="table-map">
                    {selected.tables.length === 0 ? (
                      <div className="table-map-empty">
                        Aún no hay mesas en este salón.
                      </div>
                    ) : (
                      selected.tables.map((table) => (
                        <article
                          className={`restaurant-table-card shape-${table.shape.toLowerCase()} table-${table.status.toLowerCase()} ${table.active ? "" : "inactive"}`}
                          key={table.id}
                        >
                          <span className="table-code">{table.code}</span>
                          <strong>{table.name}</strong>
                          <small>{table.capacity} personas</small>
                          {table.orders?.[0] && <span className={`table-kitchen-state kitchen-${table.orders[0].servedAt ? "served" : table.orders[0].kitchenTickets.some(({ status }) => status === "PREPARING") ? "preparing" : table.orders[0].kitchenTickets.length > 0 && table.orders[0].kitchenTickets.every(({ status }) => status === "READY") ? "ready" : "pending"}`}>{table.orders[0].servedAt ? "Pedido servido" : table.orders[0].kitchenTickets.some(({ status }) => status === "PREPARING") ? "Cocina preparando" : table.orders[0].kitchenTickets.length > 0 && table.orders[0].kitchenTickets.every(({ status }) => status === "READY") ? "Pedido listo" : "Comanda abierta"}</span>}
                          <select
                            aria-label={`Estado de ${table.name}`}
                            value={table.status}
                            disabled={saving || !table.active}
                            onChange={(event) =>
                              void changeStatus(
                                table,
                                event.target.value as TableStatus,
                              )
                            }
                          >
                            {Object.entries(statusLabels).map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void toggleTable(table)}
                          >
                            {table.active ? "Inactivar" : "Reactivar"}
                          </button>
                        </article>
                      ))
                    )}
                  </div>
                  {selected.active && (
                    <form className="new-table-form" onSubmit={createTable}>
                      <div>
                        <p className="eyebrow">Agregar al plano</p>
                        <h3>Nueva mesa</h3>
                      </div>
                      <label>
                        Código
                        <input
                          name="code"
                          required
                          maxLength={20}
                          placeholder="M-01"
                        />
                      </label>
                      <label>
                        Nombre
                        <input
                          name="name"
                          required
                          maxLength={100}
                          placeholder="Mesa 1"
                        />
                      </label>
                      <label>
                        Capacidad
                        <input
                          name="capacity"
                          type="number"
                          min="1"
                          max="100"
                          defaultValue="4"
                          required
                        />
                      </label>
                      <label>
                        Forma
                        <select name="shape" defaultValue="SQUARE">
                          <option value="SQUARE">Cuadrada</option>
                          <option value="RECTANGLE">Rectangular</option>
                          <option value="ROUND">Redonda</option>
                        </select>
                      </label>
                      <button
                        className="primary-action"
                        disabled={saving}
                        type="submit"
                      >
                        ＋ Agregar mesa
                      </button>
                    </form>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </section>
    </main>
  );
}
