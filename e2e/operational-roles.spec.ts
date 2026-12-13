import { expect, test, type APIResponse, type BrowserContext, type Page } from '@playwright/test';

const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@nexorest.local';
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const apiURL = process.env.E2E_API_URL ?? 'http://localhost:3011/api/v1';

async function json<T>(response: APIResponse, operation: string): Promise<T> {
  const body = await response.json().catch(() => ({})) as T & { message?: string | string[] };
  if (!response.ok()) throw new Error(`${operation}: ${Array.isArray(body.message) ? body.message.join(', ') : body.message ?? response.statusText()}`);
  return body;
}

async function login(page: Page, email: string, password: string) {
  await page.goto('/');
  await page.getByLabel(/Correo/).fill(email);
  await page.getByLabel(/Contrase/).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible();
}

test('separa permisos de Cocina y Repartidor', async ({ page, browser }) => {
  test.skip(!adminPassword, 'Requiere E2E_ADMIN_PASSWORD.');
  await login(page, adminEmail, adminPassword!);
  const access = await json<{ roles: Array<{ id: string; code: string }>; branches: Array<{ id: string }> }>(await page.request.get(`${apiURL}/admin/access`), 'Consultar acceso');
  const branchId = access.branches[0].id;
  const kitchenRoleId = access.roles.find((role) => role.code === 'KITCHEN')?.id;
  const driverRoleId = access.roles.find((role) => role.code === 'DRIVER')?.id;
  expect(kitchenRoleId).toBeTruthy(); expect(driverRoleId).toBeTruthy();

  const suffix = Date.now();
  const password = `E2E-${crypto.randomUUID()}-aA1!`;
  const kitchen = await json<{ id: string; email: string }>(await page.request.post(`${apiURL}/admin/users`, { data: { email: `e2e-cocina-${suffix}@nexorest.local`, firstName: 'Cocina', lastName: 'E2E', password, roleIds: [kitchenRoleId], branchIds: [branchId] } }), 'Crear usuario Cocina');
  const driver = await json<{ id: string; email: string }>(await page.request.post(`${apiURL}/admin/users`, { data: { email: `e2e-repartidor-${suffix}@nexorest.local`, firstName: 'Repartidor', lastName: 'E2E', password, roleIds: [driverRoleId], branchIds: [branchId] } }), 'Crear usuario Repartidor');
  let kitchenContext: BrowserContext | undefined; let driverContext: BrowserContext | undefined; let orderId: string | undefined;
  try {
    kitchenContext = await browser.newContext(); const kitchenPage = await kitchenContext.newPage(); await login(kitchenPage, kitchen.email, password);
    const kitchenMe = await json<{ user: { permissions: string[] } }>(await kitchenPage.request.get(`${apiURL}/auth/me`), 'Consultar Cocina');
    expect(kitchenMe.user.permissions).toEqual(expect.arrayContaining(['restaurant.kitchen.read', 'restaurant.kitchen.manage']));
    expect((await kitchenPage.request.get(`${apiURL}/restaurant/kitchen/tickets?branchId=${branchId}`)).status()).toBe(200);
    expect((await kitchenPage.request.get(`${apiURL}/sales/setup?branchId=${branchId}`)).status()).toBe(403);
    expect((await kitchenPage.request.get(`${apiURL}/admin/audit-logs`)).status()).toBe(403);

    const delivery = await json<{ id: string }>(await page.request.post(`${apiURL}/restaurant/orders/off-premise`, { data: { branchId, serviceType: 'DELIVERY', customerName: 'Entrega de prueba', customerPhone: '88888888', deliveryAddress: 'Dirección E2E', deliveryFee: 0 } }), 'Crear delivery');
    orderId = delivery.id;
    await json(await page.request.patch(`${apiURL}/restaurant/orders/${orderId}/delivery`, { data: { driverId: driver.id } }), 'Asignar repartidor');
    await json(await page.request.patch(`${apiURL}/restaurant/orders/${orderId}/delivery`, { data: { status: 'PREPARING' } }), 'Preparar delivery');
    await json(await page.request.patch(`${apiURL}/restaurant/orders/${orderId}/delivery`, { data: { status: 'READY' } }), 'Dejar delivery listo');

    driverContext = await browser.newContext(); const driverPage = await driverContext.newPage(); await login(driverPage, driver.email, password);
    const driverMe = await json<{ user: { permissions: string[] } }>(await driverPage.request.get(`${apiURL}/auth/me`), 'Consultar Repartidor');
    expect(driverMe.user.permissions).toEqual(expect.arrayContaining(['restaurant.delivery.read', 'restaurant.delivery.manage']));
    expect(driverMe.user.permissions).not.toContain('restaurant.orders.manage');
    const assigned = await json<Array<{ id: string; serviceType: string }>>(await driverPage.request.get(`${apiURL}/restaurant/orders?branchId=${branchId}`), 'Consultar entregas asignadas');
    expect(assigned.map((order) => order.id)).toContain(orderId);
    expect(assigned.every((order) => order.serviceType === 'DELIVERY')).toBe(true);
    await driverPage.getByRole('button', { name: /Ventas/ }).click();
    await expect(driverPage.getByRole('heading', { name: 'Mis deliveries' })).toBeVisible();
    await expect(driverPage.getByText('Entrega de prueba', { exact: true })).toBeVisible();
    expect((await driverPage.request.get(`${apiURL}/admin/audit-logs`)).status()).toBe(403);
    const dispatched = await json<{ deliveryStatus: string }>(await driverPage.request.patch(`${apiURL}/restaurant/orders/${orderId}/delivery`, { data: { status: 'DISPATCHED' } }), 'Despachar entrega');
    expect(dispatched.deliveryStatus).toBe('DISPATCHED');
    const delivered = await json<{ deliveryStatus: string }>(await driverPage.request.patch(`${apiURL}/restaurant/orders/${orderId}/delivery`, { data: { status: 'DELIVERED' } }), 'Entregar pedido');
    expect(delivered.deliveryStatus).toBe('DELIVERED');
  } finally {
    await kitchenContext?.close(); await driverContext?.close();
    if (orderId) await page.request.post(`${apiURL}/restaurant/orders/${orderId}/cancel`);
    await page.request.patch(`${apiURL}/admin/users/${kitchen.id}`, { data: { status: 'INACTIVE' } });
    await page.request.patch(`${apiURL}/admin/users/${driver.id}`, { data: { status: 'INACTIVE' } });
  }
});
