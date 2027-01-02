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

/**
 * What the last 30 days of results say about the name in use: the saved one, else the login name. No claim while
 * they load or if they fail.
 */
function ResultLine({
  saved,
  loginName,
}: {
  saved: string | null;
  loginName: string;
}) {
  const { data, isError } = useRecentResults();
  const count =
    isError || !data?.results
      ? null
      : findUserEntries(data.results, saved ?? loginName).length;
  const intro = saved === null ? `Using your login name, ${loginName}.` : null;

  if (!count) {
    return (
      <>
        {intro ? <p className="text-muted-foreground">{intro}</p> : null}
        {count === 0 ? (
          <p className="break-words">
            {saved === null
              ? "No entries found for it in the last 30 days."
              : `No entries found for ${saved} in the last 30 days. Check the spelling.`}
          </p>
        ) : null}
      </>
    );
  }
  const found = `Found in ${count} ${count === 1 ? "contest" : "contests"}, last 30 days`;
  return (
    <p className="flex items-start gap-1.5 text-muted-foreground">
      <CheckIcon
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-foreground"
      />
      <span className="min-w-0 break-words">
        {intro ? `${intro} ${found}.` : found}
      </span>
    </p>
  );
}

function DraftKingsUsernameSection({ loginName }: { loginName: string }) {
  const { saved, draft, edit, message, loadFailed, retry, save } =
    useDraftKingsUsername();
  const result = useRef<HTMLDivElement>(null);
  const changed = saved !== undefined && draft.trim() !== (saved ?? "");
  // The buttons leave the page once used. Focus goes to the result, not the field, which would open a phone's
  // keyboard over it.
  const thenShowResult = (action: () => void) => {
    action();
    result.current?.focus();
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
          if (changed) thenShowResult(() => save(draft));
        }}
      >
        <Input
          id="draftkings-username"
          type="text"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-describedby="draftkings-username-help"
          value={draft}
          placeholder={loginName}
          disabled={loadFailed}
          onChange={(event) => edit(event.target.value)}
          className="h-12 flex-1 px-3.5 md:text-base"
        />
        {changed ? (
          <Button type="submit" className="h-12 min-w-[72px] font-semibold">
            Save
          </Button>
        ) : null}
      </form>
      <div
        ref={result}
        role="status"
        tabIndex={-1}
        className="grid gap-1 text-[13px]"
      >
        {loadFailed ? (
          <div className="flex flex-wrap items-center gap-x-3">
            <p>Could not load your DraftKings username.</p>
            <Button
              type="button"
              variant="link"
              className="h-11 px-0 text-[13px] underline"
              onClick={() => thenShowResult(retry)}
            >
              Try again
            </Button>
          </div>
        ) : saved === undefined ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : (
          <>
            <ResultLine saved={saved} loginName={loginName} />
            {message ? (
              <p
                className={message.failed ? undefined : "text-muted-foreground"}
              >
                {message.text}
              </p>
            ) : null}
          </>
        )}
      </div>
      {saved ? (
        <Button
          type="button"
          variant="link"
          onClick={() => thenShowResult(() => save(null))}
          className="h-11 px-0 text-[13px] font-normal text-muted-foreground underline underline-offset-[3px] hover:text-foreground"
        >
          Use login name instead
        </Button>
      ) : null}
    </section>
  );
}

function SignedInSection() {
  const { user, logout } = useAuth();

  return (
    <section className="flex items-center gap-3 border-t pt-5">
      <h2 className="sr-only">Signed in</h2>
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
      <SignedInSection />
    </div>
  );
}

export default Settings;
