# Deleting an account

For now, account deletion is done by the operator, on request. The in-app button comes later. The privacy policy promises a reply within 30 days.

## How

1. Check the request comes from the account's own email address. Reply from your inbox to the Google address on the account, and wait for them to confirm.
2. Open the Supabase SQL editor for project `wfwehitpxzdzsyobifac` and run:

   ```sql
   select public.delete_account_by_email('person@example.com');
   ```

   It returns what it deleted, for example `{"workspaces_deleted": 1, "own_time_entries_deleted": 212, "invites_deleted": 0, ...}`.
3. If the person owns a workspace that still has other active members, the call stops with an error naming the workspace and changes nothing. Deleting the account would also delete that workspace and all of its members' time, so first ask the person what they want:
   - **Delete the team workspace too.** Tell the members first, so they can export, then run:

     ```sql
     select public.delete_account_by_email('person@example.com', delete_team_workspaces => true);
     ```

   - **Keep the team.** There's no ownership transfer yet, so don't delete. Reply with the options and wait.
4. Reply to the person that it's done.

## What it deletes

- Workspaces they own, and everything in them.
- In every workspace:
  - their profile and memberships,
  - their project assignments,
  - their time entries (soft-deleted ones included),
  - their away periods, running timer and extension sign-in codes.
- Invite links they made in other workspaces. Those links stop working.
- Their Supabase Auth user, Google identity link and sessions. Their extension signs out on its next sync.

Projects and tasks they created in someone else's workspace stay, with the creator cleared, so the team keeps its project list.

The extension's local data is on their own computer. Removing the extension deletes it.

Supabase may keep deleted rows in its own backups for a limited time before they're overwritten.

## Where it lives

`supabase/migrations/20270102000005_delete_account.sql` holds the function. Tests are under "account deletion" in `supabase/tests/rls.test.ts`. Only the service role and the database owner can call it. Signed-in users and anonymous visitors can't.
