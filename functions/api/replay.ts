import { jsonError } from "../_shared/errors";
import { requireAuthenticatedSession } from "../_shared/sessionAuth";
import type { EnvBindings } from "../_shared/types";

/** DraftKings contest IDs are digits, so nothing else can name a key in the bucket. */
const CONTEST_ID = /^\d{1,20}$/;

export const onRequestGet: PagesFunction<EnvBindings> = async ({
  request,
  env,
}) => {
  const auth = await requireAuthenticatedSession(request, env);
  if (!auth.ok) {
    return auth.response;
  }

  const contestId = new URL(request.url).searchParams.get("contest_id");
  if (contestId === null || !CONTEST_ID.test(contestId)) {
    return jsonError(400, "invalid_contest_id", "contest_id must be digits.");
  }

  // The finished file wins; the live one covers the contest until it is published.
  const replay =
    (await env.dk_dashboard_data.get(`results/replay/${contestId}.json`)) ??
    (await env.dk_dashboard_data.get(`results/live-replay/${contestId}.json`));
  if (!replay) {
    return jsonError(404, "replay_not_found", "This contest has no replay.");
  }

  return new Response(await replay.text(), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
};
