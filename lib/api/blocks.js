import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can, requireStaff, scopedSpaces } from "@/lib/server/permissions.server";
import { blockApplies, blockCoversTime, rangesOverlap, timeToMinutes, BLOCKING_STATUSES } from "@/lib/server/booking-logic.server";
import { sendBookingEmail } from "@/lib/server/email.server";

const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);

const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};

const resolveTargets = (allSpaces, data) => {
  if (data.scope === "all") return allSpaces.filter((s) => s.active !== false);
  if (data.scope === "category") return allSpaces.filter((s) => s.category_id === data.categoryId);
  return allSpaces.filter((s) => (data.spaceIds || []).includes(s.id));
};

export const previewBlock = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      scope: z.enum(["all", "category", "spaces"]),
      categoryId: z.string().optional(),
      spaceIds: z.array(z.string()).max(100).optional(),
      dateStart: z.string(),
      dateEnd: z.string(),
      allDay: z.boolean().optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!can(profile, "can_block")) fail("Non hai il permesso di bloccare le date", 403);
    const svc = base44.asServiceRole;

    const allSpaces = rows(await svc.entities.Space.list({ sort: "sort_order", limit: 200 }));
    const targets = resolveTargets(allSpaces, data);
    if (!targets.length) fail("Nessuno spazio selezionato");

    const scoped = await scopedSpaces(base44, profile);
    const scopedIds = new Set(scoped.map((s) => s.id));
    const denied = targets.filter((s) => !scopedIds.has(s.id));
    if (denied.length) fail(`Non gestisci: ${denied.map((s) => s.name).join(", ")}`, 403);

    const bookings = rows(
      await svc.entities.Booking.filter({
        date: { $gte: data.dateStart, $lte: data.dateEnd },
        status: { $in: BLOCKING_STATUSES },
      }),
    ).filter((b) => {
      if (!targets.some((s) => s.id === b.space_id)) return false;
      if (data.allDay) return true;
      return rangesOverlap(
        timeToMinutes(b.start_time),
        timeToMinutes(b.end_time),
        timeToMinutes(data.startTime || "00:00"),
        timeToMinutes(data.endTime || "23:59"),
      );
    });

    return {
      spaces: targets.map((s) => ({ id: s.id, name: s.name })),
      bookings: bookings.map((b) => ({
        id: b.id,
        space_name: b.space_name,
        date: b.date,
        start_time: b.start_time,
        end_time: b.end_time,
        user_name: b.user_name || b.user_email,
        status: b.status,
      })),
    };
  });

export const createBlock = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      scope: z.enum(["all", "category", "spaces"]),
      categoryId: z.string().optional(),
      spaceIds: z.array(z.string()).max(100).optional(),
      dateStart: z.string(),
      dateEnd: z.string(),
      allDay: z.boolean().optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional(),
      reason: z.string().max(400).optional(),
      cancelBookings: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!can(profile, "can_block")) fail("Non hai il permesso di bloccare le date", 403);
    const svc = base44.asServiceRole;

    const allSpaces = rows(await svc.entities.Space.list({ sort: "sort_order", limit: 200 }));
    const targets = resolveTargets(allSpaces, data);
    if (!targets.length) fail("Nessuno spazio selezionato");
    if (data.dateEnd < data.dateStart) fail("Il periodo non è valido");

    const scoped = await scopedSpaces(base44, profile);
    const scopedIds = new Set(scoped.map((s) => s.id));
    const denied = targets.filter((s) => !scopedIds.has(s.id));
    if (denied.length) fail(`Non gestisci: ${denied.map((s) => s.name).join(", ")}`, 403);

    const block = await svc.entities.Block.create({
      scope: data.scope,
      category_id: data.categoryId || "",
      space_ids: data.scope === "spaces" ? targets.map((s) => s.id) : [],
      date_start: data.dateStart,
      date_end: data.dateEnd,
      all_day: data.allDay !== false,
      start_time: data.allDay === false ? data.startTime || "00:00" : "",
      end_time: data.allDay === false ? data.endTime || "23:59" : "",
      reason: data.reason || "",
      created_by_name: profile.full_name,
    });

    let cancelled = 0;
    if (data.cancelBookings) {
      const bookings = rows(
        await svc.entities.Booking.filter({
          date: { $gte: data.dateStart, $lte: data.dateEnd },
          status: { $in: BLOCKING_STATUSES },
        }),
      ).filter(
        (b) =>
          targets.some((s) => s.id === b.space_id) &&
          blockCoversTime({ all_day: data.allDay !== false, start_time: data.startTime, end_time: data.endTime }, b.start_time, b.end_time),
      );

      for (const booking of bookings) {
        const updated = await svc.entities.Booking.update(booking.id, {
          status: "cancelled",
          admin_note: data.reason ? `Spazio bloccato: ${data.reason}` : "Spazio bloccato",
        });
        await sendBookingEmail(svc, updated, "admin_cancelled");
        cancelled += 1;
      }
    }

    return { block, cancelled };
  });

export const listBlocks = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    const svc = base44.asServiceRole;
    const blocks = rows(await svc.entities.Block.list({ sort: "-date_start", limit: 200 }));
    const scoped = await scopedSpaces(base44, profile);
    const isFull = profile.app_role === "super_admin" || profile.role?.all_spaces;

    return blocks.filter((block) => {
      if (block.scope === "all") return !!isFull;
      return scoped.some((space) => blockApplies(block, space));
    });
  });

export const deleteBlock = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!can(profile, "can_block")) fail("Non hai il permesso di gestire i blocchi", 403);
    const svc = base44.asServiceRole;
    const block = await svc.entities.Block.get(data.id).catch(() => null);
    if (!block) fail("Blocco non trovato", 404);

    const scoped = await scopedSpaces(base44, profile);
    const isFull = profile.app_role === "super_admin" || profile.role?.all_spaces;
    if (block.scope === "all" && !isFull) fail("Non puoi rimuovere un blocco totale", 403);
    if (block.scope !== "all" && !scoped.some((space) => blockApplies(block, space))) {
      fail("Non gestisci questi spazi", 403);
    }

    await svc.entities.Block.delete(data.id);
    return { ok: true };
  });