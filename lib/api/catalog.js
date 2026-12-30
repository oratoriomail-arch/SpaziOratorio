import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { requireStaff } from "@/lib/server/permissions.server";

const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);

const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};

export const listCatalog = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const svc = context.getBase44().asServiceRole;
  const [categories, spaces, extras] = await Promise.all([
    svc.entities.Category.list({ sort: "sort_order", limit: 100 }),
    svc.entities.Space.list({ sort: "sort_order", limit: 200 }),
    svc.entities.Extra.list({ sort: "sort_order", limit: 100 }),
  ]);
  return {
    categories: rows(categories).filter((c) => c.active !== false),
    spaces: rows(spaces).filter((s) => s.active !== false),
    extras: rows(extras).filter((e) => e.active !== false),
  };
});

export const getSpacePublic = createServerFn({ method: "POST" })
  .validator(z.object({ spaceId: z.string() }))
  .handler(async ({ data, context }) => {
    const svc = context.getBase44().asServiceRole;
    let space = null;
    try {
      space = await svc.entities.Space.get(data.spaceId);
    } catch {
      return null;
    }
    if (!space) return null;
    let category = null;
    if (space.category_id) {
      category = await svc.entities.Category.get(space.category_id).catch(() => null);
    }
    const extras = rows(await svc.entities.Extra.list({ sort: "sort_order", limit: 100 })).filter(
      (e) => e.active !== false,
    );
    return { space, category, extras };
  });

/* ---------- gestione catalogo (staff) ---------- */

export const saveCategory = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(2).max(80),
      description: z.string().max(400).optional(),
      active: z.boolean().optional(),
      sort_order: z.number().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!profile.role?.can_edit && profile.app_role !== "super_admin") fail("Non hai i permessi per modificare il catalogo", 403);
    const svc = base44.asServiceRole;
    const payload = {
      name: data.name,
      description: data.description || "",
      active: data.active !== false,
      sort_order: data.sort_order ?? 0,
    };
    if (data.id) return svc.entities.Category.update(data.id, payload);
    return svc.entities.Category.create(payload);
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!profile.role?.can_edit && profile.app_role !== "super_admin") fail("Non hai i permessi per modificare il catalogo", 403);
    const svc = base44.asServiceRole;
    const spaces = rows(await svc.entities.Space.list({ limit: 200 })).filter(
      (s) => s.category_id === data.id,
    );
    if (spaces.length) {
      fail(`La categoria contiene ${spaces.length} spazi: spostali o disattivala invece di cancellarla`, 409);
    }
    await svc.entities.Category.delete(data.id);
    return { ok: true };
  });

export const saveSpace = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(2).max(90),
      category_id: z.string().min(1),
      image_url: z.string().max(600).optional(),
      description: z.string().max(1200).optional(),
      capacity: z.number().min(0).max(5000).optional(),
      amenities: z.array(z.string().max(60)).max(30).optional(),
      rules: z.string().max(2000).optional(),
      opening_time: z.string().optional(),
      closing_time: z.string().optional(),
      min_hours: z.number().min(0.5).max(24).optional(),
      max_hours: z.number().min(0.5).max(24).optional(),
      min_advance_days: z.number().min(0).max(365).optional(),
      min_cancel_days: z.number().min(0).max(365).optional(),
      auto_approve: z.boolean().optional(),
      active: z.boolean().optional(),
      rate_hour: z.number().min(0).max(10000).optional(),
      rate_half_day: z.number().min(0).max(10000).optional(),
      rate_full_day: z.number().min(0).max(10000).optional(),
      deposit: z.number().min(0).max(10000).optional(),
      sort_order: z.number().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!profile.role?.can_edit && profile.app_role !== "super_admin") fail("Non hai i permessi per modificare gli spazi", 403);
    const svc = base44.asServiceRole;
    const { id, ...rest } = data;
    const payload = {
      ...rest,
      description: rest.description || "",
      image_url: rest.image_url || "",
      rules: rest.rules || "",
      amenities: rest.amenities || [],
      capacity: rest.capacity ?? 0,
      opening_time: rest.opening_time || "08:00",
      closing_time: rest.closing_time || "23:00",
      min_hours: rest.min_hours ?? 1,
      max_hours: rest.max_hours ?? 8,
      min_advance_days: rest.min_advance_days ?? 1,
      min_cancel_days: rest.min_cancel_days ?? 2,
      auto_approve: !!rest.auto_approve,
      active: rest.active !== false,
      rate_hour: rest.rate_hour ?? 0,
      rate_half_day: rest.rate_half_day ?? 0,
      rate_full_day: rest.rate_full_day ?? 0,
      deposit: rest.deposit ?? 0,
      sort_order: rest.sort_order ?? 0,
    };
    if (id) return svc.entities.Space.update(id, payload);
    return svc.entities.Space.create(payload);
  });

export const deleteSpace = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!profile.role?.can_edit && profile.app_role !== "super_admin") fail("Non hai i permessi per modificare gli spazi", 403);
    const svc = base44.asServiceRole;
    const bookings = await svc.entities.Booking.filter({ space_id: data.id });
    if ((bookings || []).length) {
      fail("Lo spazio ha prenotazioni nello storico: disattivalo invece di cancellarlo", 409);
    }
    await svc.entities.Space.delete(data.id);
    return { ok: true };
  });

export const saveExtra = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(2).max(80),
      description: z.string().max(400).optional(),
      price: z.number().min(0).max(10000).optional(),
      unit: z.string().max(30).optional(),
      active: z.boolean().optional(),
      sort_order: z.number().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!profile.role?.can_edit && profile.app_role !== "super_admin") fail("Non hai i permessi per modificare gli extra", 403);
    const svc = base44.asServiceRole;
    const { id, ...rest } = data;
    const payload = {
      name: rest.name,
      description: rest.description || "",
      price: rest.price ?? 0,
      unit: rest.unit || "servizio",
      active: rest.active !== false,
      sort_order: rest.sort_order ?? 0,
    };
    if (id) return svc.entities.Extra.update(id, payload);
    return svc.entities.Extra.create(payload);
  });

export const deleteExtra = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!profile.role?.can_edit && profile.app_role !== "super_admin") fail("Non hai i permessi per modificare gli extra", 403);
    await base44.asServiceRole.entities.Extra.delete(data.id);
    return { ok: true };
  });