import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticatedUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFloorPlanDto } from './floor-plans/dto/create-floor-plan.dto';
import { UpdateFloorPlanDto } from './floor-plans/dto/update-floor-plan.dto';
import { CreateTableDto } from './tables/dto/create-table.dto';
import { UpdateTableDto } from './tables/dto/update-table.dto';
import { OpenOrderDto } from './tables/dto/open-order.dto';
import { UpdateOrderDto } from './tables/dto/update-order.dto';
import { UpdateKitchenItemDto } from './tables/dto/update-kitchen-item.dto';
import { TransferOrderDto } from './tables/dto/transfer-order.dto';
import { CancelKitchenProductDto } from './tables/dto/cancel-kitchen-product.dto';
import { AssignWaiterDto } from './tables/dto/assign-waiter.dto';
import { CreateReservationDto } from './tables/dto/create-reservation.dto';
import { UpdateReservationStatusDto } from './tables/dto/update-reservation-status.dto';
import { OpenOffPremiseOrderDto } from './tables/dto/open-off-premise-order.dto';
import { UpdateDeliveryDto } from './tables/dto/update-delivery.dto';
import { MoveOrderItemsDto } from './tables/dto/move-order-items.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class RestaurantService {
  constructor(private readonly prisma: PrismaService) {}
  private async assertBranch(user: AuthenticatedUser, branchId: string) {
    if (!user.branches.some((branch) => branch.id === branchId)) throw new ForbiddenException('No tiene acceso a esta sucursal.');
    const branch = await this.prisma.branch.findFirst({ where: { id: branchId, businessId: user.businessId, active: true }, select: { id: true } });
    if (!branch) throw new NotFoundException('Sucursal no disponible.');
  }
  async floorPlans(user: AuthenticatedUser, branchId: string) {
    await this.assertBranch(user, branchId);
    return this.prisma.floorPlan.findMany({ where: { branchId }, include: { tables: { include: { orders: { where: { status: 'OPEN' }, select: { id: true, guestCount: true, openedAt: true, servedAt: true, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, select: { status: true } } } } }, orderBy: [{ positionY: 'asc' }, { positionX: 'asc' }, { name: 'asc' }] } }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  }
  async createFloorPlan(user: AuthenticatedUser, branchId: string, dto: CreateFloorPlanDto) {
    await this.assertBranch(user, branchId);
    try { return await this.prisma.floorPlan.create({ data: { branchId, name: dto.name.trim(), sortOrder: dto.sortOrder ?? 0 }, include: { tables: true } }); }
    catch (error) { if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Ya existe un salón con ese nombre en la sucursal.'); throw error; }
  }
  async updateFloorPlan(user: AuthenticatedUser, floorPlanId: string, dto: UpdateFloorPlanDto) {
    const floorPlan = await this.prisma.floorPlan.findFirst({ where: { id: floorPlanId, branch: { businessId: user.businessId } } });
    if (!floorPlan) throw new NotFoundException('Salón no encontrado.');
    await this.assertBranch(user, floorPlan.branchId);
    if (dto.active === false && await this.prisma.restaurantTable.count({ where: { floorPlanId, active: true, status: { in: ['OCCUPIED', 'RESERVED'] } } })) throw new ConflictException('No se puede inactivar un salón con mesas ocupadas o reservadas.');
    try { return await this.prisma.floorPlan.update({ where: { id: floorPlanId }, data: { ...(dto.name ? { name: dto.name.trim() } : {}), ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}), ...(dto.active !== undefined ? { active: dto.active } : {}) }, include: { tables: true } }); }
    catch (error) { if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Ya existe un salón con ese nombre en la sucursal.'); throw error; }
  }
  async createTable(user: AuthenticatedUser, floorPlanId: string, dto: CreateTableDto) {
    const floorPlan = await this.prisma.floorPlan.findFirst({ where: { id: floorPlanId, active: true, branch: { businessId: user.businessId } } });
    if (!floorPlan) throw new NotFoundException('Salón no disponible.');
    await this.assertBranch(user, floorPlan.branchId);
    try { return await this.prisma.restaurantTable.create({ data: { floorPlanId, code: dto.code.trim().toUpperCase(), name: dto.name.trim(), capacity: dto.capacity, shape: dto.shape, positionX: dto.positionX, positionY: dto.positionY, width: dto.width, height: dto.height } }); }
    catch (error) { if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Ya existe una mesa con ese código en el salón.'); throw error; }
  }
  async updateTable(user: AuthenticatedUser, tableId: string, dto: UpdateTableDto) {
    const table = await this.prisma.restaurantTable.findFirst({ where: { id: tableId, floorPlan: { branch: { businessId: user.businessId } } }, include: { floorPlan: true } });
    if (!table) throw new NotFoundException('Mesa no encontrada.');
    await this.assertBranch(user, table.floorPlan.branchId);
    if (dto.active === false && ['OCCUPIED', 'RESERVED'].includes(table.status)) throw new ConflictException('No se puede inactivar una mesa ocupada o reservada.');
    try { return await this.prisma.restaurantTable.update({ where: { id: tableId }, data: { ...(dto.code ? { code: dto.code.trim().toUpperCase() } : {}), ...(dto.name ? { name: dto.name.trim() } : {}), ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}), ...(dto.status ? { status: dto.status } : {}), ...(dto.shape ? { shape: dto.shape } : {}), ...(dto.positionX !== undefined ? { positionX: dto.positionX } : {}), ...(dto.positionY !== undefined ? { positionY: dto.positionY } : {}), ...(dto.width !== undefined ? { width: dto.width } : {}), ...(dto.height !== undefined ? { height: dto.height } : {}), ...(dto.active !== undefined ? { active: dto.active, ...(dto.active ? {} : { status: 'OUT_OF_SERVICE' as const }) } : {}) } }); }
    catch (error) { if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Ya existe una mesa con ese código en el salón.'); throw error; }
  }

  async openOrders(user: AuthenticatedUser, branchId: string) {
    await this.assertBranch(user, branchId);
    const deliveryOnly = !user.permissions.some((permission) => ['restaurant.orders.read', 'restaurant.orders.manage'].includes(permission));
    const where: Prisma.RestaurantOrderWhereInput = { branchId, ...(deliveryOnly ? { serviceType: 'DELIVERY', driverId: user.id, deliveryStatus: { notIn: ['DELIVERED', 'CANCELLED'] } } : {}), OR: [{ status: 'OPEN' }, { status: 'PAID', serviceType: 'DELIVERY', deliveryStatus: { notIn: ['DELIVERED', 'CANCELLED'] } }] };
    return this.prisma.restaurantOrder.findMany({ where, include: { assignedWaiter: { select: { id: true, firstName: true, lastName: true } }, driver: { select: { id: true, firstName: true, lastName: true } }, branch: { select: { id: true, name: true } }, table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true }, orderBy: { number: 'asc' } } }, orderBy: { openedAt: 'asc' } });
  }

  async serviceStaff(user: AuthenticatedUser, branchId: string) {
    await this.assertBranch(user, branchId);
    return this.prisma.user.findMany({ where: { businessId: user.businessId, status: 'ACTIVE', branches: { some: { branchId } } }, select: { id: true, firstName: true, lastName: true, roles: { select: { role: { select: { name: true } } } } }, orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }] });
  }

  async waiterSummary(user: AuthenticatedUser, branchId: string, from?: string, to?: string) {
    await this.assertBranch(user, branchId);
    const start = from ? new Date(`${from}T00:00:00`) : new Date(new Date().setHours(0, 0, 0, 0));
    const end = to ? new Date(`${to}T23:59:59.999`) : new Date(new Date().setHours(23, 59, 59, 999));
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) throw new BadRequestException('El rango de fechas no es válido.');
    const orders = await this.prisma.restaurantOrder.findMany({ where: { branchId, assignedWaiterId: { not: null }, closedAt: { gte: start, lte: end }, invoiceId: { not: null } }, select: { assignedWaiterId: true, invoiceId: true, guestCount: true } });
    const invoices = await this.prisma.invoice.findMany({ where: { id: { in: orders.flatMap((order) => order.invoiceId ? [order.invoiceId] : []) }, status: { in: ['PAID', 'PARTIALLY_RETURNED', 'FULLY_RETURNED'] } }, select: { id: true, total: true, tipAmount: true, tipWaiterId: true } });
    const invoiceMap = new Map(invoices.map((invoice) => [invoice.id, invoice]));
    const staff = await this.serviceStaff(user, branchId);
    return staff.map((waiter) => {
      const waiterOrders = orders.filter((order) => order.assignedWaiterId === waiter.id);
      const tips = invoices.filter((invoice) => invoice.tipWaiterId === waiter.id).reduce((sum, invoice) => sum + Number(invoice.tipAmount), 0);
      return { waiter: { id: waiter.id, name: `${waiter.firstName} ${waiter.lastName}` }, tables: waiterOrders.length, guests: waiterOrders.reduce((sum, order) => sum + order.guestCount, 0), sales: waiterOrders.reduce((sum, order) => sum + Number(order.invoiceId ? invoiceMap.get(order.invoiceId)?.total ?? 0 : 0), 0), tips };
    }).filter((row) => row.tables > 0 || row.tips > 0);
  }

  async reservations(user: AuthenticatedUser, branchId: string, date?: string) {
    await this.assertBranch(user, branchId);
    const selected = date ? new Date(`${date}T00:00:00`) : new Date();
    if (Number.isNaN(selected.getTime())) throw new BadRequestException('La fecha no es válida.');
    const start = new Date(selected); start.setHours(0, 0, 0, 0);
    const end = new Date(selected); end.setHours(23, 59, 59, 999);
    return this.prisma.restaurantReservation.findMany({ where: { branchId, reservedAt: { gte: start, lte: end } }, include: { table: { select: { id: true, name: true, capacity: true, floorPlan: { select: { name: true } } } } }, orderBy: { reservedAt: 'asc' } });
  }

  async createReservation(user: AuthenticatedUser, dto: CreateReservationDto) {
    await this.assertBranch(user, dto.branchId);
    const reservedAt = new Date(dto.reservedAt);
    if (Number.isNaN(reservedAt.getTime())) throw new BadRequestException('La fecha y hora no son válidas.');
    if (reservedAt.getTime() < Date.now() - 60000) throw new BadRequestException('La reserva no puede quedar en el pasado.');
    const durationMinutes = dto.durationMinutes ?? 90;
    if (dto.tableId) {
      const table = await this.prisma.restaurantTable.findFirst({ where: { id: dto.tableId, active: true, floorPlan: { branchId: dto.branchId, active: true } } });
      if (!table) throw new BadRequestException('La mesa seleccionada no está disponible en esta sucursal.');
      if (table.capacity < dto.partySize) throw new BadRequestException(`La mesa admite ${table.capacity} personas.`);
      const end = new Date(reservedAt.getTime() + durationMinutes * 60000);
      const conflict = await this.prisma.restaurantReservation.findFirst({ where: { tableId: dto.tableId, status: { in: ['PENDING', 'CONFIRMED', 'SEATED'] }, reservedAt: { lt: end, gte: new Date(reservedAt.getTime() - 12 * 60 * 60000) } } });
      if (conflict && new Date(conflict.reservedAt).getTime() + conflict.durationMinutes * 60000 > reservedAt.getTime()) throw new ConflictException('La mesa ya tiene una reserva que coincide con ese horario.');
    }
    const reservation = await this.prisma.restaurantReservation.create({ data: { branchId: dto.branchId, tableId: dto.tableId, createdById: user.id, customerName: dto.customerName.trim(), phone: dto.phone.trim(), partySize: dto.partySize, reservedAt, durationMinutes, notes: dto.notes?.trim() || null } });
    await this.prisma.auditLog.create({ data: { businessId: user.businessId, userId: user.id, action: 'RESTAURANT_RESERVATION_CREATED', entityType: 'RestaurantReservation', entityId: reservation.id, after: JSON.parse(JSON.stringify(reservation)) as Prisma.InputJsonValue } });
    return reservation;
  }

  async updateReservationStatus(user: AuthenticatedUser, reservationId: string, dto: UpdateReservationStatusDto) {
    const reservation = await this.prisma.restaurantReservation.findFirst({ where: { id: reservationId, branch: { businessId: user.businessId } } });
    if (!reservation) throw new NotFoundException('Reserva no encontrada.');
    await this.assertBranch(user, reservation.branchId);
    const transitions: Record<string, string[]> = { PENDING: ['CONFIRMED', 'CANCELLED', 'NO_SHOW'], CONFIRMED: ['SEATED', 'CANCELLED', 'NO_SHOW'], SEATED: ['COMPLETED', 'CANCELLED'], COMPLETED: [], CANCELLED: [], NO_SHOW: [] };
    if (!transitions[reservation.status].includes(dto.status)) throw new ConflictException(`No se puede cambiar una reserva ${reservation.status} a ${dto.status}.`);
    const updated = await this.prisma.restaurantReservation.update({ where: { id: reservationId }, data: { status: dto.status } });
    await this.prisma.auditLog.create({ data: { businessId: user.businessId, userId: user.id, action: 'RESTAURANT_RESERVATION_STATUS_UPDATED', entityType: 'RestaurantReservation', entityId: reservationId, before: JSON.parse(JSON.stringify(reservation)) as Prisma.InputJsonValue, after: JSON.parse(JSON.stringify(updated)) as Prisma.InputJsonValue } });
    return updated;
  }

  async openOrder(user: AuthenticatedUser, tableId: string, dto: OpenOrderDto) {
    const table = await this.prisma.restaurantTable.findFirst({ where: { id: tableId, active: true, floorPlan: { active: true, branch: { businessId: user.businessId } } }, include: { floorPlan: true } });
    if (!table) throw new NotFoundException('Mesa no disponible.');
    await this.assertBranch(user, table.floorPlan.branchId);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.restaurantOrder.findFirst({ where: { tableId, status: 'OPEN' } });
      if (existing) throw new ConflictException('La mesa ya tiene una comanda abierta.');
      const order = await tx.restaurantOrder.create({ data: { branchId: table.floorPlan.branchId, tableId, createdById: user.id, assignedWaiterId: user.id, guestCount: dto.guestCount ?? 1, notes: dto.notes?.trim() || null, data: { items: [] } } });
      await tx.restaurantTable.update({ where: { id: tableId }, data: { status: 'OCCUPIED' } });
      return order;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async openOffPremiseOrder(user: AuthenticatedUser, dto: OpenOffPremiseOrderDto) {
    await this.assertBranch(user, dto.branchId);
    if (dto.serviceType === 'DELIVERY' && !dto.deliveryAddress?.trim()) throw new BadRequestException('Ingrese la dirección de entrega.');
    const promisedAt = dto.promisedAt ? new Date(dto.promisedAt) : null;
    if (promisedAt && (Number.isNaN(promisedAt.getTime()) || promisedAt.getTime() < Date.now() - 60000)) throw new BadRequestException('La hora prometida no es válida.');
    const order = await this.prisma.restaurantOrder.create({ data: { branchId: dto.branchId, serviceType: dto.serviceType, createdById: user.id, assignedWaiterId: user.id, customerName: dto.customerName.trim(), customerPhone: dto.customerPhone.trim(), deliveryAddress: dto.serviceType === 'DELIVERY' ? dto.deliveryAddress?.trim() : null, deliveryFee: dto.serviceType === 'DELIVERY' ? (dto.deliveryFee ?? 0) : 0, deliveryStatus: dto.serviceType === 'DELIVERY' ? 'PENDING' : null, promisedAt, notes: dto.notes?.trim() || null, data: { items: [] } }, include: { assignedWaiter: { select: { id: true, firstName: true, lastName: true } }, driver: { select: { id: true, firstName: true, lastName: true } }, branch: { select: { id: true, name: true } }, table: { include: { floorPlan: true } }, kitchenTickets: true } });
    await this.prisma.auditLog.create({ data: { businessId: user.businessId, userId: user.id, action: 'OFF_PREMISE_ORDER_OPENED', entityType: 'RestaurantOrder', entityId: order.id, after: JSON.parse(JSON.stringify(order)) as Prisma.InputJsonValue } });
    return order;
  }

  async updateDelivery(user: AuthenticatedUser, orderId: string, dto: UpdateDeliveryDto) {
    const order = await this.prisma.restaurantOrder.findFirst({ where: { id: orderId, serviceType: 'DELIVERY', status: { in: ['OPEN', 'PAID'] }, branch: { businessId: user.businessId } } });
    if (!order) throw new NotFoundException('Pedido delivery activo no encontrado.');
    await this.assertBranch(user, order.branchId);
    const deliveryOnly = !user.permissions.includes('restaurant.orders.manage');
    if (deliveryOnly && (order.driverId !== user.id || dto.driverId)) throw new ForbiddenException('Sólo puede actualizar entregas asignadas a su usuario.');
    if (dto.driverId) {
      const driver = await this.prisma.user.findFirst({ where: { id: dto.driverId, businessId: user.businessId, status: 'ACTIVE', branches: { some: { branchId: order.branchId } } }, select: { id: true } });
      if (!driver) throw new BadRequestException('El repartidor no está activo en esta sucursal.');
    }
    const current = order.deliveryStatus ?? 'PENDING';
    if (dto.status) {
      const transitions: Record<string, string[]> = { PENDING: ['PREPARING', 'CANCELLED'], PREPARING: ['READY', 'CANCELLED'], READY: ['DISPATCHED', 'CANCELLED'], DISPATCHED: ['DELIVERED'], DELIVERED: [], CANCELLED: [] };
      if (!transitions[current].includes(dto.status)) throw new ConflictException(`No se puede cambiar un delivery ${current} a ${dto.status}.`);
      if (dto.status === 'DISPATCHED' && !(dto.driverId ?? order.driverId)) throw new BadRequestException('Asigne un repartidor antes de despachar.');
    }
    const updated = await this.prisma.restaurantOrder.update({ where: { id: orderId }, data: { ...(dto.driverId ? { driverId: dto.driverId } : {}), ...(dto.status ? { deliveryStatus: dto.status, ...(dto.status === 'DISPATCHED' ? { dispatchedAt: new Date() } : {}), ...(dto.status === 'DELIVERED' ? { deliveredAt: new Date() } : {}) } : {}) }, include: { driver: { select: { id: true, firstName: true, lastName: true } }, assignedWaiter: { select: { id: true, firstName: true, lastName: true } }, branch: { select: { id: true, name: true } }, table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true }, orderBy: { number: 'asc' } } } });
    await this.prisma.auditLog.create({ data: { businessId: user.businessId, userId: user.id, action: 'DELIVERY_UPDATED', entityType: 'RestaurantOrder', entityId: orderId, before: JSON.parse(JSON.stringify(order)) as Prisma.InputJsonValue, after: JSON.parse(JSON.stringify(updated)) as Prisma.InputJsonValue } });
    return updated;
  }

  async updateOrder(user: AuthenticatedUser, orderId: string, dto: UpdateOrderDto) {
    const order = await this.prisma.restaurantOrder.findFirst({ where: { id: orderId, status: 'OPEN', branch: { businessId: user.businessId } }, include: { table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true } } } });
    if (!order) throw new NotFoundException('Comanda abierta no encontrada.');
    await this.assertBranch(user, order.branchId);
    const requestedItems = (dto.data as { items?: Array<{ lineId?: string; productId?: string; quantity?: number }> }).items ?? [];
    const requestedProducts = await this.prisma.product.findMany({
      where: { id: { in: requestedItems.flatMap((item) => item.productId ? [item.productId] : []) }, businessId: user.businessId },
      select: { id: true, name: true, allowFractionalSale: true },
    });
    const requestedProductMap = new Map(requestedProducts.map((product) => [product.id, product]));
    for (const item of requestedItems) {
      const product = item.productId ? requestedProductMap.get(item.productId) : undefined;
      if (product && !product.allowFractionalSale && !Number.isInteger(Number(item.quantity))) {
        throw new BadRequestException(`${product.name} solo se vende en cantidades enteras.`);
      }
    }
    const requestedQuantities = new Map(requestedItems.map((item) => [item.lineId ?? item.productId, Number(item.quantity ?? 0)]));
    const sentQuantities = new Map<string, number>();
    for (const ticket of order.kitchenTickets) for (const item of ticket.items) if (item.status !== 'CANCELLED') { const key = item.orderLineId ?? item.productId; sentQuantities.set(key, (sentQuantities.get(key) ?? 0) + Number(item.quantity)); }
    const settled = order.settledData as { quantities?: Record<string, number> };
    for (const [lineId, sentQuantity] of sentQuantities) {
      const unsettledSent = Math.max(0, sentQuantity - Number(settled.quantities?.[lineId] ?? 0));
      if ((requestedQuantities.get(lineId) ?? 0) < unsettledSent) throw new ConflictException('No puede eliminar ni reducir productos que ya fueron enviados a cocina.');
    }
    return this.prisma.restaurantOrder.update({ where: { id: orderId }, data: { data: dto.data as Prisma.InputJsonValue, ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}) } });
  }

  async assignWaiter(user: AuthenticatedUser, orderId: string, dto: AssignWaiterDto) {
    const order = await this.prisma.restaurantOrder.findFirst({ where: { id: orderId, status: 'OPEN', branch: { businessId: user.businessId } }, include: { table: { include: { floorPlan: true } } } });
    if (!order) throw new NotFoundException('Comanda abierta no encontrada.');
    await this.assertBranch(user, order.branchId);
    const waiter = await this.prisma.user.findFirst({ where: { id: dto.waiterId, businessId: user.businessId, status: 'ACTIVE', branches: { some: { branchId: order.branchId } } } });
    if (!waiter) throw new BadRequestException('El mesero no está activo en esta sucursal.');
    return this.prisma.restaurantOrder.update({ where: { id: orderId }, data: { assignedWaiterId: waiter.id }, include: { assignedWaiter: { select: { id: true, firstName: true, lastName: true } }, table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true }, orderBy: { number: 'asc' } } } });
  }

  async cancelOrder(user: AuthenticatedUser, orderId: string) {
    const order = await this.prisma.restaurantOrder.findFirst({ where: { id: orderId, status: 'OPEN', branch: { businessId: user.businessId } }, include: { table: { include: { floorPlan: true } } } });
    if (!order) throw new NotFoundException('Comanda abierta no encontrada.');
    await this.assertBranch(user, order.branchId);
    return this.prisma.$transaction(async (tx) => {
      await tx.restaurantOrder.update({ where: { id: orderId }, data: { status: 'CANCELLED', closedAt: new Date(), ...(order.serviceType === 'DELIVERY' ? { deliveryStatus: 'CANCELLED' as const } : {}) } });
      if (order.tableId) await tx.restaurantTable.update({ where: { id: order.tableId }, data: { status: 'AVAILABLE' } });
      return { ok: true };
    });
  }

  async kitchenTickets(user: AuthenticatedUser, branchId: string) {
    await this.assertBranch(user, branchId);
    return this.prisma.kitchenTicket.findMany({ where: { status: { not: 'CANCELLED' }, order: { branchId, servedAt: null, OR: [{ status: 'OPEN' }, { status: 'PAID', serviceType: 'DELIVERY', deliveryStatus: { notIn: ['DELIVERED', 'CANCELLED'] } }] } }, include: { items: { where: { status: { not: 'CANCELLED' } }, orderBy: { productName: 'asc' } }, order: { include: { branch: { select: { name: true } }, driver: { select: { id: true, firstName: true, lastName: true } }, table: { include: { floorPlan: true } } } } }, orderBy: { createdAt: 'asc' } });
  }

  async sendToKitchen(user: AuthenticatedUser, orderId: string) {
    const order = await this.prisma.restaurantOrder.findFirst({ where: { id: orderId, status: 'OPEN', branch: { businessId: user.businessId } }, include: { branch: { select: { name: true } }, table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true } } } });
    if (!order) throw new NotFoundException('Comanda abierta no encontrada.');
    await this.assertBranch(user, order.branchId);
    const data = order.data as { items?: Array<{ lineId?: string; productId: string; quantity: number; notes?: string; modifiers?: Array<{ groupName: string; optionName: string }> }> };
    const requested = data.items ?? [];
    const sent = new Map<string, number>();
    for (const ticket of order.kitchenTickets) for (const item of ticket.items) if (item.status !== 'CANCELLED') { const key = item.orderLineId ?? item.productId; sent.set(key, (sent.get(key) ?? 0) + Number(item.quantity)); }
    const settled = order.settledData as { quantities?: Record<string, number> };
    const pending = requested.map((item) => { const key = item.lineId ?? item.productId; return { ...item, quantity: Number(item.quantity) - Math.max(0, (sent.get(key) ?? 0) - Number(settled.quantities?.[key] ?? 0)) }; }).filter((item) => item.quantity > 0);
    if (!pending.length) throw new ConflictException('No hay productos nuevos para enviar a cocina.');
    const products = await this.prisma.product.findMany({ where: { id: { in: pending.map(({ productId }) => productId) }, businessId: user.businessId }, select: { id: true, name: true, requiresPreparation: true, preparationStation: true } });
    if (products.length !== pending.length) throw new ConflictException('Uno o más productos de la comanda ya no están disponibles.');
    const preparationIds = new Set(products.filter((product) => product.requiresPreparation).map((product) => product.id));
    const preparationPending = pending.filter((item) => preparationIds.has(item.productId));
    if (!preparationPending.length) throw new ConflictException('No hay productos pendientes que requieran preparaciÃ³n en cocina.');
    const names = new Map(products.map((product) => [product.id, product.name]));
    const stations = new Map(products.map((product) => [product.id, product.preparationStation]));
    return this.prisma.$transaction(async (tx) => {
      const latest = await tx.kitchenTicket.aggregate({ where: { orderId }, _max: { number: true } });
      await tx.restaurantOrder.update({ where: { id: orderId }, data: { servedAt: null, ...(order.serviceType === 'DELIVERY' && order.deliveryStatus === 'PENDING' ? { deliveryStatus: 'PREPARING' } : {}) } });
      return tx.kitchenTicket.create({ data: { orderId, number: (latest._max.number ?? 0) + 1, items: { create: preparationPending.map((item) => { const modifierText = (item.modifiers ?? []).map((modifier) => `${modifier.groupName}: ${modifier.optionName}`).join(' · '); return { orderLineId: item.lineId, productId: item.productId, productName: names.get(item.productId)!, preparationStation: stations.get(item.productId)!, quantity: item.quantity, notes: [modifierText, item.notes?.trim()].filter(Boolean).join(' — ') || null }; }) } }, include: { items: true, order: { include: { branch: { select: { name: true } }, table: { include: { floorPlan: true } } } } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async updateKitchenItem(user: AuthenticatedUser, itemId: string, dto: UpdateKitchenItemDto) {
    const item = await this.prisma.kitchenTicketItem.findFirst({ where: { id: itemId, ticket: { order: { branch: { businessId: user.businessId } } } }, include: { ticket: { include: { order: { include: { branch: { select: { name: true } }, table: { include: { floorPlan: true } } } }, items: true } } } });
    if (!item) throw new NotFoundException('Producto de cocina no encontrado.');
    await this.assertBranch(user, item.ticket.order.branchId);
    return this.prisma.$transaction(async (tx) => {
      await tx.kitchenTicketItem.update({ where: { id: itemId }, data: { status: dto.status, ...(dto.status === 'PREPARING' ? { startedAt: new Date() } : {}), ...(dto.status === 'READY' ? { readyAt: new Date() } : {}) } });
      const statuses = item.ticket.items.map((candidate) => candidate.id === itemId ? dto.status : candidate.status);
      const ticketStatus = statuses.every((status) => status === 'READY' || status === 'CANCELLED') ? 'READY' : statuses.some((status) => status === 'PREPARING' || status === 'READY') ? 'PREPARING' : 'PENDING';
      const updated = await tx.kitchenTicket.update({ where: { id: item.ticketId }, data: { status: ticketStatus, ...(ticketStatus === 'READY' ? { readyAt: new Date() } : {}) }, include: { items: true, order: { include: { branch: { select: { name: true } }, driver: { select: { id: true, firstName: true, lastName: true } }, table: { include: { floorPlan: true } } } } } });
      if (item.ticket.order.serviceType === 'DELIVERY' && ticketStatus === 'READY') {
        const pendingTickets = await tx.kitchenTicket.count({ where: { orderId: item.ticket.order.id, status: { in: ['PENDING', 'PREPARING'] } } });
        if (pendingTickets === 0) await tx.restaurantOrder.update({ where: { id: item.ticket.order.id }, data: { deliveryStatus: 'READY' } });
      }
      return updated;
    });
  }

  async markOrderServed(user: AuthenticatedUser, orderId: string) {
    const order = await this.prisma.restaurantOrder.findFirst({ where: { id: orderId, status: 'OPEN', branch: { businessId: user.businessId } }, include: { branch: { select: { name: true } }, table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true } } } });
    if (!order) throw new NotFoundException('Comanda abierta no encontrada.');
    await this.assertBranch(user, order.branchId);
    const items = order.kitchenTickets.flatMap((ticket) => ticket.items).filter((item) => item.status !== 'CANCELLED');
    if (!items.length) throw new BadRequestException('La comanda todavía no tiene productos enviados a cocina.');
    if (items.some((item) => item.status !== 'READY')) throw new ConflictException('Todos los productos deben estar listos antes de marcar la comanda como servida.');
    return this.prisma.restaurantOrder.update({ where: { id: orderId }, data: { servedAt: new Date() }, include: { table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true }, orderBy: { number: 'asc' } } } });
  }

  async cancelKitchenProduct(user: AuthenticatedUser, orderId: string, identifier: string, dto: CancelKitchenProductDto, byLine = false) {
    const order = await this.prisma.restaurantOrder.findFirst({ where: { id: orderId, status: 'OPEN', branch: { businessId: user.businessId } }, include: { branch: { select: { name: true } }, table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true } } } });
    if (!order) throw new NotFoundException('Comanda abierta no encontrada.');
    await this.assertBranch(user, order.branchId);
    const matches = (item: { productId: string; orderLineId: string | null }) => byLine ? item.orderLineId === identifier : item.productId === identifier;
    const itemIds = order.kitchenTickets.flatMap((ticket) => ticket.items).filter((item) => matches(item) && item.status !== 'CANCELLED').map(({ id }) => id);
    if (!itemIds.length) throw new NotFoundException('El producto enviado no existe en esta comanda.');
    const data = order.data as { items?: Array<{ lineId?: string; productId: string; [key: string]: unknown }>; [key: string]: unknown };
    return this.prisma.$transaction(async (tx) => {
      await tx.kitchenTicketItem.updateMany({ where: { id: { in: itemIds } }, data: { status: 'CANCELLED', cancelledAt: new Date(), cancelledById: user.id, cancellationReason: dto.reason.trim() } });
      for (const ticket of order.kitchenTickets) {
        const statuses = ticket.items.map((item) => matches(item) && item.status !== 'CANCELLED' ? 'CANCELLED' : item.status);
        const status = statuses.every((value) => value === 'CANCELLED') ? 'CANCELLED' : statuses.every((value) => value === 'READY' || value === 'CANCELLED') ? 'READY' : statuses.some((value) => value === 'PREPARING' || value === 'READY') ? 'PREPARING' : 'PENDING';
        await tx.kitchenTicket.update({ where: { id: ticket.id }, data: { status } });
      }
      const updatedData = { ...data, items: (data.items ?? []).filter((item) => byLine ? item.lineId !== identifier : item.productId !== identifier) } as Prisma.InputJsonValue;
      return tx.restaurantOrder.update({ where: { id: orderId }, data: { data: updatedData, servedAt: null }, include: { table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true }, orderBy: { number: 'asc' } } } });
    });
  }

  async transferOrder(user: AuthenticatedUser, orderId: string, dto: TransferOrderDto) {
    const order = await this.prisma.restaurantOrder.findFirst({ where: { id: orderId, status: 'OPEN', table: { floorPlan: { branch: { businessId: user.businessId } } } }, include: { table: { include: { floorPlan: true } } } });
    if (!order) throw new NotFoundException('Comanda abierta no encontrada.');
    if (!order.table || !order.tableId) throw new ConflictException('Los pedidos externos no se trasladan a una mesa desde esta opción.');
    await this.assertBranch(user, order.table.floorPlan.branchId);
    const target = await this.prisma.restaurantTable.findFirst({ where: { id: dto.tableId, active: true, status: 'AVAILABLE', floorPlan: { active: true, branchId: order.table.floorPlan.branchId } }, include: { floorPlan: true } });
    if (!target) throw new ConflictException('La mesa de destino no está disponible en esta sucursal.');
    if (target.id === order.tableId) throw new ConflictException('Seleccione una mesa diferente.');
    return this.prisma.$transaction(async (tx) => {
      if (await tx.restaurantOrder.findFirst({ where: { tableId: target.id, status: 'OPEN' }, select: { id: true } })) throw new ConflictException('La mesa de destino ya tiene una comanda abierta.');
      const moved = await tx.restaurantOrder.update({ where: { id: orderId }, data: { tableId: target.id }, include: { table: { include: { floorPlan: true } } } });
      await tx.restaurantTable.update({ where: { id: order.tableId! }, data: { status: 'AVAILABLE' } });
      await tx.restaurantTable.update({ where: { id: target.id }, data: { status: 'OCCUPIED' } });
      return moved;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async moveOrderItems(user: AuthenticatedUser, orderId: string, dto: MoveOrderItemsDto) {
    if (new Set(dto.items.map((item) => item.lineId ?? item.productId)).size !== dto.items.length) throw new BadRequestException('No repita líneas en el traslado.');
    const source = await this.prisma.restaurantOrder.findFirst({ where: { id: orderId, status: 'OPEN', table: { floorPlan: { branch: { businessId: user.businessId } } } }, include: { table: { include: { floorPlan: true } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, include: { items: true } } } });
    if (!source) throw new NotFoundException('Comanda abierta no encontrada.');
    if (!source.table || !source.tableId) throw new ConflictException('Los pedidos externos no se pueden unir o trasladar a mesas.');
    await this.assertBranch(user, source.table.floorPlan.branchId);
    if (source.tableId === dto.targetTableId) throw new ConflictException('Seleccione una mesa diferente.');
    const sourceData = source.data as { items?: Array<{ lineId?: string; productId: string; quantity: number; [key: string]: unknown }>; [key: string]: unknown };
    const sourceLines = sourceData.items ?? [];
    const requested = new Map(dto.items.map((item) => [item.lineId ?? item.productId, item.quantity]));
    for (const item of dto.items) {
      const available = Number(sourceLines.find((line) => (line.lineId ?? line.productId) === (item.lineId ?? item.productId))?.quantity ?? 0);
      if (item.quantity > available) throw new BadRequestException('La cantidad a trasladar supera lo pendiente en la comanda.');
    }
    const settled = source.settledData as { quantities?: Record<string, number> };
    if (Object.values(settled.quantities ?? {}).some((quantity) => Number(quantity) > 0)) throw new ConflictException('No se pueden trasladar productos después de iniciar pagos parciales.');
    const targetTable = await this.prisma.restaurantTable.findFirst({ where: { id: dto.targetTableId, active: true, floorPlan: { active: true, branchId: source.table.floorPlan.branchId } }, include: { floorPlan: true } });
    if (!targetTable) throw new NotFoundException('Mesa de destino no disponible.');

    return this.prisma.$transaction(async (tx) => {
      let target = await tx.restaurantOrder.findFirst({ where: { tableId: targetTable.id, status: 'OPEN' }, include: { table: { include: { floorPlan: true } } } });
      if (!target) {
        if (targetTable.status !== 'AVAILABLE') throw new ConflictException('La mesa de destino no está disponible.');
        target = await tx.restaurantOrder.create({ data: { branchId: source.branchId, tableId: targetTable.id, createdById: user.id, assignedWaiterId: source.assignedWaiterId, guestCount: source.guestCount, data: { items: [] } }, include: { table: { include: { floorPlan: true } } } });
        await tx.restaurantTable.update({ where: { id: targetTable.id }, data: { status: 'OCCUPIED' } });
      }
      if (!target) throw new ConflictException('No se pudo abrir la comanda de destino.');
      const targetData = target.data as { items?: Array<{ productId: string; quantity: number; [key: string]: unknown }>; [key: string]: unknown };
      const targetLines = [...(targetData.items ?? [])];
      for (const moved of dto.items) {
        const sourceLine = sourceLines.find((line) => (line.lineId ?? line.productId) === (moved.lineId ?? moved.productId))!;
        const targetIndex = targetLines.findIndex((line) => (line.lineId ?? line.productId) === (moved.lineId ?? moved.productId));
        if (targetIndex >= 0) targetLines[targetIndex] = { ...targetLines[targetIndex], quantity: Number(targetLines[targetIndex].quantity) + moved.quantity };
        else targetLines.push({ ...sourceLine, quantity: moved.quantity });
      }
      const remainingLines = sourceLines.map((line) => ({ ...line, quantity: Number(line.quantity) - (requested.get(line.lineId ?? line.productId) ?? 0) })).filter((line) => line.quantity > 0);
      await tx.restaurantOrder.update({ where: { id: target.id }, data: { data: { ...targetData, items: targetLines } as Prisma.InputJsonValue, servedAt: null } });
      await tx.restaurantOrder.update({ where: { id: source.id }, data: remainingLines.length ? { data: { ...sourceData, items: remainingLines } as Prisma.InputJsonValue } : { data: { ...sourceData, items: [] } as Prisma.InputJsonValue, status: 'CANCELLED', closedAt: new Date() } });
      if (!remainingLines.length) await tx.restaurantTable.update({ where: { id: source.tableId! }, data: { status: 'AVAILABLE' } });

      const movableKitchenItems = source.kitchenTickets.flatMap((ticket) => ticket.items.map((item) => ({ ...item, sourceTicketId: ticket.id }))).filter((item) => item.status !== 'CANCELLED' && requested.has(item.orderLineId ?? item.productId));
      if (movableKitchenItems.length) {
        const latest = await tx.kitchenTicket.aggregate({ where: { orderId: target.id }, _max: { number: true } });
        const targetTicket = await tx.kitchenTicket.create({ data: { orderId: target.id, number: (latest._max.number ?? 0) + 1 } });
        const leftToMove = new Map(requested);
        for (const item of movableKitchenItems) {
          const key = item.orderLineId ?? item.productId;
          const quantity = Math.min(Number(item.quantity), leftToMove.get(key) ?? 0);
          if (quantity <= 0) continue;
          if (quantity === Number(item.quantity)) await tx.kitchenTicketItem.update({ where: { id: item.id }, data: { ticketId: targetTicket.id } });
          else {
            await tx.kitchenTicketItem.update({ where: { id: item.id }, data: { quantity: Number(item.quantity) - quantity } });
            await tx.kitchenTicketItem.create({ data: { ticketId: targetTicket.id, orderLineId: item.orderLineId, productId: item.productId, productName: item.productName, preparationStation: item.preparationStation, quantity, notes: item.notes, status: item.status, startedAt: item.startedAt, readyAt: item.readyAt } });
          }
          leftToMove.set(key, (leftToMove.get(key) ?? 0) - quantity);
        }
        const targetStatuses = await tx.kitchenTicketItem.findMany({ where: { ticketId: targetTicket.id }, select: { status: true } });
        const targetStatus = targetStatuses.every(({ status }) => status === 'READY') ? 'READY' : targetStatuses.some(({ status }) => status === 'PREPARING' || status === 'READY') ? 'PREPARING' : 'PENDING';
        await tx.kitchenTicket.update({ where: { id: targetTicket.id }, data: { status: targetStatus } });
        for (const ticket of source.kitchenTickets) {
          const statuses = await tx.kitchenTicketItem.findMany({ where: { ticketId: ticket.id }, select: { status: true } });
          const status = !statuses.length ? 'CANCELLED' : statuses.every(({ status }) => status === 'READY' || status === 'CANCELLED') ? 'READY' : statuses.some(({ status }) => status === 'PREPARING' || status === 'READY') ? 'PREPARING' : 'PENDING';
          await tx.kitchenTicket.update({ where: { id: ticket.id }, data: { status } });
        }
      }
      await tx.auditLog.create({ data: { businessId: user.businessId, userId: user.id, action: remainingLines.length ? 'RESTAURANT_ORDER_ITEMS_MOVED' : 'RESTAURANT_ORDERS_MERGED', entityType: 'RestaurantOrder', entityId: source.id, after: JSON.parse(JSON.stringify({ targetOrderId: target.id, targetTableId: targetTable.id, items: dto.items })) as Prisma.InputJsonValue } });
      return { sourceOrderId: source.id, targetOrderId: target.id, sourceClosed: remainingLines.length === 0 };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async restaurantReports(user: AuthenticatedUser, branchId: string, from?: string, to?: string) {
    await this.assertBranch(user, branchId);
    const start = from ? new Date(`${from}T00:00:00`) : new Date(new Date().setDate(new Date().getDate() - 29)); start.setHours(0, 0, 0, 0);
    const end = to ? new Date(`${to}T23:59:59.999`) : new Date();
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) throw new BadRequestException('El rango de fechas no es válido.');
    const [orders, business] = await Promise.all([
      this.prisma.restaurantOrder.findMany({ where: { branchId, openedAt: { gte: start, lte: end } }, include: { table: { include: { floorPlan: true } }, assignedWaiter: { select: { id: true, firstName: true, lastName: true } }, driver: { select: { id: true, firstName: true, lastName: true } }, invoices: { where: { status: { in: ['PAID', 'PARTIALLY_RETURNED', 'FULLY_RETURNED'] } }, include: { items: { include: { product: { select: { id: true, name: true } } } } } }, kitchenTickets: { where: { status: { not: 'CANCELLED' } }, select: { createdAt: true, readyAt: true } } } }),
      this.prisma.business.findUniqueOrThrow({ where: { id: user.businessId }, select: { defaultCurrency: true, exchangeRate: true } }),
    ]);
    const money = (value: number) => Math.round(value * 100) / 100;
    const normalize = (value: number, currency: string, rate: number) => currency === business.defaultCurrency ? value : business.defaultCurrency === 'NIO' ? value * rate : value / rate;
    const serviceMap = new Map<string, { orders: number; sales: number }>(); const waiterMap = new Map<string, { name: string; orders: number; sales: number; tips: number }>(); const productMap = new Map<string, { name: string; quantity: number; sales: number }>();
    const preparationMinutes: number[] = []; const deliveryMinutes: number[] = [];
    for (const order of orders) {
      const sales = order.invoices.reduce((sum, invoice) => sum + normalize(Number(invoice.total), invoice.currency, Number(invoice.exchangeRate)), 0);
      const service = serviceMap.get(order.serviceType) ?? { orders: 0, sales: 0 }; service.orders += 1; service.sales = money(service.sales + sales); serviceMap.set(order.serviceType, service);
      if (order.assignedWaiter) { const current = waiterMap.get(order.assignedWaiter.id) ?? { name: `${order.assignedWaiter.firstName} ${order.assignedWaiter.lastName}`, orders: 0, sales: 0, tips: 0 }; current.orders += 1; current.sales = money(current.sales + sales); current.tips = money(current.tips + order.invoices.reduce((sum, invoice) => sum + normalize(Number(invoice.tipAmount), invoice.currency, Number(invoice.exchangeRate)), 0)); waiterMap.set(order.assignedWaiter.id, current); }
      for (const invoice of order.invoices) for (const item of invoice.items) { const current = productMap.get(item.product.id) ?? { name: item.product.name, quantity: 0, sales: 0 }; current.quantity += Number(item.quantity); current.sales = money(current.sales + normalize(Number(item.lineTotal), invoice.currency, Number(invoice.exchangeRate))); productMap.set(item.product.id, current); }
      for (const ticket of order.kitchenTickets) if (ticket.readyAt) preparationMinutes.push((ticket.readyAt.getTime() - ticket.createdAt.getTime()) / 60000);
      if (order.dispatchedAt && order.deliveredAt) deliveryMinutes.push((order.deliveredAt.getTime() - order.dispatchedAt.getTime()) / 60000);
    }
    const average = (values: number[]) => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
    return { currency: business.defaultCurrency, range: { from: start.toISOString(), to: end.toISOString() }, summary: { orders: orders.length, sales: money([...serviceMap.values()].reduce((sum, item) => sum + item.sales, 0)), averagePreparationMinutes: average(preparationMinutes), averageDeliveryMinutes: average(deliveryMinutes), delayedDeliveries: orders.filter((order) => order.serviceType === 'DELIVERY' && order.promisedAt && order.promisedAt < new Date() && !['DELIVERED', 'CANCELLED'].includes(order.deliveryStatus ?? '')).length }, byService: [...serviceMap].map(([serviceType, value]) => ({ serviceType, ...value })), waiters: [...waiterMap.values()].sort((a, b) => b.sales - a.sales), topProducts: [...productMap.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 10), deliveries: { total: orders.filter((order) => order.serviceType === 'DELIVERY').length, delivered: orders.filter((order) => order.deliveryStatus === 'DELIVERED').length, dispatched: orders.filter((order) => order.deliveryStatus === 'DISPATCHED').length } };
  }
}
