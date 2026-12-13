import { ConflictException, ForbiddenException } from '@nestjs/common';
import { AuthenticatedUser } from '../auth/auth.types';
import { RestaurantService } from './restaurant.service';

describe('RestaurantService', () => {
  const prisma = {
    branch: { findFirst: jest.fn() },
    floorPlan: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    restaurantTable: { count: jest.fn(), create: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
  };
  const user: AuthenticatedUser = {
    id: 'user-id', businessId: 'business-id', email: 'admin@example.test', firstName: 'Admin', lastName: 'Test',
    roles: ['ADMIN'], permissions: ['restaurant.read', 'restaurant.manage'],
    branches: [{ id: 'branch-id', code: 'MAIN', name: 'Principal' }],
  };

  beforeEach(() => jest.clearAllMocks());

  it('rejects access to a branch not assigned to the user', async () => {
    const service = new RestaurantService(prisma as never);
    await expect(service.floorPlans(user, 'other-branch')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.branch.findFirst).not.toHaveBeenCalled();
  });

  it('normalizes a table code when creating it', async () => {
    prisma.floorPlan.findFirst.mockResolvedValue({ id: 'floor-id', branchId: 'branch-id' });
    prisma.branch.findFirst.mockResolvedValue({ id: 'branch-id' });
    prisma.restaurantTable.create.mockResolvedValue({ id: 'table-id' });
    const service = new RestaurantService(prisma as never);

    await service.createTable(user, 'floor-id', { code: ' m-01 ', name: ' Mesa 1 ', capacity: 4 });

    expect(prisma.restaurantTable.create).toHaveBeenCalledWith({ data: expect.objectContaining({ floorPlanId: 'floor-id', code: 'M-01', name: 'Mesa 1', capacity: 4 }) });
  });

  it('prevents disabling a floor plan with occupied tables', async () => {
    prisma.floorPlan.findFirst.mockResolvedValue({ id: 'floor-id', branchId: 'branch-id' });
    prisma.branch.findFirst.mockResolvedValue({ id: 'branch-id' });
    prisma.restaurantTable.count.mockResolvedValue(1);
    const service = new RestaurantService(prisma as never);

    await expect(service.updateFloorPlan(user, 'floor-id', { active: false })).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.floorPlan.update).not.toHaveBeenCalled();
  });
});
