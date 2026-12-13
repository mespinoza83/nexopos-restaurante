import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class CreateFloorPlanDto {
  @IsString() @Length(2, 100) name!: string;
  @IsOptional() @IsInt() @Min(0) @Max(9999) sortOrder?: number;
}
