import { Link } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "../hooks/useAuth";
import { roleLabel, userInitials } from "../lib/userIdentity";

function UserMenu() {
  const { user, logout } = useAuth();
  const initials = userInitials(user?.username);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="User menu"
          // The disc stays small; on phones the button around it is a 44px target.
          className="group grid shrink-0 place-items-center rounded-full max-md:size-11"
        >
          <span className="grid size-7 place-items-center rounded-full bg-secondary text-[10px] font-bold text-secondary-foreground ring-1 ring-border group-hover:ring-ring max-md:size-[30px] max-md:text-[11px]">
            {initials}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {user ? (
          <>
            <DropdownMenuLabel>
              {user.username} · {roleLabel[user.role]}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem asChild>
          <Link to="/contests">Contests</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/history">History</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/health">Health</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/settings">Settings</Link>
        </DropdownMenuItem>
        {user?.role === "owner" ? (
          <DropdownMenuItem asChild>
            <Link to="/admin/users">Admin</Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            void logout();
          }}
        >
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default UserMenu;
