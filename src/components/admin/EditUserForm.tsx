import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminUser } from "../../lib/types";

/** Only the fields that were edited. */
export interface UserDetails {
  email?: string | null;
  draftkingsUsername?: string | null;
}

/** Key it by user id: the fields and focus are set up once, on mount. */
function EditUserForm({
  user,
  onSave,
  onCancel,
}: {
  user: AdminUser;
  onSave: (user: AdminUser, details: UserDetails) => Promise<void>;
  onCancel: () => void;
}) {
  const [email, setEmail] = useState(user.email ?? "");
  const [draftkingsUsername, setDraftkingsUsername] = useState(
    user.draftkings_username ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Sending an untouched field could undo a change made since the list loaded.
    const details: UserDetails = {};
    const nextEmail = email.trim() || null;
    const nextDraftkings = draftkingsUsername.trim() || null;
    if (nextEmail !== (user.email ?? null)) {
      details.email = nextEmail;
    }
    if (nextDraftkings !== (user.draftkings_username ?? null)) {
      details.draftkingsUsername = nextDraftkings;
    }
    if (Object.keys(details).length === 0) {
      onCancel();
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(user, details);
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Unable to save user.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card size="sm">
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <CardHeader>
          <CardTitle>
            <h2 className="break-all">Edit {user.username}</h2>
          </CardTitle>
          <CardDescription className="text-xs">
            Replacing an email signs this person out everywhere else.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="admin-edit-email">Email</Label>
              <Input
                ref={emailRef}
                id="admin-edit-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="admin-edit-draftkings">DraftKings username</Label>
              <Input
                id="admin-edit-draftkings"
                type="text"
                value={draftkingsUsername}
                onChange={(event) => setDraftkingsUsername(event.target.value)}
                autoComplete="off"
              />
            </div>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>
              Save
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}

export default EditUserForm;
