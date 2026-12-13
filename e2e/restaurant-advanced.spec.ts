import { expect, test, type APIResponse, type Page } from '@playwright/test';

const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@nexorest.local';
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const apiURL = process.env.E2E_API_URL ?? 'http://localhost:3011/api/v1';

async function json<T>(response: APIResponse, operation: string): Promise<T> {
  const body = await response.json().catch(() => ({})) as T & { message?: string | string[] };
  if (!response.ok()) {
    const message = Array.isArray(body.message) ? body.message.join(', ') : body.message;
    throw new Error(`${operation}: ${message ?? response.statusText()}`);
  }
  return body;
}

async function login(page: Page) {
  if (!adminPassword) throw new Error('Define E2E_ADMIN_PASSWORD para ejecutar estas pruebas.');
  await page.goto('/');
  await page.getByLabel(/Correo/).fill(adminEmail);
  await page.getByLabel(/Contrase/).fill(adminPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible();
}

type Table = { id: string; active: boolean; status: string };
type Order = { id: string; tableId?: string | null; status: string; data: { items?: Array<{ lineId?: string; productId: string; quantity: number }> } };

async function acquireTables(page: Page, branchId: string, count: number) {
  const plans = await json<Array<{ id: string; active: boolean; tables: Table[] }>>(await page.request.get(`${apiURL}/restaurant/floor-plans?branchId=${branchId}`), 'Consultar salones');
  const orders = await json<Order[]>(await page.request.get(`${apiURL}/restaurant/orders?branchId=${branchId}`), 'Consultar comandas');
  const occupied = new Set(orders.flatMap((order) => order.tableId ? [order.tableId] : []));
  const tables = plans.flatMap((plan) => plan.tables).filter((table) => table.active && !occupied.has(table.id)).slice(0, count);
  const floorPlan = plans.find((plan) => plan.active) ?? plans[0];
  expect(floorPlan, 'Debe existir un salón para las mesas E2E.').toBeTruthy();
  while (tables.length < count) {
    tables.push(await json<Table>(await page.request.post(`${apiURL}/restaurant/floor-plans/${floorPlan!.id}/tables`, { data: { code: `E2E-${Date.now().toString().slice(-6)}-${tables.length}`, name: `Mesa E2E ${tables.length + 1}`, capacity: 4 } }), 'Crear mesa E2E'));
  }
  for (const table of tables) if (table.status !== 'AVAILABLE') await json(await page.request.patch(`${apiURL}/restaurant/tables/${table.id}`, { data: { status: 'AVAILABLE' } }), 'Normalizar mesa E2E');
  return tables;
}

test.describe('operaciones avanzadas de comandas', () => {
  test.skip(!adminPassword, 'Requiere E2E_ADMIN_PASSWORD.');
  test.beforeEach(async ({ page }) => login(page));

  test('traslada productos y luego cambia la comanda de mesa', async ({ page }) => {
    const me = await json<{ user: { branches: Array<{ id: string }> } }>(await page.request.get(`${apiURL}/auth/me`), 'Consultar sesión');
    const branchId = me.user.branches[0].id;
    const [sourceTable, targetTable] = await acquireTables(page, branchId, 2);
    const products = await json<Array<{ id: string; status: string; availableForSale: boolean }>>(await page.request.get(`${apiURL}/catalog/products?branchId=${branchId}`), 'Consultar productos');
    const product = products.find((item) => item.status === 'ACTIVE' && item.availableForSale);
    expect(product).toBeTruthy();
    const source = await json<Order>(await page.request.post(`${apiURL}/restaurant/tables/${sourceTable.id}/orders`, { data: { guestCount: 2 } }), 'Abrir comanda origen');
    let targetOrderId: string | undefined;
    try {
      const lineId = crypto.randomUUID();
      await json(await page.request.patch(`${apiURL}/restaurant/orders/${source.id}`, { data: { data: { items: [{ lineId, productId: product!.id, quantity: 2, discountPercent: 0, discountReason: '', notes: '', modifiers: [] }] } } }), 'Agregar productos');
      await json(await page.request.post(`${apiURL}/restaurant/orders/${source.id}/move-items`, { data: { targetTableId: targetTable.id, items: [{ lineId, productId: product!.id, quantity: 1 }] } }), 'Trasladar producto');
      let orders = await json<Order[]>(await page.request.get(`${apiURL}/restaurant/orders?branchId=${branchId}`), 'Verificar traslado');
      const sourceAfterMove = orders.find((order) => order.id === source.id);
      const targetAfterMove = orders.find((order) => order.tableId === targetTable.id);
      targetOrderId = targetAfterMove?.id;
      expect(sourceAfterMove?.data.items?.[0].quantity).toBe(1);
      expect(targetAfterMove?.data.items?.[0].quantity).toBe(1);

      await page.request.post(`${apiURL}/restaurant/orders/${targetOrderId}/cancel`);
      targetOrderId = undefined;
      const transferred = await json<Order>(await page.request.post(`${apiURL}/restaurant/orders/${source.id}/transfer`, { data: { tableId: targetTable.id } }), 'Cambiar mesa');
      expect(transferred.tableId).toBe(targetTable.id);
    } finally {
      if (targetOrderId) await page.request.post(`${apiURL}/restaurant/orders/${targetOrderId}/cancel`);
      await page.request.post(`${apiURL}/restaurant/orders/${source.id}/cancel`);
    }
  });

  test('mantiene la comanda abierta después de un cobro parcial y la cierra al completar', async ({ page }) => {
    const me = await json<{ user: { branches: Array<{ id: string }> } }>(await page.request.get(`${apiURL}/auth/me`), 'Consultar sesión');
    const branchId = me.user.branches[0].id;
    const [table] = await acquireTables(page, branchId, 1);
    const setup = await json<{ business: { defaultCurrency: 'NIO' | 'USD' }; paymentMethods: Array<{ id: string; kind: string }> }>(await page.request.get(`${apiURL}/sales/setup?branchId=${branchId}`), 'Consultar configuración');
    const cashMethod = setup.paymentMethods.find((method) => method.kind === 'CASH');
    expect(cashMethod, 'Debe existir el método de efectivo.').toBeTruthy();
    const products = await json<Array<{ id: string; status: string; availableForSale: boolean; modifierGroups?: Array<{ required: boolean; minSelections: number }> }>>(await page.request.get(`${apiURL}/catalog/products?branchId=${branchId}`), 'Consultar productos');
    const product = products.find((item) => item.status === 'ACTIVE' && item.availableForSale && (item.modifierGroups ?? []).every((group) => !group.required && group.minSelections === 0));
    expect(product).toBeTruthy();

    const cash = await json<{ registers: Array<{ id: string }>; openSession: { id: string; expectedCash: string | number } | null }>(await page.request.get(`${apiURL}/cash?branchId=${branchId}`), 'Consultar caja');
    let createdSessionId: string | undefined;
    if (!cash.openSession) createdSessionId = (await json<{ id: string }>(await page.request.post(`${apiURL}/cash/sessions`, { data: { cashRegisterId: cash.registers[0].id, openingAmount: 0 } }), 'Abrir caja E2E')).id;

    const order = await json<Order>(await page.request.post(`${apiURL}/restaurant/tables/${table.id}/orders`, { data: { guestCount: 2 } }), 'Abrir comanda');
    try {
      const lineId = crypto.randomUUID();
      await json(await page.request.patch(`${apiURL}/restaurant/orders/${order.id}`, { data: { data: { items: [{ lineId, productId: product!.id, quantity: 2, discountPercent: 0, discountReason: '', notes: '', modifiers: [] }] } } }), 'Preparar cuenta dividida');
      const first = await json<{ orderRemaining: boolean }>(await page.request.post(`${apiURL}/sales`, { data: { branchId, orderId: order.id, currency: setup.business.defaultCurrency, idempotencyKey: crypto.randomUUID(), items: [{ lineId, productId: product!.id, quantity: 1, discountPercent: 0 }], discountPercent: 0, payments: [{ paymentMethodId: cashMethod!.id, amount: 100000 }] } }), 'Cobrar primera parte');
      expect(first.orderRemaining).toBe(true);
      const openAfterFirst = await json<Order[]>(await page.request.get(`${apiURL}/restaurant/orders?branchId=${branchId}`), 'Comprobar saldo de comanda');
      expect(openAfterFirst.find((item) => item.id === order.id)?.data.items?.[0].quantity).toBe(1);
      const second = await json<{ orderRemaining: boolean }>(await page.request.post(`${apiURL}/sales`, { data: { branchId, orderId: order.id, currency: setup.business.defaultCurrency, idempotencyKey: crypto.randomUUID(), items: [{ lineId, productId: product!.id, quantity: 1, discountPercent: 0 }], discountPercent: 0, payments: [{ paymentMethodId: cashMethod!.id, amount: 100000 }] } }), 'Cobrar saldo');
      expect(second.orderRemaining).toBe(false);
      const openAfterSecond = await json<Order[]>(await page.request.get(`${apiURL}/restaurant/orders?branchId=${branchId}`), 'Comprobar cierre de comanda');
      expect(openAfterSecond.some((item) => item.id === order.id)).toBe(false);
      const report = await json<{ summary: { orders: number; sales: number }; byService: Array<{ serviceType: string; sales: number }> }>(await page.request.get(`${apiURL}/restaurant/reports?branchId=${branchId}`), 'Consultar reporte restaurante');
      expect(report.summary.orders).toBeGreaterThan(0);
      expect(report.summary.sales).toBeGreaterThan(0);
      expect(report.byService.some((row) => row.serviceType === 'DINE_IN' && row.sales > 0)).toBe(true);
    } finally {
      await page.request.post(`${apiURL}/restaurant/orders/${order.id}/cancel`);
      if (createdSessionId) {
        const overview = await json<{ openSession: { id: string; expectedCash: string | number } | null }>(await page.request.get(`${apiURL}/cash?branchId=${branchId}`), 'Consultar caja para cierre');
        if (overview.openSession?.id === createdSessionId) await page.request.post(`${apiURL}/cash/sessions/${createdSessionId}/close`, { data: { countedCash: Number(overview.openSession.expectedCash) } });
      }
    }
  });
});
