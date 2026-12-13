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

test.describe('cobertura operativa de restaurante', () => {
  test.skip(!adminPassword, 'Requiere E2E_ADMIN_PASSWORD.');
  test.beforeEach(async ({ page }) => login(page));

  test('crea, confirma y cancela una reservación', async ({ page }) => {
    const me = await json<{ user: { branches: Array<{ id: string }> } }>(
      await page.request.get(`${apiURL}/auth/me`), 'Consultar sesión',
    );
    const branchId = me.user.branches[0].id;
    const plans = await json<Array<{ tables: Array<{ id: string; capacity: number; active: boolean }> }>>(
      await page.request.get(`${apiURL}/restaurant/floor-plans?branchId=${branchId}`), 'Consultar mesas',
    );
    const table = plans.flatMap((plan) => plan.tables).find((item) => item.active && item.capacity >= 2);
    expect(table, 'Debe existir una mesa activa para reservaciones.').toBeTruthy();
    const reservedAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    reservedAt.setUTCHours(18, 0, 0, 0);
    const reservation = await json<{ id: string; status: string; customerName: string }>(
      await page.request.post(`${apiURL}/restaurant/reservations`, { data: {
        branchId, tableId: table!.id, customerName: `Reserva E2E ${Date.now()}`,
        phone: '88888888', partySize: 2, reservedAt: reservedAt.toISOString(), durationMinutes: 60,
      } }),
      'Crear reservación',
    );
    expect(reservation.status).toBe('PENDING');
    const confirmed = await json<{ status: string }>(
      await page.request.patch(`${apiURL}/restaurant/reservations/${reservation.id}/status`, { data: { status: 'CONFIRMED' } }),
      'Confirmar reservación',
    );
    expect(confirmed.status).toBe('CONFIRMED');
    const listed = await json<Array<{ id: string; status: string }>>(
      await page.request.get(`${apiURL}/restaurant/reservations?branchId=${branchId}&date=${reservedAt.toISOString().slice(0, 10)}`),
      'Consultar reservaciones',
    );
    expect(listed.find((item) => item.id === reservation.id)?.status).toBe('CONFIRMED');
    const cancelled = await json<{ status: string }>(
      await page.request.patch(`${apiURL}/restaurant/reservations/${reservation.id}/status`, { data: { status: 'CANCELLED' } }),
      'Cancelar reservación',
    );
    expect(cancelled.status).toBe('CANCELLED');
  });

  test('enruta productos a sus estaciones de preparación', async ({ page }) => {
    const me = await json<{ user: { branches: Array<{ id: string }> } }>(
      await page.request.get(`${apiURL}/auth/me`), 'Consultar sesión',
    );
    const branchId = me.user.branches[0].id;
    const products = await json<Array<{
      id: string; status: string; availableForSale: boolean; requiresPreparation: boolean;
      preparationStation: 'KITCHEN' | 'BAR' | 'GRILL' | 'DESSERT';
    }>>(await page.request.get(`${apiURL}/catalog/products?branchId=${branchId}`), 'Consultar productos');
    const selected = new Map<string, (typeof products)[number]>();
    for (const product of products) {
      if (product.status === 'ACTIVE' && product.availableForSale && product.requiresPreparation) {
        selected.set(product.preparationStation, product);
      }
    }
    expect(selected.size).toBeGreaterThanOrEqual(2);
    const order = await json<{ id: string }>(
      await page.request.post(`${apiURL}/restaurant/orders/off-premise`, { data: {
        branchId, serviceType: 'TAKEAWAY', customerName: 'Estaciones E2E', customerPhone: '88888888',
      } }),
      'Abrir pedido para llevar',
    );
    try {
      const items = [...selected.values()].map((product) => ({
        lineId: crypto.randomUUID(), productId: product.id, quantity: 1,
        discountPercent: 0, discountReason: '', notes: '', modifiers: [],
      }));
      await json(await page.request.patch(`${apiURL}/restaurant/orders/${order.id}`, { data: { data: { items } } }), 'Agregar productos');
      const ticket = await json<{ items: Array<{ productId: string; preparationStation: string }> }>(
        await page.request.post(`${apiURL}/restaurant/orders/${order.id}/kitchen`), 'Enviar a preparación',
      );
      expect(new Set(ticket.items.map((item) => item.preparationStation))).toEqual(new Set(selected.keys()));
      const board = await json<Array<{ orderId: string; items: Array<{ preparationStation: string }> }>>(
        await page.request.get(`${apiURL}/restaurant/kitchen/tickets?branchId=${branchId}`), 'Consultar comandas',
      );
      expect(board.find((item) => item.orderId === order.id)?.items).toHaveLength(selected.size);
    } finally {
      await page.request.post(`${apiURL}/restaurant/orders/${order.id}/cancel`);
    }
  });

  test('asigna un mesero y registra su propina', async ({ page }) => {
    const access = await json<{
      roles: Array<{ id: string; code: string }>;
      branches: Array<{ id: string }>;
    }>(await page.request.get(`${apiURL}/admin/access`), 'Consultar acceso');
    const branchId = access.branches[0].id;
    const waiterRoleId = access.roles.find((role) => role.code === 'WAITER')?.id;
    expect(waiterRoleId).toBeTruthy();
    const suffix = Date.now();
    const waiter = await json<{ id: string }>(await page.request.post(`${apiURL}/admin/users`, { data: {
      email: `e2e-propina-${suffix}@nexorest.local`, firstName: 'Mesero', lastName: 'Propina',
      password: `E2E-${suffix}-aA1!`, roleIds: [waiterRoleId], branchIds: [branchId],
    } }), 'Crear mesero');
    let orderId: string | undefined;
    let createdSessionId: string | undefined;
    try {
      const setup = await json<{
        business: { defaultCurrency: 'NIO' | 'USD' };
        paymentMethods: Array<{ id: string; kind: string }>;
      }>(await page.request.get(`${apiURL}/sales/setup?branchId=${branchId}`), 'Consultar configuración');
      const cashMethod = setup.paymentMethods.find((method) => method.kind === 'CASH');
      expect(cashMethod).toBeTruthy();
      const cash = await json<{ registers: Array<{ id: string }>; openSession: { id: string } | null }>(
        await page.request.get(`${apiURL}/cash?branchId=${branchId}`), 'Consultar caja',
      );
      if (!cash.openSession) {
        createdSessionId = (await json<{ id: string }>(
          await page.request.post(`${apiURL}/cash/sessions`, { data: { cashRegisterId: cash.registers[0].id, openingAmount: 0 } }),
          'Abrir caja',
        )).id;
      }
      const products = await json<Array<{
        id: string; status: string; availableForSale: boolean;
        modifierGroups?: Array<{ required: boolean; minSelections: number }>;
      }>>(await page.request.get(`${apiURL}/catalog/products?branchId=${branchId}`), 'Consultar productos');
      const product = products.find((item) => item.status === 'ACTIVE' && item.availableForSale &&
        (item.modifierGroups ?? []).every((group) => !group.required && group.minSelections === 0));
      expect(product).toBeTruthy();
      const order = await json<{ id: string }>(await page.request.post(`${apiURL}/restaurant/orders/off-premise`, { data: {
        branchId, serviceType: 'TAKEAWAY', customerName: 'Propina E2E', customerPhone: '88888888',
      } }), 'Abrir pedido');
      orderId = order.id;
      const assigned = await json<{ assignedWaiter: { id: string } }>(
        await page.request.patch(`${apiURL}/restaurant/orders/${order.id}/waiter`, { data: { waiterId: waiter.id } }),
        'Asignar mesero',
      );
      expect(assigned.assignedWaiter.id).toBe(waiter.id);
      const lineId = crypto.randomUUID();
      await json(await page.request.patch(`${apiURL}/restaurant/orders/${order.id}`, { data: { data: { items: [{
        lineId, productId: product!.id, quantity: 1, discountPercent: 0, discountReason: '', notes: '', modifiers: [],
      }] } } }), 'Agregar producto');
      const tipAmount = 25;
      const sale = await json<{ tipAmount: string | number; tipWaiter: { firstName: string; lastName: string } }>(
        await page.request.post(`${apiURL}/sales`, { data: {
          branchId, orderId: order.id, currency: setup.business.defaultCurrency, idempotencyKey: crypto.randomUUID(),
          items: [{ lineId, productId: product!.id, quantity: 1, discountPercent: 0 }], discountPercent: 0,
          tipAmount, tipWaiterId: waiter.id, tipPaymentMethodId: cashMethod!.id,
          payments: [{ paymentMethodId: cashMethod!.id, amount: 100000 }],
        } }),
        'Cobrar con propina',
      );
      orderId = undefined;
      expect(Number(sale.tipAmount)).toBe(tipAmount);
      expect(`${sale.tipWaiter.firstName} ${sale.tipWaiter.lastName}`).toBe('Mesero Propina');
      const summary = await json<Array<{ waiter: { id: string }; tips: number }>>(
        await page.request.get(`${apiURL}/restaurant/waiter-summary?branchId=${branchId}`), 'Consultar propinas',
      );
      expect(summary.find((row) => row.waiter.id === waiter.id)?.tips).toBeGreaterThanOrEqual(tipAmount);
    } finally {
      if (orderId) await page.request.post(`${apiURL}/restaurant/orders/${orderId}/cancel`);
      if (createdSessionId) {
        const overview = await json<{ openSession: { id: string; expectedCash: string | number } | null }>(
          await page.request.get(`${apiURL}/cash?branchId=${branchId}`), 'Consultar caja para cierre',
        );
        if (overview.openSession?.id === createdSessionId) {
          await page.request.post(`${apiURL}/cash/sessions/${createdSessionId}/close`, { data: { countedCash: Number(overview.openSession.expectedCash) } });
        }
      }
      await page.request.patch(`${apiURL}/admin/users/${waiter.id}`, { data: { status: 'INACTIVE' } });
    }
  });
});
