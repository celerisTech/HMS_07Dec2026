# API Documentation

## Base URL

- **Development**: `http://localhost:3000/api`
- **Production (Backend)**: Configure via `NEXT_PUBLIC_API_URL` environment variable

## Authentication

Currently, authentication is disabled for the desktop application. Most endpoints do not require authentication tokens. When enabled, use Bearer token authentication:

```
Authorization: Bearer <token>
```

---

## Authentication Endpoints

### POST `/api/auth/login`
User login and authentication.

**Request Body**:
```json
{
  "username": "string",
  "password": "string"
}
```

**Response**:
```json
{
  "success": true,
  "token": "jwt_token",
  "user": {
    "id": "uuid",
    "username": "string",
    "role": "ADMIN | DOCTOR | EMPLOYEE"
  }
}
```

### POST `/api/auth/register`
Register a new user.

**Request Body**:
```json
{
  "username": "string",
  "email": "string (optional)",
  "password": "string",
  "role": "ADMIN | DOCTOR | EMPLOYEE (optional)"
}
```

### GET `/api/auth/me`
Get current authenticated user details.

### POST `/api/auth/logout`
Logout current user.

---

## Patient Endpoints

### GET `/api/patients`
List patients with optional search and pagination.

**Query Parameters**:
- `search` - Search by name or patient ID
- `page` - Page number (default: 1)
- `limit` - Results per page (default: 10)

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "patientId": "P-00001",
      "firstName": "string",
      "lastName": "string",
      "gender": "string",
      "phone": "string",
      "age": number
    }
  ],
  "total": number
}
```

### POST `/api/patients`
Create a new patient record.

**Request Body**:
```json
{
  "firstName": "string",
  "lastName": "string",
  "dateOfBirth": "ISO date",
  "gender": "Male | Female | Other",
  "bloodGroup": "A_POSITIVE | B_POSITIVE | ...",
  "phone": "string",
  "email": "string (optional)",
  "address": "string (optional)",
  ...
}
```

### GET `/api/patients/:id`
Get patient details by ID.

### PUT `/api/patients/:id`
Update patient information.

### DELETE `/api/patients/:id`
Delete a patient record.

---

## Employee Endpoints

### GET `/api/employees`
List employees with optional filters.

**Query Parameters**:
- `type` - Filter by employee type (DOCTOR, NURSE, etc.)
- `status` - Filter by employment status
- `search` - Search by name or employee code

### POST `/api/employees`
Create a new employee record.

**Request Body**:
```json
{
  "firstName": "string",
  "lastName": "string",
  "employeeType": "DOCTOR | NURSE | RECEPTIONIST | ...",
  "phone": "string",
  "dateOfJoining": "ISO date",
  "specialization": "string (for doctors)",
  ...
}
```

### GET `/api/employees/available-doctors`
Get list of available doctors with their schedules.

**Query Parameters**:
- `dayOfWeek` - Filter by day (MONDAY, TUESDAY, etc.)

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "firstName": "string",
      "lastName": "string",
      "specialization": "string",
      "availability": [
        {
          "dayOfWeek": "MONDAY",
          "startTime": "09:00",
          "endTime": "17:00",
          "maxTokens": 30
        }
      ]
    }
  ]
}
```

### GET `/api/employees/:id`
Get employee details by ID.

### PUT `/api/employees/:id`
Update employee information.

### POST `/api/employees/:id/availability`
Update doctor availability schedule.

**Request Body**:
```json
[
  {
    "dayOfWeek": "MONDAY",
    "startTime": "09:00",
    "endTime": "17:00",
    "maxTokens": 30,
    "isAvailable": true
  }
]
```

### DELETE `/api/employees/:id`
Delete an employee record.

---

## OP Visit Endpoints

### GET `/api/op/visits`
List outpatient visits with filters.

**Query Parameters**:
- `date` - Filter by visit date
- `doctorId` - Filter by doctor
- `patientId` - Filter by patient
- `status` - Filter by status

### POST `/api/op/visits`
Register a new OP visit.

**Request Body**:
```json
{
  "patientId": "uuid",
  "doctorId": "uuid",
  "visitDate": "ISO date",
  "visitType": "NEW | FOLLOW_UP | REVIEW",
  "chiefComplaint": "string (optional)",
  "billingItems": [
    {
      "description": "Consultation Fee",
      "amount": 500,
      "paymentMode": "CASH | UPI | CARD"
    }
  ]
}
```

### GET `/api/op/visits/:id`
Get OP visit details by ID.

### PATCH `/api/op/visits/:id`
Update OP visit information.

### DELETE `/api/op/visits/:id`
Delete an OP visit record.

### GET `/api/op/visits/next-token`
Get next available token number for a doctor on a specific date.

**Query Parameters**:
- `doctorId` - Doctor UUID
- `date` - Visit date (ISO format)

**Response**:
```json
{
  "success": true,
  "tokenNumber": 15
}
```

### POST `/api/op/prescriptions`
Create prescription for an OP visit.

### GET `/api/op/prescriptions/:visitId`
Get prescriptions for a visit.

### GET `/api/op/daily-collection`
Get daily fee collection data.

**Query Parameters**:
- `startDate` - Start date (ISO format)
- `endDate` - End date (ISO format)

---

## Dashboard Endpoints

### GET `/api/dashboard/stats`
Get dashboard statistics.

**Response**:
```json
{
  "success": true,
  "data": {
    "totalPatients": number,
    "totalEmployees": number,
    "todayOPVisits": number,
    "activeIPAdmissions": number,
    "todayRevenue": number
  }
}
```

### GET `/api/dashboard/analytics`
Get detailed analytics data.

---

## Billing Endpoints

### GET `/api/bills`
List all bills with filters.

**Query Parameters**:
- `billType` - OP or IP
- `paymentStatus` - pending, paid, partial
- `startDate`, `endDate` - Date range

### GET `/api/bills/:id`
Get bill details by ID.

---

## Error Response Format

All API errors follow this format:

```json
{
  "success": false,
  "error": "Error message here",
  "code": "ERROR_CODE (optional)"
}
```

## HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `404` - Not Found
- `500` - Internal Server Error

---

For more details on the system architecture, see [ARCHITECTURE.md](./ARCHITECTURE.md)
