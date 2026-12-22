import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

async function main() {
  const services = [1,2,3];
  for (const id of services) {
    await db.service.upsert({ where: { id }, update: { name: `Service ${id}` }, create: { id, name: `Service ${id}` } });
    await db.allocationState.upsert({ where: { serviceId: id }, update: {}, create: { serviceId: id, cursor: 0 } });
  }
  const mapping: Record<number, number[]> = {
    1: [1,3], 2: [1,3], 3: [1,3], 4: [1,3],
    5: [2,3], 6: [2,3], 7: [2,3], 8: [2,3]
  };
  for (let id=1; id<=8; id++) {
    await db.provider.upsert({ where: { id }, update: { name: `Provider ${id}` }, create: { id, name: `Provider ${id}` } });
    for (const serviceId of mapping[id]) {
      await db.providerService.upsert({
        where: { providerId_serviceId: { providerId: id, serviceId } },
        update: {}, create: { providerId: id, serviceId }
      });
    }
  }
  console.log("Seeded 3 services, 8 providers and rotation states.");
}
main().finally(() => db.$disconnect());