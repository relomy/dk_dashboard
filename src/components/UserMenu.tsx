import { useAuth } from "../hooks/useAuth";
import { useIsPhone } from "../hooks/useMediaQuery";
import { userInitials } from "../lib/userIdentity";
import { MenuDropdown } from "./userMenu/MenuDropdown";
import { MenuSheet } from "./userMenu/MenuSheet";

/** The initials button and the menu it opens: a sheet on phones, a dropdown above. */
function UserMenu() {
  const { user, logout } = useAuth();
  const isPhone = useIsPhone();
  // The shell renders only for a signed-in user.
  if (!user) return null;

  const Menu = isPhone ? MenuSheet : MenuDropdown;
  return (
    <Menu
      user={user}
      onSignOut={() => {
        void logout();
      }}
    >
      <button
        type="button"
        aria-label="User menu"
        // The disc stays small; on phones the button around it is a 44px target.
        className="group grid shrink-0 place-items-center rounded-full max-md:size-11"
      >
        <span className="grid size-7 place-items-center rounded-full bg-secondary text-[10px] font-bold text-secondary-foreground ring-1 ring-border group-hover:ring-ring max-md:size-[30px] max-md:text-[11px]">
          {userInitials(user.username)}
        </span>
      </button>
    </Menu>
  );
}

export default UserMenu;
