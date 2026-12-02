import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/types';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const key = this.config.get<string>('STRIPE_SECRET_KEY');
    // Sem chave, a API sobe normalmente (útil para quem só quer rodar o projeto)
    this.stripe = key ? new Stripe(key) : null;
  }

  private get frontendUrl(): string {
    return this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
  }

  private get mockEnabled(): boolean {
    return this.config.get<string>('BILLING_MOCK') === 'true';
  }

  /** Cria uma sessão do Stripe Checkout (assinatura) e devolve a URL de pagamento. */
  async createCheckout(user: AuthUser): Promise<{ url: string }> {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });
    if (tenant.plan === 'PRO') throw new BadRequestException('Sua empresa já está no plano PRO');

    if (!this.stripe) {
      if (!this.mockEnabled) {
        throw new ServiceUnavailableException('Cobrança não configurada (defina as chaves do Stripe)');
      }
      // Modo demo: simula o pagamento aprovado
      await this.prisma.tenant.update({ where: { id: tenant.id }, data: { plan: 'PRO' } });
      return { url: `${this.frontendUrl}/billing?status=success` };
    }

    const priceId = this.config.getOrThrow<string>('STRIPE_PRICE_ID');

    let customerId = tenant.stripeCustomerId;
    if (!customerId) {
      const customer = await this.stripe.customers.create({
        name: tenant.name,
        metadata: { tenantId: tenant.id },
      });
      customerId = customer.id;
      await this.prisma.tenant.update({
        where: { id: tenant.id },
        data: { stripeCustomerId: customerId },
      });
    }

    const session = await this.stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: tenant.id,
      subscription_data: { metadata: { tenantId: tenant.id } },
      success_url: `${this.frontendUrl}/billing?status=success`,
      cancel_url: `${this.frontendUrl}/billing?status=cancel`,
    });

    if (!session.url) throw new ServiceUnavailableException('Não foi possível iniciar o checkout');
    return { url: session.url };
  }

  /** Portal do Stripe: o cliente gerencia cartão, faturas e cancelamento sozinho. */
  async createPortal(user: AuthUser): Promise<{ url: string | null }> {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });

    if (!this.stripe) {
      if (!this.mockEnabled) throw new ServiceUnavailableException('Cobrança não configurada');
      // Modo demonstração: não existe portal do Stripe. `url: null` faz o front abrir o painel interno.
      return { url: null };
    }
    if (!tenant.stripeCustomerId) {
      throw new BadRequestException('Esta empresa ainda não possui assinatura');
    }

    const session = await this.stripe.billingPortal.sessions.create({
      customer: tenant.stripeCustomerId,
      return_url: `${this.frontendUrl}/billing`,
    });
    return { url: session.url };
  }

  /** Cancela a assinatura PRO e volta a empresa para o plano gratuito. */
  async cancelSubscription(user: AuthUser): Promise<{ plan: 'FREE' }> {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });
    if (tenant.plan !== 'PRO') throw new BadRequestException('Sua empresa já está no plano gratuito');

    if (!this.stripe && !this.mockEnabled) {
      throw new ServiceUnavailableException('Cobrança não configurada');
    }
    // Com Stripe e uma assinatura real, cancela lá também (senão o cartão continuaria sendo cobrado)
    if (this.stripe && tenant.stripeSubscriptionId) {
      await this.stripe.subscriptions.cancel(tenant.stripeSubscriptionId);
    }
    await this.prisma.tenant.update({
      where: { id: tenant.id },
      data: { plan: 'FREE', stripeSubscriptionId: null },
    });
    return { plan: 'FREE' };
  }

  /**
   * Webhook: o Stripe é a fonte da verdade do plano. Os handlers apenas gravam o estado final
   * (plano), então reentregas do mesmo evento são seguras (idempotentes).
   */
  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!this.stripe) throw new ServiceUnavailableException('Cobrança não configurada');
    if (!rawBody || !signature) throw new BadRequestException('Requisição inválida');

    const secret = this.config.getOrThrow<string>('STRIPE_WEBHOOK_SECRET');
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, secret);
    } catch {
      throw new BadRequestException('Assinatura do webhook inválida');
    }

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const tenantId = session.client_reference_id;
        if (tenantId) {
          await this.prisma.tenant.update({
            where: { id: tenantId },
            data: {
              plan: 'PRO',
              stripeCustomerId: typeof session.customer === 'string' ? session.customer : undefined,
              stripeSubscriptionId:
                typeof session.subscription === 'string' ? session.subscription : undefined,
            },
          });
        }
        break;
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
        const active =
          event.type === 'customer.subscription.updated' &&
          ['active', 'trialing'].includes(subscription.status);

        await this.prisma.tenant.updateMany({
          where: { stripeCustomerId: customerId },
          data: { plan: active ? 'PRO' : 'FREE', stripeSubscriptionId: active ? subscription.id : null },
        });
        break;
      }

      default:
        this.logger.debug(`Evento Stripe ignorado: ${event.type}`);
    }

    return { received: true };
  }
}
