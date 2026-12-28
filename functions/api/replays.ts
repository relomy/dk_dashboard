import { jsonError } from "../_shared/errors";
import { requireAuthenticatedSession } from "../_shared/sessionAuth";
import type { EnvBindings } from "../_shared/types";

export const onRequestGet: PagesFunction<EnvBindings> = async ({
  request,
  env,
}) => {
  const auth = await requireAuthenticatedSession(request, env);
  if (!auth.ok) {
    return auth.response;
  }

  const list = await env.dk_dashboard_data.get("results/replays.json");
  if (!list) {
    return jsonError(
      404,
      "replay_list_not_found",
      "results/replays.json not found in storage.",
    );
  }

  return new Response(await list.text(), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
};
