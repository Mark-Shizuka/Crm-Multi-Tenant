import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CustomerStatus } from '@prisma/client';

export class CreateCustomerDto {
  @IsString()
  @MinLength(2, { message: 'Informe o nome do cliente (mínimo 2 letras)' })
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsEmail()
  @Matches(/@gmail\.com$/i, { message: 'O e-mail do cliente deve terminar com @gmail.com' })
  email?: string;

  /** Obrigatório ao cadastrar (na edição, o PartialType torna opcional, mas se vier precisa ser válido). */
  @IsString({ message: 'Informe o telefone do cliente' })
  @Matches(/^(?=(?:\D*\d){8,})[\d+()\-\s]{8,30}$/, {
    message: 'Telefone inválido. Informe ao menos 8 números (pode usar espaços, +, ( ) e -)',
  })
  phone: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  company?: string;

  @IsOptional()
  @IsEnum(CustomerStatus)
  status?: CustomerStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {}

export class ListCustomersDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(CustomerStatus)
  status?: CustomerStatus;
}
