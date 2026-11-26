# Supabase Notes

A small, static notes app using Supabase email/password authentication and PostgreSQL. Each account can create, view, edit, and delete only its own notes.

## Supabase setup

1. Open the project’s [SQL Editor](https://supabase.com/dashboard/project/dmegehjytsvevdhtuzdk/sql).
2. Run the contents of [`supabase/schema.sql`](supabase/schema.sql). It creates the notes table, timestamp trigger, grants access only to authenticated users, and adds row-level security policies scoped to `auth.uid()`.
3. Email/password sign-up uses the project’s existing Supabase Auth settings. If email confirmation is enabled, verify each test account through its inbox before signing in.

The project URL and **publishable** key are configured in [`app.js`](app.js). Publishable keys are intended for browser applications and are visible in this public repository. Never put a Supabase secret or service-role key in the app or repository. Keep RLS enabled; the publishable key alone must not grant access to another user’s notes.

## Run locally

From this directory, start Python’s static server:

```powershell
py -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). No build step or package install is required.

## Test account isolation

Use two test email accounts that you control, with passwords entered only in the app:

1. Open the app in a regular browser session and register or sign in as account A.
2. Create a note, then sign out.
3. Open a private/incognito window (or a separate browser profile), and register or sign in as account B.
4. Confirm account B cannot see account A’s note. Create a note as B, then sign out.
5. Sign back in as A and confirm only A’s note is visible. Try editing and deleting notes in both accounts.

The app signs out only the current browser session. Do not send passwords in chat. If you do not have two test inboxes, keep email confirmation enabled and create test accounts later with addresses you control; avoid using real personal notes in a public demo.

## GitHub

The repository is public and the app can be served as static files. GitHub Pages is not enabled by this setup. To publish it later, enable Pages for this repository and use the `main` branch root as the source. When making local changes, commit and push them to `main` to update the repository.
