import { getOrCreateDemoUser } from "../src/lib/store";
import { prisma } from "../src/lib/prisma";

async function main() {
  const user = await getOrCreateDemoUser();
  console.log(`Seeded Welth demo user: ${user.email} (${user.id})`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
