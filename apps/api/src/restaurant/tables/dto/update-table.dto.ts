import { RestaurantTableShape, RestaurantTableStatus } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class UpdateTableDto {
  @IsOptional() @IsString() @Length(1, 20) code?: string;
  @IsOptional() @IsString() @Length(1, 100) name?: string;
  @IsOptional() @IsInt() @Min(1) @Max(100) capacity?: number;
  @IsOptional() @IsEnum(RestaurantTableStatus) status?: RestaurantTableStatus;
  @IsOptional() @IsEnum(RestaurantTableShape) shape?: RestaurantTableShape;
  @IsOptional() @IsInt() @Min(0) @Max(10000) positionX?: number;
  @IsOptional() @IsInt() @Min(0) @Max(10000) positionY?: number;
  @IsOptional() @IsInt() @Min(40) @Max(1000) width?: number;
  @IsOptional() @IsInt() @Min(40) @Max(1000) height?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}
