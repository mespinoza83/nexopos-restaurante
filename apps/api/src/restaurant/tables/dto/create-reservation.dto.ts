import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateReservationDto {
  @IsUUID() branchId!: string;
  @IsOptional() @IsUUID() tableId?: string;
  @IsString() @MinLength(2) @MaxLength(120) customerName!: string;
  @IsString() @MinLength(7) @MaxLength(30) phone!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) partySize!: number;
  @IsDateString() reservedAt!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(15) @Max(720) durationMinutes?: number;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}
