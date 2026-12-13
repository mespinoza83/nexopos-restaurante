import { expect, test, type APIResponse, type Page } from '@playwright/test';

const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@nexorest.local';
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const apiURL = process.env.E2E_API_URL ?? 'http://localhost:3011/api/v1';

async function json<T>(response: APIResponse, operation: string): Promise<T> {
  const body = await response.json().catch(() => ({})) as T & { message?: string | string[] };
  if (!response.ok()) {
    const detail = Array.isArray(body.message) ? body.message.join(', ') : body.message;
    throw new Error(`${operation}: ${detail ?? response.statusText()}`);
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

type Product = { id: string; name: string; status: string; availableForSale: boolean; requiresPreparation: boolean };
type OpenOrder = {
  id: string;
  status: 'OPEN' | 'PAID' | 'CANCELLED';
  serviceType: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  deliveryStatus?: 'PENDING' | 'PREPARING' | 'READY' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED' | null;
};
type KitchenTicket = { id: string; status: string; items: Array<{ id: string; status: string }> };

test.describe('operación de restaurante', () => {
  test.skip(!adminPassword, 'Requiere E2E_ADMIN_PASSWORD.');

  test.beforeEach(async ({ page }) => login(page));

  test('procesa una comanda de mesa desde apertura hasta servido', async ({ page }) => {
    const me = await json<{ user: { branches: Array<{ id: string }> } }>(await page.request.get(`${apiURL}/auth/me`), 'Consultar sesión');
    const branchId = me.user.branches[0]?.id;
    expect(branchId).toBeTruthy();

    const [plans, orders, products] = await Promise.all([
      json<Array<{ id: string; active: boolean; tables: Array<{ id: string; active: boolean; status: string }> }>>(await page.request.get(`${apiURL}/restaurant/floor-plans?branchId=${branchId}`), 'Consultar mesas'),
      json<OpenOrder[]>(await page.request.get(`${apiURL}/restaurant/orders?branchId=${branchId}`), 'Consultar comandas'),
      json<Product[]>(await page.request.get(`${apiURL}/catalog/products?branchId=${branchId}`), 'Consultar productos'),
    ]);
    const occupiedIds = new Set(orders.map((order) => (order as OpenOrder & { tableId?: string }).tableId).filter(Boolean));
    let table = plans.flatMap((plan) => plan.tables).find((item) => item.active && !occupiedIds.has(item.id));
    const product = products.find((item) => item.status === 'ACTIVE' && item.availableForSale && item.requiresPreparation);
    expect(product, 'Debe existir un producto que requiera preparación.').toBeTruthy();

    if (!table) {
      const floorPlan = plans.find((plan) => plan.active) ?? plans[0];
      expect(floorPlan, 'Debe existir al menos un salón para crear la mesa de prueba.').toBeTruthy();
      table = await json<{ id: string; active: boolean; status: string }>(await page.request.post(`${apiURL}/restaurant/floor-plans/${floorPlan!.id}/tables`, { data: { code: `E2E-${Date.now().toString().slice(-6)}`, name: 'Mesa E2E', capacity: 2 } }), 'Crear mesa aislada para pruebas');
    }

    if (table.status !== 'AVAILABLE') {
      await json(await page.request.patch(`${apiURL}/restaurant/tables/${table.id}`, { data: { status: 'AVAILABLE' } }), 'Normalizar mesa sin comanda');
    }

    const order = await json<OpenOrder>(await page.request.post(`${apiURL}/restaurant/tables/${table.id}/orders`, { data: { guestCount: 2, notes: 'Prueba E2E' } }), 'Abrir comanda');
    try {
      const lineId = crypto.randomUUID();
      await json(await page.request.patch(`${apiURL}/restaurant/orders/${order.id}`, { data: { data: { currency: 'NIO', items: [{ lineId, productId: product!.id, quantity: 1, discountPercent: 0, discountReason: '', notes: 'Sin cambios', modifiers: [] }], payments: [] } } }), 'Agregar producto');
      const ticket = await json<KitchenTicket>(await page.request.post(`${apiURL}/restaurant/orders/${order.id}/kitchen`), 'Enviar a cocina');
      expect(ticket.items).toHaveLength(1);
      const itemId = ticket.items[0].id;
      const preparing = await json<KitchenTicket>(await page.request.patch(`${apiURL}/restaurant/kitchen/items/${itemId}`, { data: { status: 'PREPARING' } }), 'Iniciar preparación');
      expect(preparing.status).toBe('PREPARING');
      const ready = await json<KitchenTicket>(await page.request.patch(`${apiURL}/restaurant/kitchen/items/${itemId}`, { data: { status: 'READY' } }), 'Marcar producto listo');
      expect(ready.status).toBe('READY');
      const served = await json<{ servedAt: string }>(await page.request.post(`${apiURL}/restaurant/orders/${order.id}/served`), 'Marcar comanda servida');
      expect(served.servedAt).toBeTruthy();
    } finally {
      await page.request.post(`${apiURL}/restaurant/orders/${order.id}/cancel`);
    }
  });

  test('procesa un delivery hasta entregarlo con repartidor', async ({ page }) => {
    const me = await json<{ user: { id: string; branches: Array<{ id: string }> } }>(await page.request.get(`${apiURL}/auth/me`), 'Consultar sesión');
    const branchId = me.user.branches[0]?.id;
    const products = await json<Product[]>(await page.request.get(`${apiURL}/catalog/products?branchId=${branchId}`), 'Consultar productos');
    const product = products.find((item) => item.status === 'ACTIVE' && item.availableForSale && item.requiresPreparation);
    expect(product, 'Debe existir un producto que requiera preparación.').toBeTruthy();

    const promisedAt = new Date(Date.now() + 45 * 60_000).toISOString();
    const order = await json<OpenOrder>(await page.request.post(`${apiURL}/restaurant/orders/off-premise`, { data: { branchId, serviceType: 'DELIVERY', customerName: 'Cliente E2E', customerPhone: '88888888', deliveryAddress: 'Dirección de prueba E2E', deliveryFee: 25, promisedAt } }), 'Abrir delivery');
    expect(order.deliveryStatus).toBe('PENDING');
    try {
      await json(await page.request.patch(`${apiURL}/restaurant/orders/${order.id}`, { data: { data: { currency: 'NIO', items: [{ lineId: crypto.randomUUID(), productId: product!.id, quantity: 1, discountPercent: 0, discountReason: '', notes: '', modifiers: [] }], payments: [] } } }), 'Agregar producto al delivery');
      const ticket = await json<KitchenTicket>(await page.request.post(`${apiURL}/restaurant/orders/${order.id}/kitchen`), 'Enviar delivery a cocina');
      await json(await page.request.patch(`${apiURL}/restaurant/kitchen/items/${ticket.items[0].id}`, { data: { status: 'PREPARING' } }), 'Preparar delivery');
      const readyTicket = await json<KitchenTicket>(await page.request.patch(`${apiURL}/restaurant/kitchen/items/${ticket.items[0].id}`, { data: { status: 'READY' } }), 'Finalizar preparación');
      expect(readyTicket.status).toBe('READY');
      const assigned = await json<OpenOrder>(await page.request.patch(`${apiURL}/restaurant/orders/${order.id}/delivery`, { data: { driverId: me.user.id } }), 'Asignar repartidor');
      expect((assigned as OpenOrder & { driverId?: string }).driverId).toBe(me.user.id);
      const dispatched = await json<OpenOrder>(await page.request.patch(`${apiURL}/restaurant/orders/${order.id}/delivery`, { data: { status: 'DISPATCHED' } }), 'Despachar delivery');
      expect(dispatched.deliveryStatus).toBe('DISPATCHED');
      const delivered = await json<OpenOrder>(await page.request.patch(`${apiURL}/restaurant/orders/${order.id}/delivery`, { data: { status: 'DELIVERED' } }), 'Entregar delivery');
      expect(delivered.deliveryStatus).toBe('DELIVERED');
    } finally {
      await page.request.post(`${apiURL}/restaurant/orders/${order.id}/cancel`);
    }
  });
});
