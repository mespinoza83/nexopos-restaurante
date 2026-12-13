import { expect, test, type APIResponse, type Page } from '@playwright/test';

const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@nexorest.local';
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const apiURL = process.env.E2E_API_URL ?? 'http://localhost:3011/api/v1';

async function login(page: Page) {
  if (!adminPassword) throw new Error('Define E2E_ADMIN_PASSWORD para ejecutar esta prueba.');
  await page.goto('/');
  await page.getByLabel(/Correo/).fill(adminEmail);
  await page.getByLabel(/Contrase/).fill(adminPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible();
}

async function json<T>(response: APIResponse, operation: string): Promise<T> {
  const body = await response.json().catch(() => ({})) as T & { message?: string | string[] };
  if (!response.ok()) {
    const detail = Array.isArray(body.message) ? body.message.join(', ') : body.message;
    throw new Error(`${operation}: ${detail ?? response.statusText()}`);
  }
  return body;
}

test('crea, edita y cambia el estado de un mesero desde Personal', async ({ page }) => {
  test.skip(!adminPassword, 'Requiere E2E_ADMIN_PASSWORD.');
  await login(page);

  await page.getByRole('button', { name: /Administración/ }).click();
  await page.getByRole('button', { name: /Personal/ }).click();
  await expect(page.getByRole('heading', { name: 'Personal del restaurante' })).toBeVisible();

  const suffix = Date.now();
  const email = `e2e-mesero-ui-${suffix}@nexorest.local`;
  const form = page.locator('#staff-form');
  await form.getByPlaceholder('Nombre').fill('Mesero');
  await form.getByPlaceholder('Apellido').fill('Prueba');
  await form.getByPlaceholder(/Correo/).fill(email);
  await form.getByPlaceholder(/Contrase/).fill(`E2E-${suffix}-aA1!`);
  await form.locator('select[name="roleId"]').selectOption({ label: 'Mesero' });
  await form.locator('select[name="branchIds"]').selectOption([{ index: 0 }]);
  await form.getByRole('button', { name: /Crear personal/ }).click();
  await expect(page.getByText('Usuario guardado')).toBeVisible();

  let card = page.locator('article.staff-card').filter({ hasText: email });
  await expect(card).toBeVisible();
  await expect(card.getByText('Mesero', { exact: true })).toBeVisible();
  await expect(card.getByText('Activo', { exact: true })).toBeVisible();

  await card.getByRole('button', { name: 'Editar' }).click();
  await expect(form.getByRole('heading', { name: 'Editar personal' })).toBeVisible();
  await form.getByPlaceholder('Apellido').fill('Actualizado');
  await form.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Usuario guardado')).toBeVisible();
  card = page.locator('article.staff-card').filter({ hasText: email });
  await expect(card.getByText('Mesero Actualizado', { exact: true })).toBeVisible();

  await card.getByRole('button', { name: 'Inactivar' }).click();
  await page.getByRole('button', { name: 'Inactivar', exact: true }).last().click();
  await expect(card.getByText('Inactivo', { exact: true })).toBeVisible();

  const access = await json<{ users: Array<{ id: string; email: string; status: string }> }>(
    await page.request.get(`${apiURL}/admin/access`),
    'Consultar personal',
  );
  const created = access.users.find((user) => user.email === email);
  expect(created?.status).toBe('INACTIVE');
});
