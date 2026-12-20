# Deploying RentalHub on cPanel

This guide puts RentalHub on a cPanel hosting account that has **Setup Node.js App**. You build two upload packages on your own computer, upload them, and connect them to a MySQL or MariaDB database on the same server.

When you are done:

```
https://example.com        web app (Next.js)   ~/rentalhub-web
        │  /api/v1/* is forwarded by the web app
        ▼
https://api.example.com    API (Express)       ~/rentalhub-api ──► MySQL / MariaDB (localhost)
```

Visitors only use `example.com`. The web app forwards `/api/v1/*` to the API, so the sign-in cookie belongs to `example.com`.

Throughout this guide, replace:

| Placeholder       | With |
|-------------------|------|
| `example.com`     | your domain |
| `api.example.com` | the subdomain for the API |
| `USER`            | your cPanel username (shown in cPanel under *General Information*) |

## Requirements

- **Setup Node.js App** in cPanel (the CloudLinux Node.js Selector), offering **Node.js 20.12 or newer**. Choose 22 if it is listed. If the tool is missing, or only older versions are listed, ask your host.
- **MySQL 8.0+** or **MariaDB 10.6+**, from cPanel's *MySQL® Databases*.
- A domain for the web app and a subdomain for the API, both with SSL. cPanel's free AutoSSL is fine.
- Memory: each app uses about 100 MB while running. An account limit of 1 GB is comfortable; 512 MB is the minimum.
- On your computer: Node.js 22 and a copy of this repository, to build the packages. SSH or cPanel's *Terminal* is optional; every step below can be done in the cPanel interface.

This guide was tested on Apache with Phusion Passenger 6 (the engine behind *Setup Node.js App*), Node.js 22, MySQL 8.0, MariaDB 10.6 and MariaDB 11.4. Servers running LiteSpeed load Node.js apps the same way, but this setup has not been tested there.

## 1. Build the upload packages (on your computer)

The web app is built on your computer because `next build` needs more memory and CPU than shared hosting allows.

```bash
cd backend
npm ci
npm run package:cpanel
```

```bash
cd frontend
npm ci
BACKEND_URL=https://api.example.com npm run package:cpanel
```

On Windows PowerShell, set the variable first: `$env:BACKEND_URL="https://api.example.com"; npm run package:cpanel`.

This gives you two files:

| File | Contents |
|------|----------|
| `backend/release/rentalhub-api.tar.gz` (about 120 KB) | the compiled API, its migrations and `package.json`. Dependencies are installed on the server. |
| `frontend/release/rentalhub-web.tar.gz` (about 25 MB) | the complete web server with its dependencies, ready to run |

`BACKEND_URL` is built into the web app. If the API address ever changes, build and upload the web package again.

## 2. Create the database

In cPanel, open **MySQL® Databases**:

1. **Create New Database**: `rentalhub`. cPanel adds your account name in front, e.g. `USER_rentalhub`.
2. **Add New User**: `app` (becomes `USER_app`), with a strong password from the *Password Generator*. Save the password.
3. **Add User To Database**: choose `USER_app` and `USER_rentalhub`, then tick **ALL PRIVILEGES**.

Your connection URL is:

```
mysql://USER_app:PASSWORD@localhost:3306/USER_rentalhub?allowPublicKeyRetrieval=true
```

- **Encode special characters in the password.** If it contains `@ : / ? # % & + =` or spaces, replace each one with its URL code (`@` → `%40`, `:` → `%3A`, `/` → `%2F`, `?` → `%3F`, `#` → `%23`, `%` → `%25`, `&` → `%26`, `+` → `%2B`, `=` → `%3D`, space → `%20`). Or let Node.js do it: `node -e "console.log(encodeURIComponent(process.argv[1]))" 'your-password'`.
- `allowPublicKeyRetrieval=true` is needed for MySQL 8's password check on connections without TLS. It is safe here because the connection never leaves the server, and MariaDB ignores it.
- You don't need to change the database's collation. The first migration switches the still-empty database to `utf8mb4`, so names in any language and script are stored correctly.

## 3. Prepare the domains

1. **Create the API subdomain.** Open **Domains** → *Create A New Domain*, enter `api.example.com`, and **untick** *Share document root*. Its document root becomes `/home/USER/api.example.com`. On older cPanel versions, use **Subdomains** instead.
2. **Get certificates.** Open **SSL/TLS Status** and click *Run AutoSSL*. Wait until `example.com` and `api.example.com` both have certificates. The domains' DNS must already point to this server. The app needs HTTPS: in production its sign-in cookie is sent only over HTTPS.
3. **Force HTTPS.** In **Domains**, switch on *Force HTTPS Redirect* for both domains.
4. **Empty `public_html`.** Apache serves any file in a domain's document root before the app sees the request, so an old `index.html` or `index.php` would hide the web app. Move existing site files out of `public_html`. Keep `.htaccess`, `.well-known` and `cgi-bin`.

## 4. Deploy the API

### Upload

1. In **File Manager**, go to your home directory `/home/USER` (not `public_html`).
2. **Upload** `rentalhub-api.tar.gz`, select it, and choose **Extract** into `/home/USER`. This creates `/home/USER/rentalhub-api`. Then delete the `.tar.gz`.

With SSH, the equivalent is `tar -xzf rentalhub-api.tar.gz -C ~`.

Keep both app folders outside `public_html`: the API folder holds your secrets in `.env`.

### Configure

In File Manager, click *Settings* and tick *Show Hidden Files (dotfiles)*. In `rentalhub-api`, copy `.env.example` to `.env` and edit `.env` to contain:

```ini
NODE_ENV=production
DATABASE_URL=mysql://USER_app:PASSWORD@localhost:3306/USER_rentalhub?allowPublicKeyRetrieval=true
JWT_SECRET=REPLACE-WITH-64-RANDOM-CHARACTERS
JWT_TTL_HOURS=168
CORS_ORIGINS=https://example.com
AUTO_MIGRATE=false
JOBS_ENABLED=false
TRUST_PROXY=1
```

- `JWT_SECRET` signs sign-in sessions. Generate it with `openssl rand -base64 48` in *Terminal*, or use a 64-character password from a password generator. Changing it later signs everyone out.
- `AUTO_MIGRATE=false`: Passenger can start several copies of the app at once, so you apply migrations yourself, once, after each update.
- `JOBS_ENABLED=false`: Passenger stops apps that sit idle, so the hourly job runs from cron instead (step 6).
- `TRUST_PROXY` is set properly in step 7, after the first sign-in.

Then right-click `.env` → **Change Permissions** → `600`, so that only your account can read it.

Keep these settings in `.env`, not in the *Environment variables* list of Setup Node.js App. The cron job reads only `.env`, and a variable set in both places takes its value from the list.

### Create the application

Open **Setup Node.js App** → **Create Application**:

| Field | Value |
|-------|-------|
| Node.js version | 22.x (20.12 or newer) |
| Application mode | Production |
| Application root | `rentalhub-api` |
| Application URL | `api.example.com` |
| Application startup file | `app.cjs` |
| Passenger log file (if shown) | `/home/USER/logs/rentalhub-api.log` |

Click **Create**, then on the application's page:

1. Click **Run NPM Install**. This installs the API's dependencies (about 40 MB) into the app's virtual environment.
2. Click **Run JS script**, choose `prod:migrate` and run it. It should report `Database migrations applied.`
3. Click **Restart**.
4. Open `https://api.example.com/health`. It should show `{"status":"ok"}`.

If you prefer SSH: copy the command under *Enter to the virtual environment* at the top of the application's page, run it, then run `npm install` and `npm run prod:migrate`, and click **Restart**.

## 5. Deploy the web app

1. In **File Manager**, upload `rentalhub-web.tar.gz` to `/home/USER` and **Extract** it there. This creates `/home/USER/rentalhub-web`, which contains `app.cjs` and a `standalone` folder. Delete the `.tar.gz`.
2. In **Setup Node.js App** → **Create Application**:

   | Field | Value |
   |-------|-------|
   | Node.js version | the same as the API |
   | Application mode | Production |
   | Application root | `rentalhub-web` |
   | Application URL | `example.com` |
   | Application startup file | `app.cjs` |
   | Passenger log file (if shown) | `/home/USER/logs/rentalhub-web.log` |

3. Click **Create**. Skip *Run NPM Install*: the package already contains everything the web app needs.
4. Open `https://example.com`. You should see the RentalHub landing page.

**Create your account:** open `https://example.com/register` and register your organization. The first user becomes its owner and can invite the team under *Settings → Team*.

To try the app with sample data first, run the `prod:seed` script on the API (step 4). It creates a demo business center whose accounts all use the password `demo12345`. Don't do this on a site the public can reach, or change those passwords straight away.

## 6. Schedule the lease job

Once an hour, the API marks leases past their end date as expired and brings room statuses up to date. With `JOBS_ENABLED=false`, cron runs this job.

Open **Cron Jobs**, choose *Once Per Hour (0 \* \* \* \*)* under *Common Settings*, and enter this command:

```bash
/bin/bash -c 'source /home/USER/nodevenv/rentalhub-api/22/bin/activate && cd /home/USER/rentalhub-api && node dist/run-jobs.js' >> /home/USER/rentalhub-api/jobs.log 2>&1
```

The part from `source` to `rentalhub-api` is the *Enter to the virtual environment* command shown at the top of the API's page in Setup Node.js App. Copy yours from there: the `22` folder matches the Node.js version you chose. After the next full hour, `jobs.log` should contain a line like `[job:lease-lifecycle] done in 34 ms`.

## 7. Set `TRUST_PROXY` to the server's address

The API limits sign-in attempts per visitor, by IP address. On cPanel, the web app reaches the API through `https://api.example.com`. With `TRUST_PROXY=1`, every request through the website therefore appears to come from the server itself, and all visitors share one limit of 20 sign-in attempts per 15 minutes. To fix that, tell the API which address the website reaches it from:

1. Sign in once on `https://example.com`.
2. Open the API's log: the *Passenger log file* from step 4, or `stderr.log` in `/home/USER/rentalhub-api` if your cPanel had no such field. Find the last line containing `POST /api/v1/auth/login`. The first IP address on that line, just before `- -`, is the server's own address.
3. In `rentalhub-api/.env`, set `TRUST_PROXY=loopback,THAT-ADDRESS`, for example `TRUST_PROXY=loopback,203.0.113.10`, and click **Restart** on the API.
4. Sign in again. The new login line should now show your own public IP address there.

With this setting, the API accepts a forwarded visitor address only from the server itself, so a visitor can't fake one by calling the API directly.

## Updating to a new version

1. On your computer, pull the new code and build both packages again (step 1).
2. **API:** in File Manager, delete `rentalhub-api/dist` and `rentalhub-api/drizzle`. Keep `.env`. Upload and extract the new `rentalhub-api.tar.gz` into `/home/USER`. Click **Run NPM Install**, then **Run JS script** → `prod:migrate`, then **Restart**.
3. **Web app:** delete `rentalhub-web/standalone`, upload and extract the new `rentalhub-web.tar.gz` into `/home/USER`, and click **Restart**.

Back up the database first under **Backup** or in **phpMyAdmin** → *Export*.

## Troubleshooting

| Symptom | Cause and fix |
|---------|---------------|
| "We're sorry, but something went wrong" or error 503 | The app failed to start. Read its log (step 4), or `stderr.log` in the application folder. |
| Log says `Invalid environment configuration` | A value in `.env` is missing or wrong; the message names it. `JWT_SECRET must be set in production` means you kept the example secret. |
| `Access denied for user` | The user isn't added to the database with ALL PRIVILEGES (step 2), the password is wrong, or its special characters aren't URL-encoded. |
| `Server requested authentication using caching_sha2_password, which needs the server's RSA public key` | Add `?allowPublicKeyRetrieval=true` to the end of `DATABASE_URL`. |
| `ECONNREFUSED` on port 3306 | Use the database socket instead of TCP: `mysql://USER_app:PASSWORD@localhost/USER_rentalhub?socketPath=/var/lib/mysql/mysql.sock`. Your host can confirm the socket path. |
| Sign-in seems to work, then you are back at the login page | The site isn't on HTTPS, so the browser drops the secure session cookie. Finish step 3. |
| Pages load, but every action fails with a network or 404 error | The web package was built with the wrong `BACKEND_URL`. Check `https://api.example.com/health`, then rebuild the web package with the right address. |
| *Run NPM Install* complains about a `node_modules` folder | Setup Node.js App keeps dependencies in its own folder and links it in as `node_modules`. Delete the `node_modules` folder from the application root and run it again. |
| `out of memory` or WebAssembly allocation errors in the log | The account's memory limit is too low for Node.js. Ask your host to raise it (see Requirements). |
| Too many sign-in attempts for everyone at once | `TRUST_PROXY` still has the default value; see step 7. |
| `example.com` shows an old page or a cPanel default page | Files left in `public_html` are served first; see step 3. |
| Expired leases aren't marked as expired | Check that the cron job runs, and read `rentalhub-api/jobs.log`. |

## Security checklist

- Both app folders sit in `/home/USER`, outside `public_html`, and `.env` has permissions `600`.
- `JWT_SECRET` is long and random, and the demo accounts (if you seeded them) are gone or have new passwords.
- HTTPS is forced on both domains. The API also sends an HSTS header.
- `CORS_ORIGINS` lists only your own site.
- Database backups are scheduled in cPanel, or exported regularly from phpMyAdmin.
