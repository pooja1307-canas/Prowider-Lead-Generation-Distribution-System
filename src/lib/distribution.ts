import { Prisma, type PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";

const rules: Record<number, { mandatory: number[]; pool: number[]; take: number }> = {
  1: { mandatory: [1], pool: [2,3,4], take: 2 },
  2: { mandatory: [5], pool: [6,7,8], take: 2 },
  3: { mandatory: [1,4], pool: [2,3,5,6,7,8], take: 1 }
};
const monthStart = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
};

export async function createAndDistribute(input: {
  customerName: string; mobile: string; city: string; description: string; serviceId: number; existingLeadId?: string;
}) {
  const rule = rules[input.serviceId];
  if (!rule) throw new Error("Invalid service.");
  return db.$transaction(async tx => {
    // The outer SELECT returns an integer, avoiding Prisma's inability to deserialize PostgreSQL's void return.
    await tx.$queryRaw<Array<{ locked: number }>>`SELECT 1::int AS locked FROM (SELECT pg_advisory_xact_lock(742019)) AS allocation_lock`;
    const lead = input.existingLeadId
      ? await tx.lead.findUniqueOrThrow({ where: { id: input.existingLeadId } })
      : await tx.lead.create({ data: {
          customerName: input.customerName, mobile: input.mobile, city: input.city,
          description: input.description, serviceId: input.serviceId
        }});
    if (input.existingLeadId && lead.status !== "PENDING") {
      return { leadId: lead.id, status: lead.status, assigned: 0, reason: "Lead is not pending." };
    }

    const idsToLoad = [...rule.mandatory, ...rule.pool];
    const providers = await tx.provider.findMany({ where: { id: { in: idsToLoad } } });
    const byId = new Map(providers.map(p => [p.id, p]));
    const month = monthStart();
    const getUsage = async (providerId: number) => tx.monthlyUsage.upsert({
      where: { providerId_monthStart: { providerId, monthStart: month } },
      update: {}, create: { providerId, monthStart: month, quota: 10, assignedCount: 0 }
    });

    const mandatory: number[] = [];
    for (const id of rule.mandatory) {
      const provider = byId.get(id);
      const usage = await getUsage(id);
      if (!provider?.active || usage.assignedCount >= usage.quota) {
        const reason = `Mandatory Provider ${id} is ${!provider?.active ? "inactive" : "at monthly quota"}.`;
        await tx.lead.update({ where: { id: lead.id }, data: { status: "PENDING", pendingReason: reason } });
        return { leadId: lead.id, status: "PENDING", assigned: 0, reason };
      }
      mandatory.push(id);
    }

    const state = await tx.allocationState.upsert({
      where: { serviceId: input.serviceId }, update: {}, create: { serviceId: input.serviceId, cursor: 0 }
    });
    const ordered = rule.pool.map((_, i) => rule.pool[(state.cursor + i) % rule.pool.length]);
    const selected: number[] = [];
    for (const id of ordered) {
      if (selected.length === rule.take) break;
      const provider = byId.get(id);
      if (!provider?.active) continue;
      const usage = await getUsage(id);
      if (usage.assignedCount < usage.quota) selected.push(id);
    }
    if (selected.length !== rule.take) {
      const reason = `Only ${selected.length} of ${rule.take} rotating provider(s) available; all three assignments are required.`;
      await tx.lead.update({ where: { id: lead.id }, data: { status: "PENDING", pendingReason: reason } });
      return { leadId: lead.id, status: "PENDING", assigned: 0, reason };
    }

    const selectedIds = [...mandatory, ...selected];
    for (const providerId of selectedIds) {
      await tx.assignment.create({ data: { leadId: lead.id, providerId } });
      await tx.monthlyUsage.update({
        where: { providerId_monthStart: { providerId, monthStart: month } },
        data: { assignedCount: { increment: 1 } }
      });
      await tx.notification.create({ data: { leadId: lead.id, providerId, status: "PENDING" } });
    }
    await tx.allocationState.update({
      where: { serviceId: input.serviceId },
      data: { cursor: (state.cursor + rule.take) % rule.pool.length }
    });
    await tx.lead.update({ where: { id: lead.id }, data: { status: "ALLOCATED", pendingReason: null } });
    return { leadId: lead.id, status: "ALLOCATED", assigned: 3, providerIds: selectedIds };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 20000, maxWait: 10000 });
}

export async function retryPendingAllocations(limit = 50) {
  const pending = await db.lead.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: limit });
  const results = [];
  for (const lead of pending) {
    try {
      results.push(await createAndDistribute({
        customerName: lead.customerName, mobile: lead.mobile, city: lead.city,
        description: lead.description, serviceId: lead.serviceId, existingLeadId: lead.id
      }));
    } catch (error) {
      results.push({ leadId: lead.id, status: "ERROR", reason: error instanceof Error ? error.message : "Unknown error" });
    }
  }
  return results;
}