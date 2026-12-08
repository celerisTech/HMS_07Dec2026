# Database Setup Guide

## Prerequisites
✅ MySQL80 is already running on your system

## Step 1: Create `.env` file

Create a file named `.env` in the project root directory with the following content:

```env
# Database Configuration
# Format: mysql://USER:PASSWORD@HOST:PORT/DATABASE
DATABASE_URL="mysql://root:YOUR_PASSWORD@localhost:3306/hospital_management"

# JWT Secret (change this to a secure random string in production)
JWT_SECRET="your-secret-key-change-this-in-production"

# Node Environment
NODE_ENV="development"
```

**Replace `YOUR_PASSWORD` with your actual MySQL root password.**

## Step 2: Create the Database

Open MySQL Command Line or MySQL Workbench and run:

```sql
CREATE DATABASE IF NOT EXISTS hospital_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Or use this PowerShell command (replace `YOUR_PASSWORD`):

```powershell
mysql -u root -pYOUR_PASSWORD -e "CREATE DATABASE IF NOT EXISTS hospital_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

## Step 3: Generate Prisma Client

After creating the `.env` file, run:

```powershell
npx prisma generate
```

## Step 4: Create Database Tables

Run one of these commands:

### Option A: Using Prisma DB Push (Recommended for development)
```powershell
npx prisma db push
```

### Option B: Using Prisma Migrate (Recommended for production)
```powershell
npx prisma migrate dev --name init
```

## Step 5: Verify Connection

Test the database connection:

```powershell
npx prisma db pull
```

## Troubleshooting

### If you get "Access denied" error:
- Verify your MySQL password is correct
- Make sure MySQL80 service is running: `Get-Service MySQL80`

### If you get "Unknown database" error:
- Make sure you created the database in Step 2

### If you get "Can't connect to MySQL server":
- Check if MySQL is running on port 3306
- Verify firewall settings

## Quick Setup Script

Here's a PowerShell script to automate the setup:

```powershell
# Replace these variables
$MYSQL_USER = "root"
$MYSQL_PASSWORD = "YOUR_PASSWORD"
$DB_NAME = "hospital_management"

# Create database
mysql -u $MYSQL_USER -p$MYSQL_PASSWORD -e "CREATE DATABASE IF NOT EXISTS $DB_NAME CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# Generate Prisma Client
npx prisma generate

# Push schema to database
npx prisma db push

# Open Prisma Studio to view database
npx prisma studio
```
