import { useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { markPasswordChanged } from "@/lib/api/auth";
import ChangePasswordForm from "@/components/account/ChangePasswordForm";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

/** Primo accesso: obbliga a scegliere una nuova password. */
export default function RequirePasswordChange() {
  const { user, logout } = useAuth();
  const { profile, refresh } = useProfile();
  const [done, setDone] = useState(false);

  if (!profile?.must_change_password || done) return null;

  return (
    <Dialog open>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Scegli una nuova password</DialogTitle>
          <DialogDescription>
            Per motivi di sicurezza devi sostituire la password temporanea prima di continuare.
          </DialogDescription>
        </DialogHeader>
        <ChangePasswordForm
          user={user}
          submitLabel="Salva e continua"
          onDone={async () => {
            await markPasswordChanged();
            setDone(true);
            await refresh();
            toast.success("Password aggiornata");
          }}
        />
        <Button variant="ghost" size="sm" className="self-start text-muted-foreground" onClick={() => logout()}>
          Esci
        </Button>
      </DialogContent>
    </Dialog>
  );
}