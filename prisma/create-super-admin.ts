import { PrismaClient, Role } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Creating SUPER_ADMIN user...");

  const passwordHash = await hashPassword("admin123");

  const superAdmin = await prisma.user.upsert({
    where: { email: "admin@carpideck.com" },
    update: {
      role: Role.SUPER_ADMIN,
      active: true,
    },
    create: {
      email: "admin@carpideck.com",
      passwordHash,
      name: "Super Admin",
      role: Role.SUPER_ADMIN,
      active: true,
    },
  });

  console.log("✅ SUPER_ADMIN creado:");
  console.log("   Email: admin@carpideck.com");
  console.log("   Password: admin123");
  console.log("   Role: SUPER_ADMIN");
  console.log("   ID:", superAdmin.id);
}

main()
  .catch((e) => {
    console.error("❌ Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });