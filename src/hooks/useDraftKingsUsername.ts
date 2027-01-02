import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  fetchDraftKingsUsername,
  saveDraftKingsUsername,
} from "../lib/authApi";

/** Cache key of the username that results are matched on (see `useEffectiveUsername`). */
export const draftKingsUsernameKey = ["draftkings-username"] as const;

/**
 * The signed-in user's saved DraftKings username and the text being edited.
 * `saved` is undefined until loaded (or when loading failed), null when no name
 * is saved. A response never replaces text typed since its request started.
 */
export function useDraftKingsUsername() {
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState<{
    text: string;
    failed: boolean;
  } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const edits = useRef(0);
  const saves = useRef(0);
  const queue = useRef(Promise.resolve());
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;
    fetchDraftKingsUsername()
      .then((result) => {
        if (!active) return;
        setSaved(result.saved);
        // Anything typed while this was loading stays in the field.
        setDraft((current) => current || (result.saved ?? ""));
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = () => {
    setLoadFailed(false);
    setAttempt((count) => count + 1);
  };

  const edit = (value: string) => {
    edits.current += 1;
    setDraft(value);
    setMessage(null);
  };

  const save = (value: string | null) => {
    const editsAtStart = edits.current;
    const id = (saves.current += 1);
    setMessage(null);
    // One request at a time, so an earlier save can never land after a later one.
    queue.current = queue.current.then(() =>
      saveDraftKingsUsername(value)
        .then((result) => {
          const untouched = edits.current === editsAtStart;
          setSaved(result.saved);
          if (untouched) setDraft(result.saved ?? "");
          // Pages that match on this name must not use the earlier one, even while they fetch it again.
          queryClient.setQueryData(draftKingsUsernameKey, result);
          void queryClient.invalidateQueries({
            queryKey: draftKingsUsernameKey,
          });
          if (untouched && id === saves.current)
            setMessage({ text: "Saved.", failed: false });
        })
        .catch((error: unknown) => {
          if (id !== saves.current) return;
          setMessage({
            text:
              error instanceof Error
                ? error.message
                : "Could not save your DraftKings username.",
            failed: true,
          });
        }),
    );
  };

  return { saved, draft, edit, message, loadFailed, retry, save };
}
