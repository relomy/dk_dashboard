import { Link } from "react-router-dom";
import { noEntriesMessage } from "../lib/recentResults";

/** Says which DraftKings username found nothing; `withLink` adds the way to Settings, where it is changed. */
function NoEntriesMessage({
  username,
  withLink = false,
}: {
  username: string;
  withLink?: boolean;
}) {
  return (
    <>
      {noEntriesMessage(username)}
      {withLink ? (
        <>
          {" "}
          <Link to="/settings" className="underline">
            Change it in Settings
          </Link>
        </>
      ) : null}
    </>
  );
}

export default NoEntriesMessage;
