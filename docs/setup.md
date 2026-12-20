# Setup steps for Jen

Click paths in the Cloudflare dashboard, GitHub and the phones, in order, with the exact names of menus and buttons. No commands anywhere. Cloudflare sometimes renames menus: if a name below doesn't match, look for the closest one, or send Claude a screenshot of what you see.

## Set up hosting (S06a, about 10 minutes)

**1. Create the database** (any time, before the merge). At dash.cloudflare.com:

1. In the left menu, open **Storage & databases** → **D1 SQL database**.
2. Tap **Create Database**.
3. Name it `chaos-controller` and tap **Create**.
4. On the database's page, copy the **Database ID** (a long string of letters, numbers and dashes) and send it to Claude. Claude adds it to the branch.

**2. Merge the pull request** on github.com, once Claude opens it and you've asked for it.

**3. Connect the Worker to GitHub.** At dash.cloudflare.com:

1. In the left menu, open **Workers & Pages** and tap **Create**.
2. On the **Workers** tab, choose **Import a repository**.
3. Pick the GitHub account **NoliCommoveri** and the repository **Chaos_Controller**. (If it isn't listed, tap the link to give Cloudflare access to it on GitHub, then come back.)
4. **Project name**: `chaos-controller`. Leave the build settings as they are.
5. Tap **Create and deploy**. From now on every merge to `main` deploys by itself.

**4. Add the ops secret.** Open **Workers & Pages** → **chaos-controller** → **Settings** → **Variables and Secrets**, then:

1. Tap **Add**.
2. Set **Type** to **Secret**.
3. **Variable name**: `OPS_TOKEN`. **Value**: a long random password (30+ letters and numbers; your password manager's "generate" works). Save it in your password manager: it signs you in to the ops page.
4. Tap **Deploy**.

**5. Attach the address.** Open **Workers & Pages** → **chaos-controller** → **Settings** → **Domains & Routes**:

1. Tap **Add**, then **Custom domain**.
2. Type `chaos.immotus.app` and tap **Add domain**. It takes a minute or two.

**6. Check it.**

1. Open https://chaos.immotus.app: the prototype opens.
2. Open https://chaos.immotus.app/ops and sign in with `OPS_TOKEN`. It should say **Database is up to date. The API is working.**
