import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
export class OpenOrderDto {
  @IsOptional() @IsInt() @Min(1) @Max(100) guestCount?: number;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}
