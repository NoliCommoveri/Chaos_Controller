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

**5. Check it.** Open https://chaos.immotus.app/ops and sign in with `OPS_TOKEN`. It should say **Database is up to date.**

## Set up the family

Done once, on your phone, in Chrome.

1. Open https://chaos.immotus.app/ops, sign in with `OPS_TOKEN` and tap **New setup code**. It works for an hour.
2. Open https://chaos.immotus.app and tap **Set up the family**. Type the setup code, your name, birthday and color, then tap **Continue**.
3. Choose a PIN, then **Turn on fingerprint**.
4. On **Recovery Code**, tap **Print** or write it down, keep it somewhere safe, then tap **Printed or written down**.
5. On **Family Members**, tap **Add a person** for each of the others, then **Done**.
6. For each phone: on yours, **Settings › Security & Privacy › Add a phone**; on the other one, open the same address and tap **Join the family**. Check that both show the same six digits, pick whose phone it is and tap **Approve**.
7. On each phone, **Settings › App Preferences › Install app** puts it on the home screen.

## Connect the banks (S07a)

**1. Add the bank key,** before or right after merging:

1. Open https://chaos.immotus.app/ops and sign in with `OPS_TOKEN`. After the merge, **Bank connection** shows a long value to copy. (Before the merge, use a long random password from your password manager instead, at least 32 characters.)
2. At dash.cloudflare.com, open **Workers & Pages** → **chaos** → **Settings** → **Variables and Secrets** and tap **Add**.
3. Set **Type** to **Secret**. Variable name: `BANK_KEY`. Value: the long value. Don't send it to Claude.
4. Tap **Deploy**. `/ops` should now show **BANK_KEY set: yes**.

If this key is ever changed, the banks have to be connected again with a new setup token.

**2. Make a setup token.** At https://bridge.simplefin.org, signed in, make a new setup token for an app, name it Chaos Controller, and copy it. A token works once; one already used for another app won't work here.

**3. Connect.** On your phone, open **Settings › Bank Connection**, paste the token and tap **Connect**.

**4. Add the accounts.** Open **Money › Accounts**. Under **New Accounts**, tap each one, set its name, kind and owners, and tap **Add Account**, or **Hide** for one the family doesn't use.
