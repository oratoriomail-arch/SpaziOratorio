import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can, canManageSpace, requireStaff } from "@/lib/server/permissions.server";
import { scopedSpaces } from "@/lib/server/permissions.server";
import {
  BLOCKING_STATUSES,
  computeQuote,
  conflictLabel,
  diffDays,
  findConflicts,
  loadUserDiscount,
  todayISO,
  validateRequest,
} from "@/lib/server/booking-logic.server";
import { notifyAdmins, sendBookingEmail } from "@/lib/server/email.server";

const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);

const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/* ---------- disponibilità pubblica ---------- */

export const getAvailability = createServerFn({ method: "POST" })
  .validator(
    z.object({
      from: z.string(),
      to: z.string(),
      categoryId: z.string().optional(),
      spaceId: z.string().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = context.getBase44().asServiceRole;
    if (diffDays(data.to, data.from) > 62) fail("Intervallo troppo ampio", 400);

    const [spaceRows, categoryRows, bookings, blocks] = await Promise.all([
      svc.entities.Space.list({ sort: "sort_order", limit: 200 }),
      svc.entities.Category.list({ sort: "sort_order", limit: 100 }),
      svc.entities.Booking.filter({
        date: { $gte: data.from, $lte: data.to },
        status: { $in: BLOCKING_STATUSES },
      }),
      svc.entities.Block.filter({ date_start: { $lte: data.to }, date_end: { $gte: data.from } }),
    ]);

    const categories = rows(categoryRows).filter((c) => c.active !== false);
    let spaces = rows(spaceRows).filter((s) => s.active !== false);
    if (data.categoryId) spaces = spaces.filter((s) => s.category_id === data.categoryId);
    if (data.spaceId) spaces = spaces.filter((s) => s.id === data.spaceId);
    const ids = new Set(spaces.map((s) => s.id));

    return {
      categories,
      spaces: spaces.map((s) => ({
        id: s.id,
        name: s.name,
        category_id: s.category_id,
        opening_time: s.opening_time,
        closing_time: s.closing_time,
        auto_approve: !!s.auto_approve,
        rate_hour: s.rate_hour,
      })),
      bookings: (bookings || [])
        .filter((b) => ids.has(b.space_id))
        .map((b) => ({
          space_id: b.space_id,
          date: b.date,
          start_time: b.start_time,
          end_time: b.end_time,
          status: b.status,
        })),
      blocks: (blocks || [])
        .map((b) => ({
          scope: b.scope,
          category_id: b.category_id,
          space_ids: b.space_ids || [],
          date_start: b.date_start,
          date_end: b.date_end,
          all_day: !!b.all_day,
          start_time: b.start_time,
          end_time: b.end_time,
          reason: b.reason || "",
        }))
        .filter(
          (b) =>
            b.scope === "all" ||
            (b.scope === "category" && spaces.some((s) => s.category_id === b.category_id)) ||
            b.space_ids.some((id) => ids.has(id)),
        ),
    };
  });

/* ---------- preventivo ---------- */

export const quoteBooking = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      spaceId: z.string(),
      slotType: z.enum(["hour", "half_day", "full_day"]),
      startTime: z.string(),
      endTime: z.string(),
      extras: z.array(z.object({ id: z.string(), qty: z.number() })).max(20).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = context.getBase44().asServiceRole;
    const space = await svc.entities.Space.get(data.spaceId).catch(() => null);
    if (!space) fail("Spazio non trovato", 404);

    const allExtras = rows(await svc.entities.Extra.list({ limit: 100 }));
    const extras = (data.extras || [])
      .map((item) => {
        const rec = allExtras.find((r) => r.id === item.id && r.active !== false);
        if (!rec) return null;
        return { id: rec.id, name: rec.name, price: Number(rec.price) || 0, qty: Math.min(20, Math.max(1, Math.round(item.qty))) };
      })
      .filter(Boolean);

    const discount = await loadUserDiscount(svc, context.user.id);
    const quote = computeQuote({
      space,
      slotType: data.slotType,
      startTime: data.startTime,
      endTime: data.endTime,
      extras,
      discountPercent: discount.discountPercent,
      freeForGroup: discount.free,
    });

    return { quote, extras, discount };
  });

/* ---------- creazione prenotazioni ---------- */

export const createBookings = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      spaceId: z.string(),
      dates: z.array(z.string()).min(1).max(24),
      slotType: z.enum(["hour", "half_day", "full_day"]),
      startTime: z.string(),
      endTime: z.string(),
      extras: z.array(z.object({ id: z.string(), qty: z.number() })).max(20).optional(),
      extraRequest: z.string().max(1000).optional(),
      notes: z.string().max(1000).optional(),
      ignoreConflicts: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = context.getBase44().asServiceRole;
    const user = context.user;

    const space = await svc.entities.Space.get(data.spaceId).catch(() => null);
    if (!space || space.active === false) fail("Spazio non disponibile", 404);

    const allExtras = rows(await svc.entities.Extra.list({ limit: 100 }));
    const extras = (data.extras || [])
      .map((item) => {
        const rec = allExtras.find((r) => r.id === item.id && r.active !== false);
        if (!rec) return null;
        return { id: rec.id, name: rec.name, price: Number(rec.price) || 0, qty: Math.min(20, Math.max(1, Math.round(item.qty))) };
      })
      .filter(Boolean);

    const discount = await loadUserDiscount(svc, user.id);
    const quote = computeQuote({
      space,
      slotType: data.slotType,
      startTime: data.startTime,
      endTime: data.endTime,
      extras,
      discountPercent: discount.discountPercent,
      freeForGroup: discount.free,
    });

    const dates = Array.from(new Set(data.dates)).sort();
    const available = [];
    const conflicts = [];

    for (const date of dates) {
      const problem = validateRequest(space, {
        date,
        startTime: data.startTime,
        endTime: data.endTime,
        slotType: data.slotType,
      });
      if (problem) {
        conflicts.push({ date, reason: problem });
        continue;
      }
      const found = await findConflicts(svc, {
        space,
        date,
        startTime: data.startTime,
        endTime: data.endTime,
      });
      const label = conflictLabel(found);
      if (label) {
        conflicts.push({ date, reason: label });
        continue;
      }
      available.push(date);
    }

    if (conflicts.length && !data.ignoreConflicts) {
      return { conflicts, created: [], quote };
    }

    const recurrenceId = available.length > 1 ? crypto.randomUUID() : "";
    const created = [];

    for (const date of available) {
      const booking = await svc.entities.Booking.create({
        space_id: space.id,
        space_name: space.name,
        category_id: space.category_id,
        user_id: user.id,
        user_email: user.email,
        user_name: user.full_name || user.email,
        date,
        start_time: data.startTime,
        end_time: data.endTime,
        slot_type: data.slotType,
        hours: quote.hours,
        status: space.auto_approve ? "approved" : "pending",
        payment_status: "unpaid",
        price_base: quote.price_base,
        discount_percent: quote.discount_percent,
        price_extras: quote.price_extras,
        price_extra_request: 0,
        total: quote.total,
        deposit: quote.deposit,
        extras,
        extra_request: data.extraRequest || "",
        extra_request_status: data.extraRequest ? "pending" : "none",
        notes: data.notes || "",
        recurrence_id: recurrenceId,
      });
      created.push(booking);
    }

    if (created.length) {
      const type = space.auto_approve ? "created_approved" : "created_pending";
      const extraRows =
        created.length > 1
          ? [["Date prenotate", created.map((b) => b.date.split("-").reverse().join("/")).join(", ")]]
          : [];
      await sendBookingEmail(svc, created[0], type, extraRows);
      if (!space.auto_approve) await notifyAdmins(svc, { space, booking: created[0] });
    }

    return { conflicts, created, quote };
  });

/* ---------- prenotazioni dell'utente ---------- */

export const listMyBookings = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = context.getBase44().asServiceRole;
    const bookings = await svc.entities.Booking.filter({ user_id: context.user.id });
    return (bookings || []).sort((a, b) =>
      `${b.date}${b.start_time}`.localeCompare(`${a.date}${a.start_time}`),
    );
  });

export const cancelBooking = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const svc = context.getBase44().asServiceRole;
    const booking = await svc.entities.Booking.get(data.id).catch(() => null);
    if (!booking) fail("Prenotazione non trovata", 404);
    if (booking.user_id !== context.user.id) fail("Puoi annullare solo le tue prenotazioni", 403);
    if (!["pending", "approved"].includes(booking.status)) fail("Questa prenotazione non è più annullabile", 409);

    const space = await svc.entities.Space.get(booking.space_id).catch(() => null);
    const minCancel = Number(space?.min_cancel_days) || 0;
    if (diffDays(booking.date, todayISO()) < minCancel) {
      fail(`L'annullamento è possibile fino a ${minCancel} giorni prima della data`, 409);
    }

    const updated = await svc.entities.Booking.update(booking.id, {
      status: "cancelled",
      admin_note: booking.admin_note || "",
    });
    await sendBookingEmail(svc, updated, "cancelled");
    return updated;
  });

/* ---------- gestione admin ---------- */

export const adminListBookings = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      from: z.string().optional(),
      to: z.string().optional(),
      status: z.string().optional(),
      spaceId: z.string().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    const svc = base44.asServiceRole;

    const spaces = await scopedSpaces(base44, profile);
    const allowed = new Set(spaces.map((s) => s.id));

    const from = data.from || new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const to = data.to || new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);

    const query = { date: { $gte: from, $lte: to } };
    if (data.status && data.status !== "all") query.status = data.status;
    if (data.spaceId) query.space_id = data.spaceId;

    const bookings = rows(await svc.entities.Booking.filter(query));
    return {
      bookings: bookings
        .filter((b) => allowed.has(b.space_id))
        .sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`)),
      spaces,
      permissions: {
        can_approve: can(profile, "can_approve"),
        can_edit: can(profile, "can_edit"),
        can_block: can(profile, "can_block"),
        can_manage_payments: can(profile, "can_manage_payments"),
      },
      profile,
    };
  });

export const decideBooking = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string(),
      action: z.enum(["approve", "reject", "cancel", "keep"]),
      adminNote: z.string().max(600).optional(),
      extraStatus: z.enum(["none", "pending", "approved", "rejected"]).optional(),
      extraFee: z.number().min(0).max(10000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    const svc = base44.asServiceRole;

    const booking = await svc.entities.Booking.get(data.id).catch(() => null);
    if (!booking) fail("Prenotazione non trovata", 404);
    const space = await svc.entities.Space.get(booking.space_id).catch(() => null);
    if (!canManageSpace(profile, space)) fail("Non gestisci questo spazio", 403);
    if (!can(profile, "can_approve")) fail("Non hai il permesso di approvare le prenotazioni", 403);

    const statusMap = { approve: "approved", reject: "rejected", cancel: "cancelled", keep: booking.status };
    const extraStatus = data.extraStatus ?? booking.extra_request_status ?? "none";
    const fee = data.extraFee ?? (Number(booking.price_extra_request) || 0);

    const net = (Number(booking.price_base) || 0) * (1 - (Number(booking.discount_percent) || 0) / 100);
    const total = round2(net + (Number(booking.price_extras) || 0) + (extraStatus === "approved" ? fee : 0));

    const updated = await svc.entities.Booking.update(booking.id, {
      status: statusMap[data.action],
      admin_note: data.adminNote ?? booking.admin_note ?? "",
      extra_request_status: extraStatus,
      price_extra_request: extraStatus === "approved" ? fee : 0,
      total,
    });

    const emailType =
      data.action === "keep"
        ? "extra_update"
        : { approve: "approved", reject: "rejected", cancel: "cancelled" }[data.action];
    await sendBookingEmail(svc, updated, emailType);
    return updated;
  });

export const adminUpdateBooking = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string(),
      date: z.string(),
      startTime: z.string(),
      endTime: z.string(),
      adminNote: z.string().max(600).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!can(profile, "can_edit")) fail("Non hai il permesso di modificare le prenotazioni", 403);
    const svc = base44.asServiceRole;

    const booking = await svc.entities.Booking.get(data.id).catch(() => null);
    if (!booking) fail("Prenotazione non trovata", 404);
    const space = await svc.entities.Space.get(booking.space_id).catch(() => null);
    if (!canManageSpace(profile, space)) fail("Non gestisci questo spazio", 403);

    const problem = validateRequest(space, {
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      slotType: booking.slot_type || "hour",
    });
    if (problem) fail(problem, 409);

    const found = await findConflicts(svc, {
      space,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
    });
    const otherBooking = found.bookings.find((b) => b.id !== booking.id);
    if (otherBooking) fail("La nuova fascia si sovrappone a un'altra prenotazione", 409);
    if (found.blocks.length) fail("La nuova fascia ricade in un blocco", 409);

    return svc.entities.Booking.update(booking.id, {
      date: data.date,
      start_time: data.startTime,
      end_time: data.endTime,
      admin_note: data.adminNote ?? booking.admin_note ?? "",
    });
  });

export const setPaymentStatus = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string(), payment_status: z.enum(["unpaid", "paid", "refunded"]) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!can(profile, "can_manage_payments")) fail("Non hai il permesso di gestire i pagamenti", 403);
    const svc = base44.asServiceRole;
    const booking = await svc.entities.Booking.get(data.id).catch(() => null);
    if (!booking) fail("Prenotazione non trovata", 404);
    const space = await svc.entities.Space.get(booking.space_id).catch(() => null);
    if (!canManageSpace(profile, space)) fail("Non gestisci questo spazio", 403);
    return svc.entities.Booking.update(booking.id, { payment_status: data.payment_status });
  });

export const sendReminder = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!can(profile, "can_approve")) fail("Non hai il permesso di inviare promemoria", 403);
    const svc = base44.asServiceRole;
    const booking = await svc.entities.Booking.get(data.id).catch(() => null);
    if (!booking) fail("Prenotazione non trovata", 404);
    const space = await svc.entities.Space.get(booking.space_id).catch(() => null);
    if (!canManageSpace(profile, space)) fail("Non gestisci questo spazio", 403);
    await sendBookingEmail(svc, booking, "reminder");
    return { ok: true };
  });