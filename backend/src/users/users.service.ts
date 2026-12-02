import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { canCreate } from '../common/plans';
import { AuthUser } from '../common/types';
import { CreateMemberDto } from './users.dto';

// Nunca devolver o passwordHash
const publicSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  list(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId },
      select: publicSelect,
      orderBy: { createdAt: 'asc' },
    });
  }

  async create(actor: AuthUser, dto: CreateMemberDto) {
    if (dto.role === 'ADMIN' && actor.role !== 'OWNER') {
      throw new ForbiddenException('Apenas o proprietário pode criar administradores');
    }

    const tenant = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: actor.tenantId },
      select: { plan: true },
    });
    const count = await this.prisma.user.count({ where: { tenantId: actor.tenantId } });
    if (!canCreate(tenant.plan, 'users', count)) {
      throw new HttpException(
        'Limite de usuários do plano atingido. Faça upgrade para o plano PRO.',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const email = dto.email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('E-mail já cadastrado');
    }

    return this.prisma.user.create({
      data: {
        name: dto.name,
        email,
        role: dto.role,
        passwordHash: await bcrypt.hash(dto.password, 12),
        tenantId: actor.tenantId,
      },
      select: publicSelect,
    });
  }

  async updateRole(actor: AuthUser, id: string, role: 'ADMIN' | 'MEMBER') {
    // Busca já filtrada pelo tenant: um id de outra empresa resulta em 404
    const target = await this.prisma.user.findFirst({ where: { id, tenantId: actor.tenantId } });
    if (!target) throw new NotFoundException('Usuário não encontrado');
    if (target.role === 'OWNER') {
      throw new ForbiddenException('O cargo do proprietário não pode ser alterado');
    }

    return this.prisma.user.update({ where: { id }, data: { role }, select: publicSelect });
  }

  async remove(actor: AuthUser, id: string) {
    if (id === actor.userId) throw new BadRequestException('Você não pode remover a si mesmo');

    const target = await this.prisma.user.findFirst({ where: { id, tenantId: actor.tenantId } });
    if (!target) throw new NotFoundException('Usuário não encontrado');
    if (target.role === 'OWNER') throw new ForbiddenException('O proprietário não pode ser removido');
    if (target.role === 'ADMIN' && actor.role !== 'OWNER') {
      throw new ForbiddenException('Apenas o proprietário pode remover administradores');
    }

    await this.prisma.user.delete({ where: { id } });
  }
}
