# The Live view is the landing view

Users open the dashboard during games to follow a contest, so a separate Latest overview page was an extra click every time. The authenticated home is now the Live view, and the Latest page is retired; per-sport freshness moved into the sport tabs. "Latest" still names the most recent snapshot. The multi-contest Sport page was kept at first, as the only view of non-primary contests. It was removed for the Contests page (#375): the producer publishes one contest per sport, the primary, so it showed nothing Live does not.

**Update:** the sport the home page opens is now chosen live first, then the sport whose primary contest completed most recently, then the last-viewed sport, then the first sport. Last-viewed no longer wins outright, because the morning after a contest it hid the Final standings. The Live view is still the landing view.

**Update:** before that, if a live primary contest has a VIP lineup whose name matches the user's DraftKings username, the home page opens that contest's VIPs view focused on the lineup (last-viewed sport first, then tab order; the best-ranked lineup). The username is not required: when it fails to load or takes longer than a moment, the home page skips this step.

**Update:** below 768px there are no sport tabs. Per-sport freshness is in the top bar's game line and in the sport sheet it opens (#372).
