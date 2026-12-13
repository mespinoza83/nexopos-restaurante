import { Type } from 'class-transformer';
import { IsArray, IsNumber, IsUUID, Min, ValidateNested } from 'class-validator';

class ProductRecipeItemDto {
  @IsUUID()
  ingredientProductId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  quantity!: number;
}

export class UpdateProductRecipeDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductRecipeItemDto)
  items!: ProductRecipeItemDto[];
}
