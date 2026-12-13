import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsInt, IsNumber, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

class ModifierOptionDto {
  @IsString() @MinLength(1) @MaxLength(80) name!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) priceDelta!: number;
}

class ModifierGroupDto {
  @IsString() @MinLength(1) @MaxLength(80) name!: string;
  @IsBoolean() required!: boolean;
  @Type(() => Number) @IsInt() @Min(0) @Max(20) minSelections!: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(20) maxSelections!: number;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => ModifierOptionDto) options!: ModifierOptionDto[];
}

export class UpdateProductModifiersDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => ModifierGroupDto) groups!: ModifierGroupDto[];
}
