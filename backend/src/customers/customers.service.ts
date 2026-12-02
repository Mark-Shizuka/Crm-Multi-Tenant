import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { canCreate } from '../common/plans';
import { CreateCustomerDto, ListCustomersDto, UpdateCustomerDto } from './customers.dto';

/**
 * REGRA DE OURO DO MULTI-TENANT: toda query abaixo recebe `tenantId` (vindo do JWT, nunca do body)
 * e o inclui no `where`. Se o id existir mas for de outra empresa, o resultado é "não encontrado".
 */
@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: ListCustomersDto) {
    const { page, limit, search, status } = query;

    const where: Prisma.CustomerWhereInput = {
      tenantId,
      ...(status && { status }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { company: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.customer.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  }

  async findOne(tenantId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({ where: { id, tenantId } });
    if (!customer) throw new NotFoundException('Cliente não encontrado');
    return customer;
  }

  async create(tenantId: string, dto: CreateCustomerDto) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { plan: true },
    });
    // Nota: count + create não é atômico; em alta concorrência o limite pode ser excedido por 1-2 registros.
    // Para um limite estrito, usar transação Serializable ou um contador com lock.
    const count = await this.prisma.customer.count({ where: { tenantId } });
    if (!canCreate(tenant.plan, 'customers', count)) {
      throw new HttpException(
        'Limite de clientes do plano gratuito atingido. Faça upgrade para o plano PRO.',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    return this.prisma.customer.create({ data: { ...dto, tenantId } });
  }

  async update(tenantId: string, id: string, dto: UpdateCustomerDto) {
    const { count } = await this.prisma.customer.updateMany({ where: { id, tenantId }, data: dto });
    if (count === 0) throw new NotFoundException('Cliente não encontrado');
    return this.findOne(tenantId, id);
  }

  async remove(tenantId: string, id: string) {
    const { count } = await this.prisma.customer.deleteMany({ where: { id, tenantId } });
    if (count === 0) throw new NotFoundException('Cliente não encontrado');
  }
}
