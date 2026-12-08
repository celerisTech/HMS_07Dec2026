# Installation Guide

## Prerequisites

- **Node.js**: Version 18.0.0 or higher
- **npm**: Version 9.0.0 or higher
- **MySQL**: Version 8.0 or higher
- **Git**: For cloning the repository (optional)

## Development Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Database Configuration

Create a MySQL database:

```sql
CREATE DATABASE hospital_db;
```

### 3. Environment Variables

Create a `.env` file in the project root:

```env
# Database
DATABASE_URL="mysql://username:password@localhost:3306/hospital_db"

# Application
NEXT_PUBLIC_API_URL="http://localhost:3000/api"
NODE_ENV="development"

# Optional: Backend API (if deployed separately)
BACKEND_API_URL="http://localhost:4000"
```

**Key Variables**:
- `DATABASE_URL` - MySQL connection string
- `NEXT_PUBLIC_API_URL` - Frontend API endpoint

### 4. Run Database Migrations

```bash
npx prisma generate
npx prisma migrate dev
```

This will:
- Generate Prisma Client
- Create database tables
- Apply all migrations

### 5. Start Development Server

```bash
npm run dev
```

The application will start at:
- **Frontend**: http://localhost:3000
- **Electron Desktop**: Launches automatically

## Production Build

### Desktop Application

Build the Windows installer:

```bash
npm run dist:win
```

**Output Location**: `release/` directory

The installer will include:
- Electron application
- Next.js build
- Required dependencies

**Installation**: Run the `.exe` file on Windows 10/11 machines.

### Backend API Deployment (Railway)

For deploying the backend API separately:

#### 1. Navigate to Backend Directory

```bash
cd backend-temp/debug-backend
```

#### 2. Configure Environment

Create `.env` in the backend directory:

```env
DATABASE_URL="mysql://user:pass@host:port/database"
PORT=4000
NODE_ENV="production"
CORS_ORIGIN="https://your-frontend-url.com"
JWT_SECRET="your-secret-key"
```

#### 3. Deploy to Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

#### 4. Run Migrations

```bash
railway run npx prisma migrate deploy
```

#### 5. Verify Deployment

Check health endpoint:
```
GET https://your-backend.railway.app/health
```

## Environment-Specific Configuration

### Development (.env)
```env
DATABASE_URL="mysql://localhost:3306/hospital_dev"
NODE_ENV="development"
```

### Production (.env.production)
```env
DATABASE_URL="mysql://production-host:3306/hospital_prod"
NODE_ENV="production"
NEXT_PUBLIC_API_URL="https://api.yourhospital.com/api"
```

## Database Setup

### Local MySQL

```bash
# Start MySQL service
# Windows: Services > MySQL

# Connect to MySQL
mysql -u root -p

# Create database
CREATE DATABASE hospital_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# Create user (optional)
CREATE USER 'hospital_user'@'localhost' IDENTIFIED BY 'password';
GRANT ALL PRIVILEGES ON hospital_db.* TO 'hospital_user'@'localhost';
FLUSH PRIVILEGES;
```

### Remote MySQL (Production)

Use connection string format:
```
mysql://username:password@host:port/database?ssl=true
```

## Common Issues & Troubleshooting

### Issue: Prisma Client Not Generated

**Solution**:
```bash
npx prisma generate
```

### Issue: Database Connection Failed

**Check**:
- MySQL service is running
- Connection string is correct
- Database exists
- Username/password are correct
- Firewall allows MySQL port (3306)

### Issue: Build Errors During Desktop Build

**Solution**:
```bash
# Clean build
rm -rf node_modules dist-electron release .next
npm install
npm run build
npm run dist:win
```

### Issue: Port Already in Use

**Solution**:
```bash
# Kill process on port 3000
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

## Updating Desktop Application

### For Developers

1. Pull latest changes
2. Install dependencies: `npm install`
3. Run migrations: `npx prisma migrate dev`
4. Rebuild: `npm run dist:win`

### For End Users

1. Uninstall old version (optional)
2. Run new installer
3. Database is preserved (if using same location)

## Additional Commands

```bash
# View database in browser
npx prisma studio

# Reset database (WARNING: deletes all data)
npx prisma migrate reset

# Generate Prisma Client only
npx prisma generate

# Check migrations status
npx prisma migrate status

# Format Prisma schema
npx prisma format
```

## Next Steps

After installation:
1. Create admin user via `/register-user` page
2. Configure database settings in the application
3. Start registering patients and employees
4. Refer to [USER_GUIDE.md](./USER_GUIDE.md) for feature usage

---

For architecture details, see [ARCHITECTURE.md](./ARCHITECTURE.md)  
For API reference, see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
