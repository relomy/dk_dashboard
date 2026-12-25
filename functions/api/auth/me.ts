import {
  headersWithCookies,
  jsonResponse,
  slideSessionCookie,
} from "../../_shared/sessionCookies";
import { requireAuthenticatedSession } from "../../_shared/sessionAuth";
import type { EnvBindings } from "../../_shared/types";

export const onRequestGet: PagesFunction<EnvBindings> = async ({
  request,
  env,
}) => {
  const auth = await requireAuthenticatedSession(request, env);
  if (!auth.ok) {
    return auth.response;
  }

  // Slide the browser cookie along with the server-side expiry (see requireAuthenticatedSession).
  const slid = slideSessionCookie(request);
  return jsonResponse(
    {
      user: {
        id: auth.session.userId,
        username: auth.session.username,
        role: auth.session.role,
        must_change_password: auth.session.mustChangePassword,
      },
    },
    headersWithCookies(slid ? [slid] : []),
  );
};
