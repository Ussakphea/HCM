import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

export class CreateLegalEntityDto {
  @ApiProperty()
  @IsString()
  @Length(1, 20)
  code!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 200)
  name!: string;

  @ApiProperty({ required: false, default: 'KH' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;

  @ApiProperty({ required: false, default: 'KHR' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;
}
