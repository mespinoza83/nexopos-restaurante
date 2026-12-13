import { RestaurantTableShape } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class CreateTableDto {
  @IsString() @Length(1, 20) code!: string;
  @IsString() @Length(1, 100) name!: string;
  @IsInt() @Min(1) @Max(100) capacity!: number;
  @IsOptional() @IsEnum(RestaurantTableShape) shape?: RestaurantTableShape;
  @IsOptional() @IsInt() @Min(0) @Max(10000) positionX?: number;
  @IsOptional() @IsInt() @Min(0) @Max(10000) positionY?: number;
  @IsOptional() @IsInt() @Min(40) @Max(1000) width?: number;
  @IsOptional() @IsInt() @Min(40) @Max(1000) height?: number;
}
