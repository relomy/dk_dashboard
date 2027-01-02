import { Link } from "react-router-dom";
import { noEntriesMessage } from "../lib/recentResults";

/** Says which DraftKings username found nothing, with the way to Settings, where it is changed. */
function NoEntriesMessage({ username }: { username: string }) {
  return (
    <>
      {noEntriesMessage(username)}{" "}
      <Link to="/settings" className="underline">
        Change it in Settings
      </Link>
    </>
  );
}

export default NoEntriesMessage;
