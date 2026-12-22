# Setup steps for Jen

Click paths in the Cloudflare dashboard, GitHub and the phones, in order, with the exact names of menus and buttons. Cloudflare sometimes renames menus; if a name doesn't match, tell Claude what the page shows.

## Put the app online (S06a)

**1. Create the database.** At dash.cloudflare.com:

1. In the left menu, open **Storage & databases** → **D1 SQL database**.
2. Tap **Create Database**.
3. Name it `chaos` and tap **Create**.
4. On the database's page, copy the **Database ID** (a long string of letters, numbers and dashes) and send it to Claude. It isn't a password.

Claude adds the ID to the app's settings file.

**2. Merge the pull request** on github.com, once Claude has added the ID and opened it.

**3. Connect the app to GitHub.** At dash.cloudflare.com, after the merge:

1. In the left menu, open **Workers & Pages**.
2. Tap **Create application** and choose to import a GitHub repository. Sign in to GitHub if asked, and allow access to **Chaos_Controller**.
3. Pick **Chaos_Controller**.
4. Set the project or Worker name to `chaos`, exactly. The build fails if it differs.
5. Leave the build command empty and the deploy command as it is. If there is a checkbox for builds of non-production branches, turn it off.
6. Tap **Save and Deploy**.

**4. Add the operations password.** Open **Workers & Pages** → **chaos** → **Settings** → **Variables and Secrets**:

1. Tap **Add**.
2. Set **Type** to **Secret**.
3. Variable name: `OPS_TOKEN`. Value: a long random password from your password manager. Save it there; don't send it to Claude.
4. Tap **Deploy**.

**5. Check it.** On the **chaos** page in Cloudflare, tap the address ending in `workers.dev`. It shows the app's name. Add `/ops` to the end of that address and sign in with `OPS_TOKEN`. It should say **Database is up to date.** Send Claude the address.
