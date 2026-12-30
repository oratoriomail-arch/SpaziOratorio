import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { SUPER_ADMIN_EMAIL, loadProfile } from "@/lib/server/permissions.server";

/**
 * Allinea il profilo dell'utente al primo accesso:
 * - assegna il ruolo di super admin all'email indicata;
 * - accetta un eventuale invito pendente come amministratore.
 */
export const bootstrapProfile = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44();
    const svc = base44.asServiceRole;
    const user = context.user;
    const email = String(user.email || "").toLowerCase();

    let record = null;
    try {
      record = await svc.entities.User.get(user.id);
    } catch {
      record = null;
    }

    const patch = {};

    if (!record?.app_role) {
      if (email === SUPER_ADMIN_EMAIL) {
        patch.app_role = "super_admin";
        patch.must_change_password = true;
      } else {
        patch.app_role = "user";
      }
    }

    if (!record?.team_role_id) {
      const invites = await svc.entities.TeamInvite.filter({ email, status: "pending" });
      const invite = (invites || [])[0];
      if (invite) {
        patch.app_role = "admin";
        patch.team_role_id = invite.team_role_id;
        await svc.entities.TeamInvite.update(invite.id, { status: "accepted" });
      }
    }

    if (Object.keys(patch).length) {
      try {
        await svc.entities.User.update(user.id, patch);
      } catch (error) {
        console.error("Aggiornamento profilo non riuscito:", error?.message);
      }
    }

    return loadProfile(base44, user);
  });

export const markPasswordChanged = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    await context
      .getBase44()
      .asServiceRole.entities.User.update(context.user.id, { must_change_password: false });
    return { ok: true };
  });