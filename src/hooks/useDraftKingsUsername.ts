import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  type DraftKingsUsername,
  fetchDraftKingsUsername,
  saveDraftKingsUsername,
} from "../lib/authApi";

/** Cache key of the username that results are matched on (see `useEffectiveUsername`). */
export const draftKingsUsernameKey = ["draftkings-username"] as const;

/**
 * The signed-in user's saved DraftKings username and the text being edited.
 * `saved` is undefined until loaded (or when loading failed), null when no name
 * is saved.
 */
export function useDraftKingsUsername() {
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const applyResult = (result: DraftKingsUsername) => {
    setSaved(result.saved);
    setDraft(result.saved ?? "");
  };

  useEffect(() => {
    let active = true;
    fetchDraftKingsUsername()
      .then((result) => {
        if (active) {
          applyResult(result);
        }
      })
      .catch(() => {
        if (active) {
          setMessage("Could not load your DraftKings username.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const save = (value: string | null) => {
    setMessage(null);
    saveDraftKingsUsername(value)
      .then((result) => {
        applyResult(result);
        // Pages that match on this name must not use the earlier one, even while they fetch it again.
        queryClient.setQueryData(draftKingsUsernameKey, result);
        void queryClient.invalidateQueries({ queryKey: draftKingsUsernameKey });
        setMessage("Saved.");
      })
      .catch((error: unknown) => {
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not save your DraftKings username.",
        );
      });
  };

  return { saved, draft, setDraft, message, save };
}
