import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminUser } from "../../lib/types";

interface UserActions {
  onEdit: (user: AdminUser) => void;
  onResetPassword: (user: AdminUser) => void;
  onDeactivate: (user: AdminUser) => void;
  onReactivate: (user: AdminUser) => void;
}

/** A detail stacked under the username on phones. */
const STACKED =
  "block font-normal whitespace-normal wrap-anywhere text-muted-foreground sm:hidden";

function UserRow({
  item,
  onEdit,
  onResetPassword,
  onDeactivate,
  onReactivate,
}: UserActions & { item: AdminUser }) {
  return (
    <TableRow>
      <TableCell className="font-medium">
        {item.username}
        <span className="block font-normal text-muted-foreground sm:hidden">
          {item.role}
        </span>
        {item.email ? <span className={STACKED}>{item.email}</span> : null}
        {item.draftkings_username ? (
          <span className={STACKED}>{item.draftkings_username}</span>
        ) : null}
      </TableCell>
      <TableCell className="max-sm:hidden">{item.role}</TableCell>
      <TableCell className="whitespace-normal wrap-anywhere max-sm:hidden">
        {item.email ?? "—"}
      </TableCell>
      <TableCell className="whitespace-normal wrap-break-word max-sm:hidden">
        {item.draftkings_username ?? "—"}
      </TableCell>
      <TableCell>
        <Badge variant={item.is_active ? "secondary" : "outline"}>
          {item.is_active ? "active" : "inactive"}
        </Badge>
      </TableCell>
      <TableCell className="max-sm:hidden">
        {item.must_change_password ? "yes" : "no"}
      </TableCell>
      <TableCell className="text-muted-foreground max-sm:hidden">
        {item.last_login_at ?? "—"}
      </TableCell>
      <TableCell className="whitespace-normal">
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(item)}
          >
            Edit
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onResetPassword(item)}
          >
            Reset password
          </Button>
          {item.is_active ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => onDeactivate(item)}
            >
              Deactivate
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onReactivate(item)}
            >
              Reactivate
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

const COLUMNS = [
  { label: "Username" },
  { label: "Role", wideOnly: true },
  { label: "Email", wideOnly: true },
  { label: "DraftKings username", wideOnly: true },
  { label: "Status" },
  { label: "Must change", wideOnly: true },
  { label: "Last login", wideOnly: true },
  { label: "Actions" },
];

function UsersTable({
  users,
  loading,
  ...actions
}: UserActions & { users: AdminUser[]; loading: boolean }) {
  const empty = loading || users.length === 0;
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>Users</h2>
        </CardTitle>
        {empty ? (
          <CardDescription className="text-xs">
            {loading ? "Loading users..." : "No users found."}
          </CardDescription>
        ) : null}
      </CardHeader>
      {empty ? null : (
        <CardContent>
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {COLUMNS.map(({ label, wideOnly }) => (
                  <TableHead
                    key={label}
                    className={
                      wideOnly
                        ? "text-muted-foreground max-sm:hidden"
                        : "text-muted-foreground"
                    }
                  >
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((item) => (
                <UserRow key={item.id} item={item} {...actions} />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      )}
    </Card>
  );
}

export default UsersTable;
