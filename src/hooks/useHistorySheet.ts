import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

/**
 * A sheet that is open as a history step of its own, so the phone's back button closes it and stays on the
 * page. Closing it any other way takes that step back off; a link out of it should replace the step.
 * `key` names the sheet in the history state, so each sheet opens alone.
 */
export function useHistorySheet(
  key: string,
): [boolean, (open: boolean) => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as Record<string, unknown> | null;
  const open = state?.[key] === true;
  // Going back lands a moment later: a second close before then must not leave the page.
  const closing = useRef(false);
  useEffect(() => {
    closing.current = false;
  }, [location.key]);

  const setOpen = (next: boolean) => {
    if (next === open) return;
    if (next) {
      const { pathname, search, hash } = location;
      void navigate(
        { pathname, search, hash },
        { state: { ...state, [key]: true } },
      );
    } else if (!closing.current) {
      closing.current = true;
      void navigate(-1);
    }
  };
  return [open, setOpen];
}
