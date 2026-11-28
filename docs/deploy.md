# Deploying BootBuddy OS

Everything below runs in **Cloud Shell** (the `>_` icon at the top right of the Google Cloud console), in project `bootbuddy-os`. Paste one block at a time. Commands that need a secret ask you for it privately; never paste a secret into chat, an email or this repository.

## One-time setup

### 0. Settings used by every block

```bash
gcloud config set project bootbuddy-os
export REGION=europe-west2
export INSTANCE=bootbuddy-os-db
export CONN=bootbuddy-os:$REGION:$INSTANCE
export SA=bootbuddy-os-app@bootbuddy-os.iam.gserviceaccount.com
```

If Cloud Shell restarts, paste this block again before carrying on.

### 1. Database (about 10 minutes to create)

```bash
gcloud sql instances create $INSTANCE \
  --database-version=POSTGRES_16 --edition=ENTERPRISE --tier=db-f1-micro \
  --region=$REGION --storage-size=10GB --storage-auto-increase \
  --backup-start-time=02:00 --retained-backups-count=30 \
  --enable-point-in-time-recovery --retained-transaction-log-days=7 \
  --deletion-protection

gcloud sql databases create bootbuddy --instance=$INSTANCE

# Creates the app's database user with a random password and stores the
# connection string straight in Secret Manager. You never see the password.
DB_PASSWORD=$(openssl rand -hex 24)
gcloud sql users create app --instance=$INSTANCE --password="$DB_PASSWORD"
printf 'postgres://app:%s@localhost/bootbuddy?host=/cloudsql/%s' "$DB_PASSWORD" "$CONN" \
  | gcloud secrets create database-url --data-file=-
unset DB_PASSWORD
```

`db-f1-micro` is the smallest tier and is plenty for now. Daily backups are kept for 30 days, and point-in-time recovery covers the last 7.

### 2. Sign-in secrets

```bash
openssl rand -base64 32 | tr -d '\n' | gcloud secrets create auth-secret --data-file=-

read -r -p "Google OAuth client ID: " V; printf '%s' "$V" | gcloud secrets create auth-google-id --data-file=-; unset V
read -rs -p "Google OAuth client secret (hidden): " V; echo; printf '%s' "$V" | gcloud secrets create auth-google-secret --data-file=-; unset V
```

The client ID and secret come from Google Auth Platform, Clients, the "Web application" client.

### 3. The app's own service account

```bash
gcloud iam service-accounts create bootbuddy-os-app --display-name="BootBuddy OS app"
for ROLE in roles/cloudsql.client roles/secretmanager.secretAccessor; do
  gcloud projects add-iam-policy-binding bootbuddy-os --member="serviceAccount:$SA" --role=$ROLE --condition=None
done
```

### 4. Get the code into Cloud Shell

```bash
gh auth login            # choose GitHub.com, HTTPS, log in with a browser
gh repo clone tomfoleydigital/bootbuddyos && cd bootbuddyos
```

## Every release

### 5. Deploy

```bash
cd ~/bootbuddyos && git pull
read -r -p "Your email (first admin): " ADMIN
gcloud run deploy bootbuddy-os --source . --region=$REGION \
  --service-account=$SA --add-cloudsql-instances=$CONN \
  --set-secrets=DATABASE_URL=database-url:latest,AUTH_SECRET=auth-secret:latest,AUTH_GOOGLE_ID=auth-google-id:latest,AUTH_GOOGLE_SECRET=auth-google-secret:latest \
  --set-env-vars=BOOTSTRAP_ADMIN_EMAIL=$ADMIN,DATABASE_POOL_MAX=5 \
  --allow-unauthenticated --min-instances=0 --max-instances=3 --memory=512Mi
```

`--allow-unauthenticated` lets the sign-in page load. The app itself refuses everyone who isn't on its allow-list. The first time, Cloud Shell may ask to create an Artifact Registry repository: answer yes.

### 6. Apply database changes

The first time:

```bash
IMAGE=$(gcloud run services describe bootbuddy-os --region=$REGION --format='value(spec.template.spec.containers[0].image)')
gcloud run jobs create bootbuddy-os-migrate --image=$IMAGE --region=$REGION \
  --service-account=$SA --set-cloudsql-instances=$CONN \
  --set-secrets=DATABASE_URL=database-url:latest \
  --command=node --args=scripts/migrate.mjs
gcloud run jobs execute bootbuddy-os-migrate --region=$REGION --wait
```

After later releases that change the database:

```bash
IMAGE=$(gcloud run services describe bootbuddy-os --region=$REGION --format='value(spec.template.spec.containers[0].image)')
gcloud run jobs update bootbuddy-os-migrate --image=$IMAGE --region=$REGION
gcloud run jobs execute bootbuddy-os-migrate --region=$REGION --wait
```

### 7. Let Google send people back to the app (first time only)

```bash
gcloud run services describe bootbuddy-os --region=$REGION --format='value(status.url)'
```

In Google Auth Platform, open Clients, then the web client, and add:

- Authorised JavaScript origin: the URL above
- Authorised redirect URI: the URL above followed by `/api/auth/callback/google`

Under Audience, choose **External** (freelancers such as the designer aren't on your Google Workspace) and **Publish app**. Basic sign-in (name and email) needs no review from Google.

### 8. Check

Open the URL and sign in with the email you gave in step 5. You become the first admin. Anyone else is refused until an admin adds them.

`<URL>/api/health` should return `{"ok":true}`.
