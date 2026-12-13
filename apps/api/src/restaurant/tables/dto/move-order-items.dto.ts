import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsNumber, IsOptional, IsUUID, Min, ValidateNested } from 'class-validator';

class MoveOrderItemDto {
  @IsOptional() @IsUUID() lineId?: string;
  @IsUUID() productId!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) quantity!: number;
}

export class MoveOrderItemsDto {
  @IsUUID() targetTableId!: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => MoveOrderItemDto)
  items!: MoveOrderItemDto[];
}
