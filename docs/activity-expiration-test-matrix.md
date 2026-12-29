# Activity expiration test matrix

All timestamps below are absolute instants (`TIMESTAMPTZ`). Display assertions
should be made in the device/viewer's local timezone.

| Case | `scheduled_at` | `end_at` | Expected |
| --- | --- | --- | --- |
| Starts tomorrow | now + 24h | now + 25h | Hosted/joined activity appears in Your Plans |
| Today, not started | today | today + 1h | Appears |
| In progress | now - 30m | now + 30m | Still appears |
| Ended recently | now - 61m | now - 1m | Hidden from Plans/discovery; retained in history |
| Ended yesterday | yesterday | yesterday + 1h | Hidden; retained in history |
| Cancelled | future | future + 1h | Hidden from Plans |
| User left | future | future + 1h | Not in that user's Plans |
| Full and participating | future | future + 1h | Appears for host/joined participant |
| Expired join | past | past | Client rejects; database trigger rejects joined/waitlisted write |
| App closed overnight | ended while app closed | ended | Next Home query excludes by `end_at > now()` |
| Timezone formatting | same instant | same instant | Start/end render in viewer device timezone |

The current repository has no test runner configured, so these cases are
implemented as query/constraint behavior and remain a manual QA matrix until
the remote project is linked and database-backed integration tests are added.