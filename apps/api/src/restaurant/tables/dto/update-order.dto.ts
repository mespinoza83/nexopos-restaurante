import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
export class UpdateOrderDto {
  @IsObject() data!: Record<string, unknown>;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}
