// The one path Cloudflare Access guards.
import { remoteKeysFor } from "../../_shared/access";
import { createAccessHandler } from "../../_shared/accessSignIn";

export const onRequestGet = createAccessHandler(remoteKeysFor);
