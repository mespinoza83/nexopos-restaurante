import { Type } from 'class-transformer';
import { CardType } from '@prisma/client';
import { ArrayMinSize, IsArray, IsEnum, IsIn, IsNumber, IsOptional, IsString, IsUUID, Max, Min, MinLength, ValidateNested } from 'class-validator';

class SaleItemDto {
  @IsOptional() @IsUUID() lineId?: string;
  @IsUUID() productId!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) quantity!: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) unitPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) discountPercent?: number;
  @IsOptional() @IsString() discountReason?: string;
  @IsOptional() @IsArray() @IsUUID('4', { each: true }) modifierOptionIds?: string[];
}

class SalePaymentDto {
  @IsUUID() paymentMethodId!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsOptional() @IsUUID() bankId?: string;
  @IsOptional() @IsUUID() posTerminalId?: string;
  @IsOptional() @IsEnum(CardType) cardType?: CardType;
  @IsOptional() @IsString() reference?: string;
  @IsOptional() @IsString() notes?: string;
}

export class CreateSaleDto {
  @IsUUID() branchId!: string;
  @IsOptional() @IsIn(['NIO', 'USD']) currency?: 'NIO' | 'USD';
  @IsOptional() @IsUUID() idempotencyKey?: string;
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsUUID() orderId?: string;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) tipAmount?: number;
  @IsOptional() @IsUUID() tipWaiterId?: string;
  @IsOptional() @IsUUID() tipPaymentMethodId?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => SaleItemDto) items!: SaleItemDto[];
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) discountPercent?: number;
  @IsOptional() @IsString() discountReason?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => SalePaymentDto) payments!: SalePaymentDto[];
}
