import { IsIn } from 'class-validator';
export class UpdateKitchenItemDto { @IsIn(['PREPARING', 'READY']) status!: 'PREPARING' | 'READY'; }
