import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsObject, IsUUID } from 'class-validator';
import { RequestTypeDto } from './create-workflow-definition.dto';

export class SubmitRequestDto {
  @ApiProperty()
  @IsUUID()
  entityId!: string;

  @ApiProperty({ enum: RequestTypeDto })
  @IsEnum(RequestTypeDto)
  requestType!: RequestTypeDto;

  @ApiProperty({
    description:
      'Request-type-specific fields (leave dates, expense amount, ...). The engine never inspects this — only the owning module does.',
  })
  @IsObject()
  payload!: Record<string, unknown>;
}
