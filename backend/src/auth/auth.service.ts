import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role, Tenant, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { serializableLimits } from '../common/plans';
import { uniqueSlug } from '../common/slug';
import { AuthUser, JwtPayload } from '../common/types';
import { LoginDto, RegisterDto } from './auth.dto';

// Hash descartável: garante que o login gaste o mesmo tempo mesmo quando o e-mail não existe
const DUMMY_HASH = bcrypt.hashSync('senha-descartavel', 12);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /** Cadastro cria a empresa (tenant) e o primeiro usuário como OWNER, numa única operação. */
  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('E-mail já cadastrado');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const tenant = await this.prisma.tenant.create({
      data: {
        name: dto.companyName,
        slug: uniqueSlug(dto.companyName),
        users: { create: { name: dto.name, email, passwordHash, role: Role.OWNER } },
      },
      include: { users: true },
    });

    return this.buildSession(tenant.users[0], tenant);
  }

  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email }, include: { tenant: true } });

    const passwordOk = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordOk) throw new UnauthorizedException('Credenciais inválidas');

    return this.buildSession(user, user.tenant);
  }

  async me(auth: AuthUser) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: auth.userId },
      include: { tenant: true },
    });
    const [customers, users] = await Promise.all([
      this.prisma.customer.count({ where: { tenantId: user.tenantId } }),
      this.prisma.user.count({ where: { tenantId: user.tenantId } }),
    ]);

    return {
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      tenant: { id: user.tenant.id, name: user.tenant.name, plan: user.tenant.plan },
      usage: { customers, users },
      limits: serializableLimits(user.tenant.plan),
    };
  }

  private buildSession(user: User, tenant: Tenant) {
    const payload: JwtPayload = { sub: user.id, tenantId: user.tenantId, role: user.role };
    return {
      accessToken: this.jwt.sign(payload),
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      tenant: { id: tenant.id, name: tenant.name, plan: tenant.plan },
    };
  }
}
