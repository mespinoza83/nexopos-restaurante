import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';

export enum OffPremiseServiceType { TAKEAWAY = 'TAKEAWAY', DELIVERY = 'DELIVERY' }

export class OpenOffPremiseOrderDto {
  @IsUUID() branchId!: string;
  @IsEnum(OffPremiseServiceType) serviceType!: OffPremiseServiceType;
  @IsString() @MinLength(2) @MaxLength(120) customerName!: string;
  @IsString() @MinLength(7) @MaxLength(30) customerPhone!: string;
  @IsOptional() @IsString() @MaxLength(300) deliveryAddress?: string;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) deliveryFee?: number;
  @IsOptional() @IsDateString() promisedAt?: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}
