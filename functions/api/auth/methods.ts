import { accessMode } from "../../_shared/access";
import { jsonResponse } from "../../_shared/sessionCookies";
import type { EnvBindings } from "../../_shared/types";

export const onRequestGet: PagesFunction<EnvBindings> = async ({
  request,
  env,
}) =>
  jsonResponse({
    password: true,
    access: accessMode(request, env).kind !== "off",
  });
