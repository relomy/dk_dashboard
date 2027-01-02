import { CheckIcon } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemePicker } from "../components/ThemePicker";
import { useAuth } from "../hooks/useAuth";
import { useDraftKingsUsername } from "../hooks/useDraftKingsUsername";
import { useRecentResults } from "../hooks/useRecentResults";
import { findUserEntries } from "../lib/recentResults";
import { roleLabel, userInitials } from "../lib/userIdentity";

/** What the last 30 days of results say about the saved name; nothing while they load or if they fail. */
function ResultLine({ username }: { username: string }) {
  const { data, isError } = useRecentResults();
  if (isError || !data?.results) return null;
  const count = findUserEntries(data.results, username).length;
  if (count === 0) {
    return (
      <p className="break-words">
        No entries found for {username} in the last 30 days. Check the spelling.
      </p>
    );
  }
  return (
    <p className="flex items-center gap-1.5 text-muted-foreground">
      <CheckIcon aria-hidden="true" className="size-4 text-foreground" />
      Found in {count} {count === 1 ? "contest" : "contests"}, last 30 days
    </p>
  );
}

function DraftKingsUsernameSection({ loginName }: { loginName: string }) {
  const { saved, draft, setDraft, message, save } = useDraftKingsUsername();
  const input = useRef<HTMLInputElement>(null);
  const changed = saved !== undefined && draft.trim() !== (saved ?? "");
  // The buttons leave the page once used, so the focus goes back to the field.
  const saveAndRefocus = (value: string | null) => {
    save(value);
    input.current?.focus();
  };

  return (
    <section className="pb-5">
      <h2 className="text-[15px] font-semibold">
        <Label htmlFor="draftkings-username" className="text-[15px]">
          DraftKings username
        </Label>
      </h2>
      <p
        id="draftkings-username-help"
        className="text-[13px] text-muted-foreground"
      >
        Finds your contests and marks you in Shifts.
      </p>
      <form
        className="mt-3 mb-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (changed) saveAndRefocus(draft);
        }}
      >
        <Input
          ref={input}
          id="draftkings-username"
          type="text"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-describedby="draftkings-username-help"
          value={draft}
          placeholder={loginName}
          onChange={(event) => setDraft(event.target.value)}
          className="h-12 flex-1 px-3.5 md:text-base"
        />
        {changed ? (
          <Button type="submit" className="h-12 min-w-[72px] font-semibold">
            Save
          </Button>
        ) : null}
      </form>
      <div role="status" className="grid gap-1 text-[13px]">
        {saved === undefined ? (
          <p className="text-muted-foreground">{message ?? "Loading…"}</p>
        ) : (
          <>
            {saved === null ? (
              <p className="text-muted-foreground">
                Using your login name, {loginName}.
              </p>
            ) : (
              <ResultLine username={saved} />
            )}
            {message ? (
              <p className="text-muted-foreground">{message}</p>
            ) : null}
          </>
        )}
      </div>
      {saved ? (
        <button
          type="button"
          onClick={() => saveAndRefocus(null)}
          className="min-h-11 text-[13px] text-muted-foreground underline underline-offset-[3px] hover:text-foreground"
        >
          Use login name instead
        </button>
      ) : null}
    </section>
  );
}

function AccountSection() {
  const { user, logout } = useAuth();

  return (
    <section className="flex items-center gap-3 border-t pt-5">
      <h2 className="sr-only">Account</h2>
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary font-bold text-secondary-foreground ring-1 ring-border"
      >
        {userInitials(user?.username)}
      </span>
      <p className="min-w-0 flex-1 leading-tight font-semibold break-words">
        {user?.username}
        <span className="block text-xs font-normal text-muted-foreground">
          {user ? roleLabel[user.role] : null}
        </span>
      </p>
      <Button
        type="button"
        variant="ghost"
        className="h-11 text-[13px] text-muted-foreground"
        onClick={() => {
          void logout();
        }}
      >
        Sign out
      </Button>
    </section>
  );
}

function Settings() {
  const { user } = useAuth();

  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <h1 className="mb-5 text-xl font-semibold tracking-tight">Settings</h1>
      <DraftKingsUsernameSection loginName={user?.username ?? ""} />
      <section className="border-t py-5">
        <h2 id="theme-heading" className="text-[15px] font-semibold">
          Theme
        </h2>
        <p className="text-[13px] text-muted-foreground">
          Saved in this browser.
        </p>
        <ThemePicker labelledBy="theme-heading" />
      </section>
      <AccountSection />
    </div>
  );
}

export default Settings;
