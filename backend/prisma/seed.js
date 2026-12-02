
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const TENANTS = [
  {
    name: 'Acme Ltda',
    slug: 'acme',
    plan: 'PRO',
    users: [
      { name: 'Mark Shizuka', email: 'MarkShizuka@gmail.com', role: 'OWNER' },
      { name: 'Rafael Lima', email: 'rafael@gmail.com', role: 'ADMIN' },
      { name: 'Juliana Costa', email: 'juliana@gmail.com', role: 'MEMBER' },
    ],
    customers: [
      { name: 'Fernanda Oliveira', company: 'Studio Bella Forma', email: 'fernanda@gmail.com', phone: '+55 81 99999-0101', status: 'ACTIVE', notes: 'Contrato anual renovado em outubro.' },
      { name: 'Ricardo Menezes', company: 'Menezes & Associados Contabilidade', email: 'ricardo@gmail.com', phone: '+55 81 99999-0102', status: 'ACTIVE' },
      { name: 'Camila Duarte', company: 'Clínica Vida Plena', email: 'camila@gmail.com', phone: '+55 11 99999-0103', status: 'ACTIVE', notes: 'Pediu proposta para segunda unidade.' },
      { name: 'Thiago Barbosa', company: 'TB Tecnologia', email: 'thiago@gmail.com', phone: '+55 21 99999-0104', status: 'LEAD', notes: 'Veio por indicação. Agendar demo.' },
      { name: 'Patrícia Almeida', company: 'Boutique Alma', email: 'patricia@gmail.com', phone: '+55 81 99999-0105', status: 'ACTIVE' },
      { name: 'Lucas Ferreira', company: 'Ferreira Auto Peças', email: 'lucas@gmail.com', phone: '+55 31 99999-0106', status: 'INACTIVE', notes: 'Cancelou em agosto por corte de custos.' },
      { name: 'Beatriz Nogueira', company: 'Nogueira Advocacia', email: 'beatriz@gmail.com', phone: '+55 11 99999-0107', status: 'LEAD' },
      { name: 'Eduardo Rocha', company: 'Rocha Engenharia', email: 'eduardo@gmail.com', phone: '+55 81 99999-0108', status: 'ACTIVE' },
      { name: 'Mariana Teixeira', company: 'Doce Encanto Confeitaria', email: 'mariana@gmail.com', phone: '+55 85 99999-0109', status: 'ACTIVE' },
      { name: 'André Souza', company: 'Souza Logística', email: 'andre@gmail.com', phone: '+55 41 99999-0110', status: 'LEAD', notes: 'Aguardando retorno do financeiro.' },
      { name: 'Juliana Prado', company: 'Prado Odontologia', email: 'julianaprado@gmail.com', phone: '+55 81 99999-0111', status: 'ACTIVE' },
      { name: 'Rodrigo Campos', company: 'Campos Materiais de Construção', email: 'rodrigo@gmail.com', phone: '+55 87 99999-0112', status: 'INACTIVE' },
      { name: 'Larissa Mendes', company: 'Mendes Pet Shop', email: 'larissa@gmail.com', phone: '+55 81 99999-0113', status: 'LEAD' },
      { name: 'Gabriel Martins', company: 'Martins Academia', email: 'gabriel@gmail.com', phone: '+55 11 99999-0114', status: 'ACTIVE' },
    ],
  },
  {
    name: 'Globex SA',
    slug: 'globex',
    plan: 'FREE',
    users: [
      { name: 'Gustavo Globex', email: 'gustavo@gmail.com', role: 'OWNER' },
      { name: 'Helena Prado', email: 'helena@gmail.com', role: 'MEMBER' },
    ],
    customers: [
      { name: 'Carlos Henrique Dias', company: 'Rápido Transportes', email: 'carlos@gmail.com', phone: '+55 19 99999-0201', status: 'ACTIVE' },
      { name: 'Ana Souza', company: 'Souza & Filhos Embalagens', email: 'ana@gmail.com', phone: '+55 19 99999-0202', status: 'LEAD' },
      { name: 'Paulo Ribeiro', company: 'Ribeiro Agro', email: 'paulo@gmail.com', phone: '+55 62 99999-0203', status: 'ACTIVE' },
      { name: 'Renata Gomes', company: 'Gomes Têxtil', email: 'renata@gmail.com', phone: '+55 47 99999-0204', status: 'ACTIVE', notes: 'Maior cliente da carteira.' },
      { name: 'Felipe Araújo', company: 'Araújo Fitness', email: 'felipe@gmail.com', phone: '+55 51 99999-0205', status: 'INACTIVE' },
      { name: 'Vanessa Cardoso', company: 'Cardoso Eventos', email: 'vanessa@gmail.com', phone: '+55 71 99999-0206', status: 'LEAD' },
      { name: 'Marcelo Pinto', company: 'Pinto Segurança Patrimonial', email: 'marcelo@gmail.com', phone: '+55 19 99999-0207', status: 'ACTIVE' },
      { name: 'Aline Barros', company: 'Barros Cosméticos', email: 'aline@gmail.com', phone: '+55 11 99999-0208', status: 'ACTIVE' },
      { name: 'Diego Tavares', company: 'Tavares Indústria Metalúrgica', email: 'diego@gmail.com', phone: '+55 31 99999-0209', status: 'LEAD' },
    ],
  },
];

async function main() {
  const passwordHash = await bcrypt.hash('senha12345', 12);

  for (const t of TENANTS) {
    // Remove a versão anterior (usuários e clientes caem junto, por cascata) e recria
    await prisma.tenant.deleteMany({ where: { slug: t.slug } });
    await prisma.tenant.create({
      data: {
        name: t.name,
        slug: t.slug,
        plan: t.plan,
        // A API sempre compara e-mails em minúsculas (login e cadastro), então o seed também grava assim
        users: { create: t.users.map((u) => ({ ...u, email: u.email.toLowerCase(), passwordHash })) },
        customers: { create: t.customers },
      },
    });
  }

  console.log('Seed concluído.');
  console.log('  Acme (PRO):    MarkShizuka@gmail.com / senha12345');
  console.log('  Globex (FREE): gustavo@gmail.com / senha12345');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
