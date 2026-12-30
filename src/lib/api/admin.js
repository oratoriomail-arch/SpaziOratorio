import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can, requireStaff, requireSuperAdmin, scopedSpaces } from "@/lib/server/permissions.server";

const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);

const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};

const perms = (profile) => ({
  can_approve: can(profile, "can_approve"),
  can_edit: can(profile, "can_edit"),
  can_block: can(profile, "can_block"),
  can_manage_payments: can(profile, "can_manage_payments"),
});

export const adminContext = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    const svc = base44.asServiceRole;

    const [categoryRows, spaceRows, roleRows, groupRows, extraRows] = await Promise.all([
      svc.entities.Category.list({ sort: "sort_order", limit: 100 }),
      svc.entities.Space.list({ sort: "sort_order", limit: 200 }),
      svc.entities.TeamRole.list({ limit: 100 }),
      svc.entities.UserGroup.list({ limit: 100 }),
      svc.entities.Extra.list({ sort: "sort_order", limit: 100 }),
    ]);

    const allSpaces = rows(spaceRows);
    const scoped = await scopedSpaces(base44, profile);

    return {
      profile,
      permissions: perms(profile),
      isSuperAdmin: profile.app_role === "super_admin",
      categories: rows(categoryRows),
      allSpaces,
      spaces: scoped,
      roles: rows(roleRows),
      groups: rows(groupRows),
      extras: rows(extraRows),
    };
  });

/* ---------- amministratori e ruoli ---------- */

export const listStaff = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44();
    await requireSuperAdmin(base44, context.user);
    const svc = base44.asServiceRole;
    const [users, roles, invites] = await Promise.all([
      svc.entities.User.list(),
      svc.entities.TeamRole.list({ limit: 100 }),
      svc.entities.TeamInvite.filter({ status: "pending" }),
    ]);
    return {
      admins: rows(users)
        .filter((u) => u.app_role === "admin" || u.app_role === "super_admin")
        .map((u) => ({
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          app_role: u.app_role,
          team_role_id: u.team_role_id || "",
        })),
      roles: rows(roles),
      invites: rows(invites),
    };
  });

export const saveRole = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(2).max(80),
      description: z.string().max(400).optional(),
      all_spaces: z.boolean().optional(),
      category_ids: z.array(z.string()).max(50).optional(),
      space_ids: z.array(z.string()).max(200).optional(),
      can_view: z.boolean().optional(),
      can_approve: z.boolean().optional(),
      can_edit: z.boolean().optional(),
      can_block: z.boolean().optional(),
      can_manage_payments: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await requireSuperAdmin(base44, context.user);
    const svc = base44.asServiceRole;
    const { id, ...rest } = data;
    const payload = {
      name: rest.name,
      description: rest.description || "",
      all_spaces: !!rest.all_spaces,
      category_ids: rest.category_ids || [],
      space_ids: rest.space_ids || [],
      can_view: rest.can_view !== false,
      can_approve: !!rest.can_approve,
      can_edit: !!rest.can_edit,
      can_block: !!rest.can_block,
      can_manage_payments: !!rest.can_manage_payments,
    };
    if (id) return svc.entities.TeamRole.update(id, payload);
    return svc.entities.TeamRole.create(payload);
  });

export const deleteRole = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await requireSuperAdmin(base44, context.user);
    const svc = base44.asServiceRole;
    const users = rows(await svc.entities.User.list()).filter((u) => u.team_role_id === data.id);
    if (users.length) fail("Il ruolo è assegnato a uno o più amministratori", 409);
    await svc.entities.TeamRole.delete(data.id);
    return { ok: true };
  });

export const inviteAdmin = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      email: z.string().email(),
      full_name: z.string().max(80).optional(),
      team_role_id: z.string().min(1),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await requireSuperAdmin(base44, context.user);
    const svc = base44.asServiceRole;
    const email = data.email.toLowerCase();

    const existing = rows(await svc.entities.User.list()).find(
      (u) => String(u.email || "").toLowerCase() === email,
    );
    if (existing) {
      await svc.entities.User.update(existing.id, {
        app_role: "admin",
        team_role_id: data.team_role_id,
      });
      return { ok: true, activated: true };
    }

    const invites = await svc.entities.TeamInvite.filter({ email });
    if (invites?.length) {
      await svc.entities.TeamInvite.update(invites[0].id, {
        team_role_id: data.team_role_id,
        status: "pending",
        full_name: data.full_name || invites[0].full_name || "",
      });
    } else {
      await svc.entities.TeamInvite.create({
        email,
        full_name: data.full_name || "",
        team_role_id: data.team_role_id,
        status: "pending",
      });
    }

    try {
      await svc.users.inviteUser(email, "user");
    } catch (error) {
      console.error("Invito non inviato:", error?.message);
    }

    return { ok: true, activated: false };
  });

export const updateAdmin = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ userId: z.string(), team_role_id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await requireSuperAdmin(base44, context.user);
    return base44.asServiceRole.entities.User.update(data.userId, {
      app_role: "admin",
      team_role_id: data.team_role_id,
    });
  });

export const removeAdmin = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ userId: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await requireSuperAdmin(base44, context.user);
    if (data.userId === context.user.id) fail("Non puoi rimuovere il tuo accesso", 409);
    return base44.asServiceRole.entities.User.update(data.userId, {
      app_role: "user",
      team_role_id: "",
    });
  });

export const revokeInvite = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await requireSuperAdmin(base44, context.user);
    await base44.asServiceRole.entities.TeamInvite.update(data.id, { status: "revoked" });
    return { ok: true };
  });

/* ---------- utenti e gruppi ---------- */

export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44();
    await requireStaff(base44, context.user);
    const svc = base44.asServiceRole;
    const [users, groups] = await Promise.all([svc.entities.User.list(), svc.entities.UserGroup.list({ limit: 100 })]);
    const groupRows = rows(groups);
    return {
      users: rows(users).map((u) => ({
        id: u.id,
        full_name: u.full_name || "",
        email: u.email || "",
        app_role: u.app_role || "user",
        groups: groupRows.filter((g) => (g.member_ids || []).includes(u.id)).map((g) => g.name),
        discount: groupRows
          .filter((g) => (g.member_ids || []).includes(u.id))
          .reduce((max, g) => Math.max(max, g.free ? 100 : Number(g.discount_percent) || 0), 0),
      })),
      groups: groupRows,
    };
  });

export const saveGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(2).max(80),
      description: z.string().max(400).optional(),
      discount_percent: z.number().min(0).max(100).optional(),
      free: z.boolean().optional(),
      active: z.boolean().optional(),
      member_ids: z.array(z.string()).max(500).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!profile.role?.can_edit && profile.app_role !== "super_admin") fail("Non hai i permessi per gestire i gruppi", 403);
    const svc = base44.asServiceRole;
    const { id, ...rest } = data;
    const payload = {
      name: rest.name,
      description: rest.description || "",
      discount_percent: rest.discount_percent ?? 0,
      free: !!rest.free,
      active: rest.active !== false,
      member_ids: rest.member_ids || [],
    };
    if (id) return svc.entities.UserGroup.update(id, payload);
    return svc.entities.UserGroup.create(payload);
  });

export const deleteGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const profile = await requireStaff(base44, context.user);
    if (!profile.role?.can_edit && profile.app_role !== "super_admin") fail("Non hai i permessi per gestire i gruppi", 403);
    await base44.asServiceRole.entities.UserGroup.delete(data.id);
    return { ok: true };
  });