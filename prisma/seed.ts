import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;
  const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL;

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in .env',
    );
  }

  const hashPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {},
    create: { email: ADMIN_EMAIL, passwordHash: hashPassword, role: 'ADMIN' },
  });

  const products = await prisma.product.count();

  if (products === 0) {
    await prisma.product.createMany({
      data: [
        {
          name: 'Wireless Mouse',
          description: 'Ergonomic 2.4 GHz mouse',
          priceCents: 1999,
          stock: 50,
        },
        {
          name: 'Mechanical Keyboard',
          description: 'Tenkeyless, brown switches',
          priceCents: 7999,
          stock: 25,
        },
        {
          name: 'USB-C Hub',
          description: '7-in-1 hub with HDMI',
          priceCents: 3499,
          stock: 40,
        },
        {
          name: 'Laptop Stand',
          description: 'Adjustable aluminium stand',
          priceCents: 2999,
          stock: 30,
        },
        {
          name: 'Webcam 1080p',
          description: 'Full HD webcam with microphone',
          priceCents: 4999,
          stock: 0,
        },
      ],
    });
  }

  console.log('Seed Completed');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
