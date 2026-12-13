import { PrismaClient, PaymentKind } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const rawPassword = process.env.SEED_ADMIN_PASSWORD;
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@nexorest.local').trim().toLowerCase();
  if (!rawPassword || rawPassword.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD debe tener al menos 12 caracteres.');
  }

  const business = await prisma.business.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      legalName: 'Comercial NexoPacífico, S.A.',
      defaultCurrency: 'NIO',
      ivaRate: 15,
      invoicesElectronic: false,
      receiptMessage: 'Gracias por su compra.',
    },
  });

  const branch = await prisma.branch.upsert({
    where: { businessId_code: { businessId: business.id, code: 'PRUEBAS' } },
    update: {},
    create: { businessId: business.id, code: 'PRUEBAS', name: 'Sucursal de Pruebas' },
  });

  await prisma.cashRegister.upsert({
    where: { branchId_code: { branchId: branch.id, code: 'CAJA-01' } },
    update: { name: 'Caja principal', active: true },
    create: { branchId: branch.id, code: 'CAJA-01', name: 'Caja principal' },
  });

  const permissions = [
    ['products.read', 'Consultar productos'],
    ['products.manage', 'Gestionar productos'],
    ['inventory.read', 'Consultar inventario'],
    ['sales.create', 'Registrar ventas'],
    ['sales.checkout', 'Cobrar y cerrar ventas'],
    ['sales.read', 'Consultar ventas'],
    ['sales.negative_inventory', 'Vender con inventario negativo'],
    ['prices.change', 'Cambiar precios'],
    ['inventory.adjust', 'Ajustar inventario'],
    ['sales.discount', 'Aplicar descuentos'],
    ['sales.void', 'Anular facturas'],
    ['returns.process', 'Procesar devoluciones'],
    ['invoices.reprint', 'Reimprimir facturas'],
    ['cash.manage', 'Gestionar caja'],
    ['cash.withdrawals', 'Registrar retiros y gastos'],
    ['reports.read', 'Consultar reportes'],
    ['reports.sensitive.read', 'Consultar reportes sensibles'],
    ['customers.manage', 'Gestionar clientes'],
    ['users.manage', 'Gestionar usuarios'],
    ['roles.manage', 'Gestionar roles y permisos'],
    ['audit.read', 'Consultar auditoría'],
    ['settings.manage', 'Gestionar configuración'],
    ['restaurant.read', 'Consultar salones y mesas'],
    ['restaurant.manage', 'Gestionar salones y mesas'],
    ['restaurant.orders.read', 'Consultar comandas'],
    ['restaurant.orders.manage', 'Gestionar comandas'],
    ['restaurant.orders.serve', 'Marcar pedidos servidos'],
    ['restaurant.orders.cancel_items', 'Cancelar productos enviados a cocina'],
    ['restaurant.kitchen.read', 'Consultar pantalla de cocina'],
    ['restaurant.kitchen.manage', 'Actualizar preparación en cocina'],
    ['restaurant.delivery.read', 'Consultar entregas asignadas'],
    ['restaurant.delivery.manage', 'Actualizar entregas asignadas'],
  ];
  for (const [code, name] of permissions) {
    await prisma.permission.upsert({
      where: { businessId_code: { businessId: business.id, code } },
      update: {},
      create: { businessId: business.id, code, name },
    });
  }

  const adminRole = await prisma.role.upsert({
    where: { businessId_code: { businessId: business.id, code: 'ADMIN' } },
    update: {},
    create: { businessId: business.id, code: 'ADMIN', name: 'Administrador', system: true },
  });
  const allPermissions = await prisma.permission.findMany({ where: { businessId: business.id } });
  for (const permission of allPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: adminRole.id, permissionId: permission.id } },
      update: {},
      create: { roleId: adminRole.id, permissionId: permission.id },
    });
  }

  const cashierRole = await prisma.role.upsert({
    where: { businessId_code: { businessId: business.id, code: 'CASHIER' } },
    update: { name: 'Cajero' },
    create: { businessId: business.id, code: 'CASHIER', name: 'Cajero', system: true },
  });
  const cashierPermissionCodes = ['products.read', 'inventory.read', 'sales.create', 'sales.checkout', 'sales.read', 'sales.discount', 'cash.manage', 'invoices.reprint', 'customers.manage', 'restaurant.read', 'restaurant.orders.read'];
  const cashierPermissions = allPermissions.filter(({ code }) => cashierPermissionCodes.includes(code));
  for (const permission of cashierPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: cashierRole.id, permissionId: permission.id } },
      update: {},
      create: { roleId: cashierRole.id, permissionId: permission.id },
    });
  }

  const operationalRoles: Array<{ code: string; name: string; permissions: string[] }> = [
    {
      code: 'WAITER',
      name: 'Mesero',
      permissions: ['products.read', 'sales.create', 'customers.manage', 'restaurant.read', 'restaurant.orders.read', 'restaurant.orders.manage', 'restaurant.orders.serve'],
    },
    {
      code: 'KITCHEN',
      name: 'Cocina',
      permissions: ['restaurant.kitchen.read', 'restaurant.kitchen.manage'],
    },
    {
      code: 'DRIVER',
      name: 'Repartidor',
      permissions: ['restaurant.delivery.read', 'restaurant.delivery.manage'],
    },
  ];
  for (const roleDefinition of operationalRoles) {
    const role = await prisma.role.upsert({
      where: { businessId_code: { businessId: business.id, code: roleDefinition.code } },
      update: { name: roleDefinition.name },
      create: { businessId: business.id, code: roleDefinition.code, name: roleDefinition.name, system: true },
    });
    for (const permission of allPermissions.filter(({ code }) => roleDefinition.permissions.includes(code))) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }

  const seededAdminPasswordHash = await argon2.hash(rawPassword, { type: argon2.argon2id });
  const user = await prisma.user.upsert({
    where: { businessId_email: { businessId: business.id, email: adminEmail } },
    update: { passwordHash: seededAdminPasswordHash, status: 'ACTIVE' },
    create: {
      businessId: business.id,
      email: adminEmail,
      passwordHash: seededAdminPasswordHash,
      firstName: 'Administrador',
      lastName: 'NexoRest',
    },
  });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: user.id, roleId: adminRole.id } }, update: {}, create: { userId: user.id, roleId: adminRole.id } });
  await prisma.userBranch.upsert({ where: { userId_branchId: { userId: user.id, branchId: branch.id } }, update: {}, create: { userId: user.id, branchId: branch.id } });

  const paymentMethods: Array<[string, string, PaymentKind]> = [
  ['CASH', 'Efectivo', PaymentKind.CASH],
  ['TRANSFER', 'Transferencia bancaria', PaymentKind.BANK_TRANSFER],
  ['POS', 'Tarjeta POS', PaymentKind.POS],
  ['OTHER', 'Otro método', PaymentKind.OTHER],
];

for (const [code, name, kind] of paymentMethods) {
  await prisma.paymentMethod.upsert({
    where: { businessId_code: { businessId: business.id, code } },
    update: {},
    create: { businessId: business.id, code, name, kind },
  });
}

const bank = await prisma.bank.upsert({ where: { businessId_name: { businessId: business.id, name: 'Banco de Pruebas' } }, update: {}, create: { businessId: business.id, name: 'Banco de Pruebas' } });
await prisma.posTerminal.upsert({ where: { branchId_code: { branchId: branch.id, code: 'POS-01' } }, update: { bankId: bank.id }, create: { branchId: branch.id, bankId: bank.id, code: 'POS-01', name: 'Terminal POS 01' } });

  const restaurantCatalog = [
    {
      category: 'Entradas',
      products: [
        ['ENT-001', 'Nachos con queso', 'Totopos, queso fundido, pico de gallo y jalapeños', 65, 145, 30, 8],
        ['ENT-002', 'Alitas BBQ', 'Ocho alitas bañadas en salsa BBQ', 105, 225, 24, 6],
        ['ENT-003', 'Deditos de queso', 'Seis deditos empanizados con salsa de tomate', 78, 165, 24, 6],
        ['ENT-004', 'Tostones con queso', 'Tostones crujientes con queso frito y ensalada', 58, 135, 30, 8],
      ],
    },
    {
      category: 'Sopas',
      products: [
        ['SOP-001', 'Sopa de pollo', 'Sopa casera con pollo, verduras y arroz', 72, 165, 20, 5],
        ['SOP-002', 'Sopa de res', 'Caldo de res con verduras y tortilla', 88, 195, 20, 5],
        ['SOP-003', 'Crema de tomate', 'Crema de tomate rostizado con crotones', 54, 125, 18, 4],
      ],
    },
    {
      category: 'Ensaladas',
      products: [
        ['ENS-001', 'Ensalada César', 'Lechuga, parmesano, crotones y aderezo César', 72, 165, 18, 4],
        ['ENS-002', 'Ensalada César con pollo', 'Ensalada César con pechuga de pollo a la plancha', 105, 225, 18, 4],
        ['ENS-003', 'Ensalada de la casa', 'Vegetales frescos, aguacate y vinagreta', 68, 155, 18, 4],
      ],
    },
    {
      category: 'Carnes y parrilla',
      products: [
        ['CAR-001', 'Churrasco a la parrilla', 'Churrasco de res con chimichurri y dos acompañamientos', 195, 395, 16, 4],
        ['CAR-002', 'Filete de res jalapeño', 'Filete de res en salsa cremosa de jalapeño', 185, 375, 16, 4],
        ['CAR-003', 'Costillas BBQ', 'Costillas de cerdo glaseadas con salsa BBQ', 175, 355, 16, 4],
        ['CAR-004', 'Parrillada mixta', 'Res, pollo, cerdo, chorizo y vegetales', 255, 525, 12, 3],
        ['CAR-005', 'Carne asada tradicional', 'Carne asada, gallopinto, queso, tajadas y ensalada', 145, 295, 20, 5],
      ],
    },
    {
      category: 'Pollo y pescado',
      products: [
        ['POL-001', 'Pechuga a la plancha', 'Pechuga marinada con dos acompañamientos', 112, 245, 20, 5],
        ['POL-002', 'Pollo en salsa de hongos', 'Pechuga de pollo con salsa cremosa de hongos', 128, 275, 18, 4],
        ['POL-003', 'Filete de pescado', 'Filete a la plancha con vegetales y arroz', 145, 315, 16, 4],
        ['POL-004', 'Pescado empanizado', 'Filete crujiente con papas y ensalada', 138, 295, 16, 4],
      ],
    },
    {
      category: 'Pastas',
      products: [
        ['PAS-001', 'Pasta Alfredo con pollo', 'Fettuccine en salsa Alfredo con pollo', 105, 235, 18, 4],
        ['PAS-002', 'Pasta boloñesa', 'Espagueti con salsa de tomate y carne molida', 98, 215, 18, 4],
        ['PAS-003', 'Pasta primavera', 'Penne con vegetales salteados y salsa de tomate', 82, 185, 18, 4],
        ['PAS-004', 'Lasaña de carne', 'Lasaña gratinada con carne y salsa bechamel', 112, 245, 16, 4],
      ],
    },
    {
      category: 'Hamburguesas y sándwiches',
      products: [
        ['HAM-001', 'Hamburguesa clásica', 'Carne, queso, vegetales y papas fritas', 92, 205, 24, 6],
        ['HAM-002', 'Hamburguesa bacon', 'Carne, tocino, queso, cebolla caramelizada y papas', 115, 245, 24, 6],
        ['HAM-003', 'Hamburguesa de pollo', 'Pechuga crujiente, queso, vegetales y papas', 98, 215, 24, 6],
        ['HAM-004', 'Club sándwich', 'Pollo, jamón, tocino, queso, vegetales y papas', 105, 225, 20, 5],
      ],
    },
    {
      category: 'Bebidas',
      products: [
        ['BEB-001', 'Agua embotellada', 'Botella de agua purificada 600 ml', 12, 35, 60, 12],
        ['BEB-002', 'Gaseosa', 'Gaseosa personal surtida', 18, 45, 72, 18],
        ['BEB-003', 'Té frío', 'Té negro frío con limón', 16, 55, 50, 12],
        ['BEB-004', 'Limonada clásica', 'Limonada natural recién preparada', 22, 65, 50, 12],
        ['BEB-005', 'Limonada con hierbabuena', 'Limonada natural con hierbabuena', 28, 75, 45, 10],
        ['BEB-006', 'Jugo natural', 'Jugo natural de fruta de temporada', 30, 75, 40, 10],
        ['BEB-007', 'Café americano', 'Café negro recién preparado', 15, 50, 60, 12],
        ['BEB-008', 'Cappuccino', 'Espresso con leche vaporizada y espuma', 28, 75, 40, 10],
        ['BEB-009', 'Cerveza nacional', 'Cerveza nacional 355 ml', 32, 70, 48, 12],
        ['BEB-010', 'Cerveza importada', 'Cerveza importada 355 ml', 48, 105, 36, 8],
      ],
    },
    {
      category: 'Postres',
      products: [
        ['POS-001', 'Tres leches', 'Bizcocho húmedo con mezcla de tres leches', 42, 95, 18, 4],
        ['POS-002', 'Cheesecake', 'Cheesecake con salsa de frutos rojos', 48, 115, 16, 4],
        ['POS-003', 'Flan de caramelo', 'Flan tradicional con caramelo', 32, 75, 18, 4],
        ['POS-004', 'Brownie con helado', 'Brownie tibio con helado de vainilla', 45, 105, 16, 4],
      ],
    },
  ] as const;

  let seededProducts = 0;
  for (const group of restaurantCatalog) {
    const category = await prisma.category.upsert({
      where: { businessId_name: { businessId: business.id, name: group.category } },
      update: { active: true },
      create: { businessId: business.id, name: group.category },
    });

    for (const [internalCode, name, description, purchasePrice, salePrice, initialStock, minimumQuantity] of group.products) {
      const preparationStation = group.category === 'Bebidas' ? 'BAR' as const : group.category === 'Carnes y parrilla' ? 'GRILL' as const : group.category === 'Postres' ? 'DESSERT' as const : 'KITCHEN' as const;
      const product = await prisma.product.upsert({
        where: { businessId_internalCode: { businessId: business.id, internalCode } },
        update: {
          categoryId: category.id,
          name,
          description,
          purchasePrice,
          salePrice,
          profitMargin: Number((((salePrice - purchasePrice) / purchasePrice) * 100).toFixed(2)),
          taxRate: 15,
          taxExempt: false,
          status: 'ACTIVE',
          availableForSale: true,
          requiresPreparation: !name.toLocaleLowerCase().includes('cerveza'),
          preparationStation,
          inventoryUnit: 'UNIT',
          saleUnit: 'UNIT',
          saleUnitFactor: 1,
          allowFractionalSale: false,
          presentation: 'Porción',
        },
        create: {
          businessId: business.id,
          categoryId: category.id,
          internalCode,
          name,
          description,
          purchasePrice,
          salePrice,
          profitMargin: Number((((salePrice - purchasePrice) / purchasePrice) * 100).toFixed(2)),
          taxRate: 15,
          taxExempt: false,
          availableForSale: true,
          requiresPreparation: !name.toLocaleLowerCase().includes('cerveza'),
          preparationStation,
          inventoryUnit: 'UNIT',
          saleUnit: 'UNIT',
          saleUnitFactor: 1,
          allowFractionalSale: false,
          presentation: 'Porción',
        },
      });

      await prisma.branchInventory.upsert({
        where: { branchId_productId: { branchId: branch.id, productId: product.id } },
        update: { minimumQuantity },
        create: { branchId: branch.id, productId: product.id, quantity: initialStock, minimumQuantity },
      });
      seededProducts += 1;
    }
  }

  console.log(`Catálogo de restaurante listo: ${restaurantCatalog.length} categorías y ${seededProducts} productos.`);
}

main().finally(() => prisma.$disconnect());
