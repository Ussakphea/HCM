import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';

export enum RequestTypeDto {
  LEAVE = 'LEAVE',
  OVERTIME = 'OVERTIME',
  TRAVEL = 'TRAVEL',
  EXPENSE = 'EXPENSE',
  PROFILE_CHANGE = 'PROFILE_CHANGE',
}

class WorkflowStepDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  stepOrder!: number;

  @ApiProperty({ enum: ['REQUESTER_MANAGER', 'ROLE'] })
  @IsIn(['REQUESTER_MANAGER', 'ROLE'])
  approverType!: 'REQUESTER_MANAGER' | 'ROLE';

  @ApiProperty({
    required: false,
    description: 'Required when approverType is ROLE',
  })
  @IsOptional()
  @IsUUID()
  roleId?: string;
}

export class CreateWorkflowDefinitionDto {
  @ApiProperty()
  @IsUUID()
  entityId!: string;

  @ApiProperty({ enum: RequestTypeDto })
  @IsEnum(RequestTypeDto)
  requestType!: RequestTypeDto;

  @ApiProperty()
  @IsString()
  @Length(1, 100)
  name!: string;

  @ApiProperty({ type: [WorkflowStepDto] })
  @ValidateNested({ each: true })
  @Type(() => WorkflowStepDto)
  @ArrayMinSize(1)
  steps!: WorkflowStepDto[];
}
