import { IsString, MaxLength, MinLength } from 'class-validator';

export class CancelKitchenProductDto {
  @IsString()
  @MinLength(3)
  @MaxLength(250)
  reason!: string;
}
