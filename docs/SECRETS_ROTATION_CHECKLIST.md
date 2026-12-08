# Manual Secrets Rotation & Git History Purge Checklist

> [!WARNING]
> These actions must be performed manually by the repository owner/administrator.
> Do **NOT** run these commands on an active production database or without taking an external backup first.

---

## 1. Remote MySQL Database Password Rotation

Because previous database credentials were committed in repository history and packaged in earlier release builds:

1. **Log in to your MySQL server** via administrative CLI or provider console:
   ```bash
   mysql -h <DB_HOST> -P <DB_PORT> -u root -p
   ```
2. **Rotate the application database user password**:
   ```sql
   -- Replace <DB_USER> and <NEW_STRONG_PASSWORD> with your user and a new random 32+ char password:
   ALTER USER '<DB_USER>'@'%' IDENTIFIED BY '<NEW_STRONG_PASSWORD>';
   FLUSH PRIVILEGES;
   ```
3. **Verify the new password**:
   ```bash
   mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p'<NEW_STRONG_PASSWORD>' <DB_NAME> -e "SELECT 1;"
   ```
4. **Update Keytar in Electron client**:
   - On the Electron application startup screen, navigate to **Help → Database Settings** (or trigger the setup window).
   - Enter the new `DATABASE_URL` with the updated password.
   - Keytar will securely store it in Windows Credential Manager without writing plaintext files to disk.

---

## 2. API Key Rotation (Gemini & MSG91)

### Google Gemini API Key
1. Go to **Google AI Studio API Keys**: https://aistudio.google.com/app/apikey
2. Locate the existing key that was used in development.
3. Click **Delete** or **Disable** to revoke it.
4. Click **Create API Key**, copy the new key, and paste it into your local development `.env.local`:
   ```bash
   GEMINI_API_KEY="<NEW_GEMINI_KEY>"
   ```

### MSG91 SMS Auth Key
1. Log in to the **MSG91 Dashboard**: https://control.msg91.com/
2. Go to **User Profile / Settings → API Keys / Authkey**.
3. Delete or regenerate the active auth key.
4. Update your local development `.env.local`:
   ```bash
   MSG91_AUTH_KEY="<NEW_MSG91_AUTHKEY>"
   MSG91_TEMPLATE_ID="<TEMPLATE_ID>"
   ```

---

## 3. Git History Purging (Scrubbing Historical Commits)

Because `.env`, database dumps, and uploads were previously committed, untracking them only removes them from the current commit. Their historical content remains in `.git`. Follow these steps to purge them permanently from git history.

### Option A: Using `git-filter-repo` (Recommended)

1. **Install `git-filter-repo`** (requires Python 3):
   ```bash
   pip install git-filter-repo
   ```
2. **Create a fresh mirror clone of your repository** (never run directly on your working copy without a backup):
   ```bash
   git clone --mirror <YOUR_GIT_REPO_URL> hms-repo-mirror.git
   cd hms-repo-mirror.git
   ```
3. **Run `git-filter-repo` to permanently remove sensitive paths**:
   ```bash
   git-filter-repo --invert-paths \
     --path .env \
     --path .env.local \
     --path .env.production \
     --path-glob ".env*" \
     --path-glob "Dump*" \
     --path-glob "*.sql" \
     --path-glob "scripts/debug/*" \
     --path-glob "tmp/*" \
     --path-glob "public/uploads/*" \
     --path .test_doctor_change.js
   ```
4. **Expire reflogs and prune dead objects**:
   ```bash
   git reflog expire --expire=now --all
   git gc --prune=now --aggressive
   ```
5. **Force-push clean history back to remote**:
   ```bash
   git push origin --force --all
   git push origin --force --tags
   ```

---

### Option B: Using BFG Repo-Cleaner

1. **Download BFG jar** from https://rtyley.github.io/bfg-repo-cleaner/
2. **Mirror clone**:
   ```bash
   git clone --mirror <YOUR_GIT_REPO_URL> hms-repo-mirror.git
   ```
3. **Purge files and folders**:
   ```bash
   java -jar bfg.jar --delete-files ".env*" hms-repo-mirror.git
   java -jar bfg.jar --delete-files "*.sql" hms-repo-mirror.git
   java -jar bfg.jar --delete-folders "Dump20261013" hms-repo-mirror.git
   java -jar bfg.jar --delete-folders "uploads" hms-repo-mirror.git
   java -jar bfg.jar --delete-folders "tmp" hms-repo-mirror.git
   java -jar bfg.jar --delete-files ".test_doctor_change.js" hms-repo-mirror.git
   ```
4. **Expire and garbage collect**:
   ```bash
   cd hms-repo-mirror.git
   git reflog expire --expire=now --all
   git gc --prune=now --aggressive
   git push origin --force --all
   ```

---

## 4. Verification Checklist

- [ ] Remote database user password rotated on MySQL server
- [ ] New credentials saved in Electron Keytar via setup screen
- [ ] Gemini API key revoked and regenerated
- [ ] MSG91 auth key revoked and regenerated
- [ ] Git history purged using `git-filter-repo` or BFG
- [ ] Remote repository force-pushed with sanitized history
- [ ] All team members instructed to clone fresh copies
