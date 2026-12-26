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

  const resultsObject = await env.dk_dashboard_data.get("results/recent.json");
  if (!resultsObject) {
    return jsonError(
      404,
      "results_not_found",
      "results/recent.json not found in storage.",
    );
  }

  return new Response(await resultsObject.text(), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
};
