import {
  csrfCookieHeader,
  headersWithCookies,
  jsonResponse,
  randomToken,
} from "../../_shared/sessionCookies";
import type { EnvBindings } from "../../_shared/types";

export const onRequestGet: PagesFunction<EnvBindings> = async ({ request }) => {
  const token = randomToken(24);
  return jsonResponse(
    { csrf_token: token },
    headersWithCookies([csrfCookieHeader(request, token)]),
  );
};
