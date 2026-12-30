# Privacy cleanup

These scripts register recurring jobs with [Supabase Cron](https://supabase.com/docs/guides/cron).
They are separate from migrations so applying schema changes does not activate retention jobs.

Before publishing the privacy page:

1. Apply the existing migrations, including `20260825000000_request_ip_hash.sql`.
2. Open the Supabase SQL editor as the `postgres` role and run `schedule-ip-hash-cleanup.sql`.
3. Run `schedule-submission-cleanup.sql` in the same editor and role.
4. Verify both jobs in **Integrations → Cron** and monitor their run history for failures.

Both scripts enable `pg_cron` if necessary and check that `cron.timezone` is UTC/GMT
(the default). They fail without scheduling a job if a different timezone is configured;
resolve that configuration before proceeding. They do not change the database's timezone.
Rerun with the same role to update a job's schedule or command without duplicating it.

| Job                                    | Schedule (UTC)        | Effect                                                                                                |
| -------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------- |
| `clear-expired-request-ip-hashes`      | 00:00 and 12:00 daily | Set `ip_hash` to `NULL` when `created_at` is older than 24 hours. Preserve all other fields and rows. |
| `delete-expired-municipality-requests` | 00:05 and 12:05 daily | Delete submission rows older than 12 calendar months.                                                 |

The IP hash is normally removed within 36 hours of submission. The separate submission
job normally deletes a record within 12 hours after it reaches 12 months old. These bounds
assume successful scheduled runs; investigate failures in the Cron dashboard. The first
runs also clean up existing expired data. These jobs do not erase public GitHub issue
metadata, infrastructure logs, or database backups.

Inspect registration and recent runs in the SQL editor:

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname in ('clear-expired-request-ip-hashes', 'delete-expired-municipality-requests');

select r.jobid, r.status, r.return_message, r.start_time, r.end_time
from cron.job_run_details r
join cron.job j on j.jobid = r.jobid
where j.jobname in ('clear-expired-request-ip-hashes', 'delete-expired-municipality-requests')
order by r.start_time desc
limit 20;
```

To stop a job, use `cron.unschedule('clear-expired-request-ip-hashes')` or
`cron.unschedule('delete-expired-municipality-requests')` in the SQL editor. Update the
privacy policy before changing or disabling retention. Cron run history itself is not
automatically pruned by `pg_cron`; review its retention as part of database operations.

Access, correction, and deletion requests are handled manually through the policy's
contact address. Verify ownership of the submission email before disclosing or changing
records, and delete the matching submission rows when requested. Review Cloudflare log
and Supabase backup retention in their dashboards; these scripts only govern live
submission records. Follow-up email delivery is not implemented by these scripts.

## Testing

Use an **empty, disposable PostgreSQL database** with `pg_cron` preloaded (for example,
`shared_preload_libraries=pg_cron` and `cron.database_name=postgres`). The test creates a
fixture table and registers both jobs; it refuses to run if the submission table already
exists. From the repository root, run:

```sh
psql -X -v ON_ERROR_STOP=1 -d postgres -f supabase/tests/privacy-cleanup.sql
```

It checks repeatable registration, schedules, the 24-hour and 12-month boundaries,
preservation of submission fields during hash cleanup, and repeatable execution. No
connection to the production database is needed.
