# Database TLS / SSL Configuration Guide [H4]

This document explains how to enable end-to-end TLS / SSL encryption between the Next.js / Electron Hospital Management System (HMS) and the remote MySQL database server.

---

## 1. Current Status & Non-Breaking Behavior

By default, the application checks whether the database host is remote (`103.91.187.161` or any non-localhost IP). If remote and TLS parameters are not present in `DATABASE_URL`, a startup warning is logged:

```text
[Security Warning] Remote MySQL host detected without enforced TLS/SSL encryption.
```

To avoid breaking live hospital connectivity, **TLS is NOT forced by default**. It can be enabled seamlessly through standard connection string parameters or environment variables once the MySQL server has SSL certificates active.

---

## 2. Enabling TLS on the Remote MySQL Server

Ensure the MySQL server on `103.91.187.161` has SSL enabled:

1. **Verify SSL capability**:
   ```sql
   SHOW VARIABLES LIKE '%ssl%';
   -- Check that have_ssl is 'YES'
   ```

2. **Generate or place CA and server certificates**:
   Place `ca.pem`, `server-cert.pem`, and `server-key.pem` into MySQL directory (e.g., `/etc/mysql/ssl/` or `C:\ProgramData\MySQL\MySQL Server 8.0\Data\`).

3. **Configure `my.cnf` / `my.ini`**:
   ```ini
   [mysqld]
   ssl_ca=/etc/mysql/ssl/ca.pem
   ssl_cert=/etc/mysql/ssl/server-cert.pem
   ssl_key=/etc/mysql/ssl/server-key.pem
   require_secure_transport=ON
   ```
   Restart the MySQL server.

---

## 3. Configuring the HMS Client for Enforced TLS

Once the MySQL server supports SSL, configure the client in `.env.local` or Electron Keytar:

### Option A: Standard Remote SSL with Public / Self-Signed CA
Append `?sslmode=require` or `?sslaccept=strict` to the connection string:
```env
DATABASE_URL="mysql://hms_user:your_password@103.91.187.161:3306/hms_db?sslmode=require"
```

### Option B: Custom CA Certificate
If using a custom private CA certificate:
```env
DATABASE_URL="mysql://hms_user:your_password@103.91.187.161:3306/hms_db?sslmode=require&sslcert=/path/to/ca.pem"
```

### Option C: Development and Non-TLS Fallback
If connecting directly inside an isolated VPN or local network tunnel:
```env
DATABASE_URL="mysql://hms_user:your_password@127.0.0.1:3306/hms_db"
```
Localhost connections do not trigger the remote TLS warning.
