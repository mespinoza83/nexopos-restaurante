import { DeliveryStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';

export class UpdateDeliveryDto {
  @IsOptional() @IsUUID() driverId?: string;
  @IsOptional() @IsEnum(DeliveryStatus) status?: DeliveryStatus;
}
