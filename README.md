# Wedding invitations

| Folder   | Invitation          |
|----------|---------------------|
| `groom/` | Groom's side        |
| `bride/` | Bride's side        |

Each folder is a self-contained static page. To deploy on Vercel, import this
repository twice (two projects) and set each project's **Root Directory** to
`groom` or `bride`. Framework preset: **Other**. No build command.

## Collecting replies (`rsvp/`)

A third Vercel project that stores guests' replies and shows them.

1. Import this repository again with **Root Directory** `rsvp`, preset **Other**.
2. In that project, under **Storage**, add **Upstash for Redis** and connect it.
3. Add the environment variable `ADMIN_PASSWORD` (a long password), then redeploy.
4. Set `RSVP_API` in `groom/index.html` and `bride/index.html` to
   `https://<that project's address>/api/rsvp`.

Open the project's address and enter the password to see the replies.
While `RSVP_API` is empty, the invitations send replies by WhatsApp.
