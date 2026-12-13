import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Permissions, PermissionsAny } from '../auth/decorators/permissions.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { AuthenticatedUser } from '../auth/auth.types';
import { CreateFloorPlanDto } from './floor-plans/dto/create-floor-plan.dto';
import { UpdateFloorPlanDto } from './floor-plans/dto/update-floor-plan.dto';
import { RestaurantService } from './restaurant.service';
import { CreateTableDto } from './tables/dto/create-table.dto';
import { UpdateTableDto } from './tables/dto/update-table.dto';
import { OpenOrderDto } from './tables/dto/open-order.dto';
import { UpdateOrderDto } from './tables/dto/update-order.dto';
import { UpdateKitchenItemDto } from './tables/dto/update-kitchen-item.dto';
import { TransferOrderDto } from './tables/dto/transfer-order.dto';
import { CancelKitchenProductDto } from './tables/dto/cancel-kitchen-product.dto';
import { MoveOrderItemsDto } from './tables/dto/move-order-items.dto';
import { AssignWaiterDto } from './tables/dto/assign-waiter.dto';
import { CreateReservationDto } from './tables/dto/create-reservation.dto';
import { UpdateReservationStatusDto } from './tables/dto/update-reservation-status.dto';
import { OpenOffPremiseOrderDto } from './tables/dto/open-off-premise-order.dto';
import { UpdateDeliveryDto } from './tables/dto/update-delivery.dto';

@Controller('restaurant') @UseGuards(JwtAuthGuard, PermissionsGuard)
export class RestaurantController {
  constructor(private readonly restaurant: RestaurantService) {}
  @Get('floor-plans') @Permissions('restaurant.read') floorPlans(@CurrentUser() user: AuthenticatedUser, @Query('branchId') branchId: string) { return this.restaurant.floorPlans(user, branchId); }
  @Post('branches/:branchId/floor-plans') @Permissions('restaurant.manage') createFloorPlan(@CurrentUser() user: AuthenticatedUser, @Param('branchId') branchId: string, @Body() dto: CreateFloorPlanDto) { return this.restaurant.createFloorPlan(user, branchId, dto); }
  @Patch('floor-plans/:floorPlanId') @Permissions('restaurant.manage') updateFloorPlan(@CurrentUser() user: AuthenticatedUser, @Param('floorPlanId') floorPlanId: string, @Body() dto: UpdateFloorPlanDto) { return this.restaurant.updateFloorPlan(user, floorPlanId, dto); }
  @Post('floor-plans/:floorPlanId/tables') @Permissions('restaurant.manage') createTable(@CurrentUser() user: AuthenticatedUser, @Param('floorPlanId') floorPlanId: string, @Body() dto: CreateTableDto) { return this.restaurant.createTable(user, floorPlanId, dto); }
  @Patch('tables/:tableId') @Permissions('restaurant.manage') updateTable(@CurrentUser() user: AuthenticatedUser, @Param('tableId') tableId: string, @Body() dto: UpdateTableDto) { return this.restaurant.updateTable(user, tableId, dto); }
  @Get('orders') @PermissionsAny('restaurant.orders.read', 'restaurant.orders.manage', 'restaurant.delivery.read') orders(@CurrentUser() user: AuthenticatedUser, @Query('branchId') branchId: string) { return this.restaurant.openOrders(user, branchId); }
  @Get('staff') @PermissionsAny('restaurant.orders.read', 'restaurant.orders.manage') staff(@CurrentUser() user: AuthenticatedUser, @Query('branchId') branchId: string) { return this.restaurant.serviceStaff(user, branchId); }
  @Get('waiter-summary') @PermissionsAny('restaurant.orders.read', 'reports.sensitive.read') waiterSummary(@CurrentUser() user: AuthenticatedUser, @Query('branchId') branchId: string, @Query('from') from?: string, @Query('to') to?: string) { return this.restaurant.waiterSummary(user, branchId, from, to); }
  @Get('reports') @PermissionsAny('reports.read', 'reports.sensitive.read') reports(@CurrentUser() user: AuthenticatedUser, @Query('branchId') branchId: string, @Query('from') from?: string, @Query('to') to?: string) { return this.restaurant.restaurantReports(user, branchId, from, to); }
  @Get('reservations') @PermissionsAny('restaurant.orders.read', 'restaurant.orders.manage') reservations(@CurrentUser() user: AuthenticatedUser, @Query('branchId') branchId: string, @Query('date') date?: string) { return this.restaurant.reservations(user, branchId, date); }
  @Post('reservations') @Permissions('restaurant.orders.manage') createReservation(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReservationDto) { return this.restaurant.createReservation(user, dto); }
  @Patch('reservations/:reservationId/status') @Permissions('restaurant.orders.manage') updateReservationStatus(@CurrentUser() user: AuthenticatedUser, @Param('reservationId') reservationId: string, @Body() dto: UpdateReservationStatusDto) { return this.restaurant.updateReservationStatus(user, reservationId, dto); }
  @Post('tables/:tableId/orders') @Permissions('restaurant.orders.manage') openOrder(@CurrentUser() user: AuthenticatedUser, @Param('tableId') tableId: string, @Body() dto: OpenOrderDto) { return this.restaurant.openOrder(user, tableId, dto); }
  @Post('orders/off-premise') @Permissions('restaurant.orders.manage') openOffPremiseOrder(@CurrentUser() user: AuthenticatedUser, @Body() dto: OpenOffPremiseOrderDto) { return this.restaurant.openOffPremiseOrder(user, dto); }
  @Patch('orders/:orderId/delivery') @PermissionsAny('restaurant.orders.manage', 'restaurant.delivery.manage') updateDelivery(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string, @Body() dto: UpdateDeliveryDto) { return this.restaurant.updateDelivery(user, orderId, dto); }
  @Patch('orders/:orderId') @Permissions('restaurant.orders.manage') updateOrder(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string, @Body() dto: UpdateOrderDto) { return this.restaurant.updateOrder(user, orderId, dto); }
  @Patch('orders/:orderId/waiter') @Permissions('restaurant.orders.manage') assignWaiter(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string, @Body() dto: AssignWaiterDto) { return this.restaurant.assignWaiter(user, orderId, dto); }
  @Post('orders/:orderId/cancel') @Permissions('restaurant.orders.manage') cancelOrder(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string) { return this.restaurant.cancelOrder(user, orderId); }
  @Get('kitchen/tickets') @PermissionsAny('restaurant.kitchen.read', 'restaurant.kitchen.manage') kitchenTickets(@CurrentUser() user: AuthenticatedUser, @Query('branchId') branchId: string) { return this.restaurant.kitchenTickets(user, branchId); }
  @Post('orders/:orderId/kitchen') @Permissions('restaurant.orders.manage') sendToKitchen(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string) { return this.restaurant.sendToKitchen(user, orderId); }
  @Patch('kitchen/items/:itemId') @Permissions('restaurant.kitchen.manage') updateKitchenItem(@CurrentUser() user: AuthenticatedUser, @Param('itemId') itemId: string, @Body() dto: UpdateKitchenItemDto) { return this.restaurant.updateKitchenItem(user, itemId, dto); }
  @Post('orders/:orderId/served') @Permissions('restaurant.orders.serve') markOrderServed(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string) { return this.restaurant.markOrderServed(user, orderId); }
  @Post('orders/:orderId/products/:productId/cancel') @Permissions('restaurant.orders.cancel_items') cancelKitchenProduct(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string, @Param('productId') productId: string, @Body() dto: CancelKitchenProductDto) { return this.restaurant.cancelKitchenProduct(user, orderId, productId, dto); }
  @Post('orders/:orderId/lines/:lineId/cancel') @Permissions('restaurant.orders.cancel_items') cancelKitchenLine(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string, @Param('lineId') lineId: string, @Body() dto: CancelKitchenProductDto) { return this.restaurant.cancelKitchenProduct(user, orderId, lineId, dto, true); }
  @Post('orders/:orderId/transfer') @Permissions('restaurant.orders.manage') transferOrder(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string, @Body() dto: TransferOrderDto) { return this.restaurant.transferOrder(user, orderId, dto); }
  @Post('orders/:orderId/move-items') @Permissions('restaurant.orders.manage') moveOrderItems(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string, @Body() dto: MoveOrderItemsDto) { return this.restaurant.moveOrderItems(user, orderId, dto); }
}
