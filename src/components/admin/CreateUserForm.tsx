import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { AuthRole } from "../../lib/types";

export interface NewUser {
  username: string;
  role: AuthRole;
  temporaryPassword?: string;
  email?: string;
  draftkingsUsername?: string;
}

/** The form empties itself only when `onCreate` reports success. */
function CreateUserForm({
  onCreate,
}: {
  onCreate: (user: NewUser) => Promise<boolean>;
}) {
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<AuthRole>("friend");
  const [tempPassword, setTempPassword] = useState("");
  const [email, setEmail] = useState("");
  const [draftkingsUsername, setDraftkingsUsername] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!username.trim()) {
      return;
    }
    const created = await onCreate({
      username: username.trim(),
      role,
      temporaryPassword: tempPassword.trim() || undefined,
      email: email.trim() || undefined,
      draftkingsUsername: draftkingsUsername.trim() || undefined,
    });
    if (created) {
      setUsername("");
      setRole("friend");
      setTempPassword("");
      setEmail("");
      setDraftkingsUsername("");
    }
  };

  return (
    <Card size="sm">
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <CardHeader>
          <CardTitle>
            <h2>Create user</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid items-start gap-4 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="admin-create-username">Username</Label>
              <Input
                id="admin-create-username"
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="admin-create-role">Role</Label>
              <NativeSelect
                id="admin-create-role"
                value={role}
                onChange={(event) => setRole(event.target.value as AuthRole)}
              >
                <option value="friend">friend</option>
                <option value="owner">owner</option>
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="admin-create-temp-password">
                Temporary password (optional)
              </Label>
              <Input
                id="admin-create-temp-password"
                type="text"
                value={tempPassword}
                onChange={(event) => setTempPassword(event.target.value)}
                aria-describedby="admin-create-temp-password-hint"
              />
              <p
                id="admin-create-temp-password-hint"
                className="text-xs text-muted-foreground"
              >
                Leave empty to generate one, or for someone who signs in by
                email.
              </p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="admin-create-email">Email (optional)</Label>
              <Input
                id="admin-create-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="admin-create-draftkings">
                DraftKings username (optional)
              </Label>
              <Input
                id="admin-create-draftkings"
                type="text"
                value={draftkingsUsername}
                onChange={(event) => setDraftkingsUsername(event.target.value)}
                autoComplete="off"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit">Create user</Button>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}

export default CreateUserForm;
