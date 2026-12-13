import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RestaurantController } from './restaurant.controller';
import { RestaurantService } from './restaurant.service';
@Module({ imports: [AuthModule], controllers: [RestaurantController], providers: [RestaurantService, JwtAuthGuard, PermissionsGuard] })
export class RestaurantModule {}
