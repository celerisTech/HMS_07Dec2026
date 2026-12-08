# API Access Matrix

> Hospital Management System (HMS) — Route-by-Route Role-Based Access Control Matrix (RBAC)

Audit finding references: [C1, C2, C3]

| API Route | HTTP Method | Allowed Roles / Access | Source File |
|---|---|---|---|
| `/api/admin/asset-categories` | **GET** | ADMIN | `app/api/admin/asset-categories/route.ts` |
| `/api/admin/asset-categories` | **POST** | ADMIN | `app/api/admin/asset-categories/route.ts` |
| `/api/admin/asset-item-types` | **GET** | ADMIN | `app/api/admin/asset-item-types/route.ts` |
| `/api/admin/asset-item-types` | **POST** | ADMIN | `app/api/admin/asset-item-types/route.ts` |
| `/api/admin/asset-subcategories` | **GET** | ADMIN | `app/api/admin/asset-subcategories/route.ts` |
| `/api/admin/asset-subcategories` | **POST** | ADMIN | `app/api/admin/asset-subcategories/route.ts` |
| `/api/admin/assets` | **GET** | ADMIN | `app/api/admin/assets/route.ts` |
| `/api/admin/assets` | **POST** | ADMIN | `app/api/admin/assets/route.ts` |
| `/api/admin/assets/[id]` | **DELETE** | ADMIN | `app/api/admin/assets/[id]/route.ts` |
| `/api/admin/assets/[id]` | **GET** | ADMIN | `app/api/admin/assets/[id]/route.ts` |
| `/api/admin/assets/[id]` | **PUT** | ADMIN | `app/api/admin/assets/[id]/route.ts` |
| `/api/admin/assets/[id]/assign` | **POST** | ADMIN | `app/api/admin/assets/[id]/assign/route.ts` |
| `/api/admin/assets/[id]/dispose` | **POST** | ADMIN | `app/api/admin/assets/[id]/dispose/route.ts` |
| `/api/admin/assets/[id]/maintenance` | **GET** | ADMIN | `app/api/admin/assets/[id]/maintenance/route.ts` |
| `/api/admin/assets/[id]/maintenance` | **PATCH** | ADMIN | `app/api/admin/assets/[id]/maintenance/route.ts` |
| `/api/admin/assets/[id]/maintenance` | **POST** | ADMIN | `app/api/admin/assets/[id]/maintenance/route.ts` |
| `/api/admin/assets/[id]/renew` | **POST** | ADMIN | `app/api/admin/assets/[id]/renew/route.ts` |
| `/api/admin/assets/[id]/return` | **POST** | ADMIN | `app/api/admin/assets/[id]/return/route.ts` |
| `/api/admin/assets/amc` | **GET** | ADMIN | `app/api/admin/assets/amc/route.ts` |
| `/api/admin/assets/bulk-renew` | **POST** | ADMIN | `app/api/admin/assets/bulk-renew/route.ts` |
| `/api/admin/assets/reports` | **GET** | ADMIN | `app/api/admin/assets/reports/route.ts` |
| `/api/admin/departments` | **DELETE** | ADMIN | `app/api/admin/departments/route.ts` |
| `/api/admin/departments` | **GET** | ADMIN | `app/api/admin/departments/route.ts` |
| `/api/admin/departments` | **POST** | ADMIN | `app/api/admin/departments/route.ts` |
| `/api/admin/departments` | **PUT** | ADMIN | `app/api/admin/departments/route.ts` |
| `/api/admin/diagnostics` | **GET** | ADMIN | `app/api/admin/diagnostics/route.ts` |
| `/api/admin/diagnostics` | **POST** | ADMIN | `app/api/admin/diagnostics/route.ts` |
| `/api/admin/diagnostics/[id]` | **DELETE** | ADMIN | `app/api/admin/diagnostics/[id]/route.ts` |
| `/api/admin/diagnostics/[id]` | **PATCH** | ADMIN | `app/api/admin/diagnostics/[id]/route.ts` |
| `/api/admin/diagnostics/0-9a-f/[id]` | **DELETE** | ADMIN | `app/api/admin/diagnostics/0-9a-f/[id]/route.ts` |
| `/api/admin/diagnostics/0-9a-f/[id]` | **PATCH** | ADMIN | `app/api/admin/diagnostics/0-9a-f/[id]/route.ts` |
| `/api/admin/hospital-settings` | **GET** | ADMIN | `app/api/admin/hospital-settings/route.ts` |
| `/api/admin/hospital-settings` | **POST** | ADMIN | `app/api/admin/hospital-settings/route.ts` |
| `/api/admin/locations` | **GET** | ADMIN | `app/api/admin/locations/route.ts` |
| `/api/admin/suppliers` | **GET** | ADMIN | `app/api/admin/suppliers/route.ts` |
| `/api/admin/suppliers` | **POST** | ADMIN | `app/api/admin/suppliers/route.ts` |
| `/api/admin/suppliers/[id]` | **DELETE** | ADMIN | `app/api/admin/suppliers/[id]/route.ts` |
| `/api/admin/suppliers/[id]` | **GET** | ADMIN | `app/api/admin/suppliers/[id]/route.ts` |
| `/api/admin/suppliers/[id]` | **PUT** | ADMIN | `app/api/admin/suppliers/[id]/route.ts` |
| `/api/admin/suppliers/[id]/amc-assets` | **GET** | ADMIN | `app/api/admin/suppliers/[id]/amc-assets/route.ts` |
| `/api/admin/suppliers/amc` | **GET** | ADMIN | `app/api/admin/suppliers/amc/route.ts` |
| `/api/admin/treatments` | **DELETE** | ADMIN | `app/api/admin/treatments/route.ts` |
| `/api/admin/treatments` | **GET** | ADMIN | `app/api/admin/treatments/route.ts` |
| `/api/admin/treatments` | **POST** | ADMIN | `app/api/admin/treatments/route.ts` |
| `/api/admin/treatments` | **PUT** | ADMIN | `app/api/admin/treatments/route.ts` |
| `/api/ai/clinical-expand` | **POST** | AUTHENTICATED (*) | `app/api/ai/clinical-expand/route.ts` |
| `/api/auth/forgot-password` | **POST** | PUBLIC | `app/api/auth/forgot-password/route.ts` |
| `/api/auth/login` | **POST** | PUBLIC | `app/api/auth/login/route.ts` |
| `/api/auth/logout` | **POST** | PUBLIC | `app/api/auth/logout/route.ts` |
| `/api/auth/me` | **GET** | AUTHENTICATED (*) | `app/api/auth/me/route.ts` |
| `/api/auth/register` | **POST** | ADMIN | `app/api/auth/register/route.ts` |
| `/api/auth/session` | **GET** | PUBLIC (Probe) | `app/api/auth/session/route.ts` |
| `/api/auth/signup` | **POST** | ADMIN | `app/api/auth/signup/route.ts` |
| `/api/billing/investigations` | **GET** | AUTHENTICATED (*) | `app/api/billing/investigations/route.ts` |
| `/api/billing/investigations` | **POST** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/billing/investigations/route.ts` |
| `/api/billing/ip` | **POST** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/billing/ip/route.ts` |
| `/api/billing/ip/[admissionId]` | **GET** | AUTHENTICATED (*) | `app/api/billing/ip/[admissionId]/route.ts` |
| `/api/billing/ip/[admissionId]/calculate` | **GET** | AUTHENTICATED (*) | `app/api/billing/ip/[admissionId]/calculate/route.ts` |
| `/api/billing/ip/[admissionId]/send-to-cashier` | **POST** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/billing/ip/[admissionId]/send-to-cashier/route.ts` |
| `/api/billing/op` | **POST** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/billing/op/route.ts` |
| `/api/billing/op/[visitId]` | **GET** | AUTHENTICATED (*) | `app/api/billing/op/[visitId]/route.ts` |
| `/api/bills` | **GET** | AUTHENTICATED (*) | `app/api/bills/route.ts` |
| `/api/bills/[id]` | **GET** | AUTHENTICATED (*) | `app/api/bills/[id]/route.ts` |
| `/api/bills/[id]` | **PUT** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/bills/[id]/route.ts` |
| `/api/cashier/payment-ledgers` | **GET** | AUTHENTICATED (*) | `app/api/cashier/payment-ledgers/route.ts` |
| `/api/cashier/payment-requests` | **GET** | AUTHENTICATED (*) | `app/api/cashier/payment-requests/route.ts` |
| `/api/cashier/payment-requests` | **POST** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/cashier/payment-requests/route.ts` |
| `/api/cashier/payment-requests/[id]` | **DELETE** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/cashier/payment-requests/[id]/route.ts` |
| `/api/cashier/payment-requests/[id]` | **GET** | AUTHENTICATED (*) | `app/api/cashier/payment-requests/[id]/route.ts` |
| `/api/cashier/payment-requests/[id]` | **PATCH** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/cashier/payment-requests/[id]/route.ts` |
| `/api/cashier/payment-requests/[id]/confirm` | **PATCH** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/cashier/payment-requests/[id]/confirm/route.ts` |
| `/api/cashier/summary` | **GET** | AUTHENTICATED (*) | `app/api/cashier/summary/route.ts` |
| `/api/clinical/accident-register` | **GET** | AUTHENTICATED (*) | `app/api/clinical/accident-register/route.ts` |
| `/api/clinical/accident-register` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/accident-register/route.ts` |
| `/api/clinical/audit-logs` | **GET** | AUTHENTICATED (*) | `app/api/clinical/audit-logs/route.ts` |
| `/api/clinical/audit-logs` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/audit-logs/route.ts` |
| `/api/clinical/consents` | **GET** | AUTHENTICATED (*) | `app/api/clinical/consents/route.ts` |
| `/api/clinical/consents` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/consents/route.ts` |
| `/api/clinical/custom-forms` | **DELETE** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/custom-forms/route.ts` |
| `/api/clinical/custom-forms` | **GET** | AUTHENTICATED (*) | `app/api/clinical/custom-forms/route.ts` |
| `/api/clinical/custom-forms` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/custom-forms/route.ts` |
| `/api/clinical/diagnosis-protocols` | **DELETE** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/diagnosis-protocols/route.ts` |
| `/api/clinical/diagnosis-protocols` | **GET** | AUTHENTICATED (*) | `app/api/clinical/diagnosis-protocols/route.ts` |
| `/api/clinical/diagnosis-protocols` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/diagnosis-protocols/route.ts` |
| `/api/clinical/icd10` | **GET** | AUTHENTICATED (*) | `app/api/clinical/icd10/route.ts` |
| `/api/clinical/icd10` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/icd10/route.ts` |
| `/api/clinical/newborn` | **GET** | AUTHENTICATED (*) | `app/api/clinical/newborn/route.ts` |
| `/api/clinical/newborn` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/newborn/route.ts` |
| `/api/clinical/prescription-packages` | **DELETE** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/prescription-packages/route.ts` |
| `/api/clinical/prescription-packages` | **GET** | AUTHENTICATED (*) | `app/api/clinical/prescription-packages/route.ts` |
| `/api/clinical/prescription-packages` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/prescription-packages/route.ts` |
| `/api/clinical/risk-assessments` | **GET** | AUTHENTICATED (*) | `app/api/clinical/risk-assessments/route.ts` |
| `/api/clinical/risk-assessments` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/risk-assessments/route.ts` |
| `/api/clinical/standard-forms` | **DELETE** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/standard-forms/route.ts` |
| `/api/clinical/standard-forms` | **GET** | AUTHENTICATED (*) | `app/api/clinical/standard-forms/route.ts` |
| `/api/clinical/standard-forms` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/clinical/standard-forms/route.ts` |
| `/api/dashboard/analytics` | **GET** | AUTHENTICATED (*) | `app/api/dashboard/analytics/route.ts` |
| `/api/dashboard/stats` | **GET** | AUTHENTICATED (*) | `app/api/dashboard/stats/route.ts` |
| `/api/diagnostics` | **GET** | AUTHENTICATED (*) | `app/api/diagnostics/route.ts` |
| `/api/diagnostics/[id]` | **DELETE** | ADMIN, DOCTOR, LAB_SERVICE, LAB_TECHNICIAN, LAB_BLOOD_TEST, LAB_XRAY, LAB_CT_SCAN, LAB_MRI, LAB_ULTRASOUND, LAB_URINE_TEST | `app/api/diagnostics/[id]/route.ts` |
| `/api/diagnostics/[id]` | **GET** | AUTHENTICATED (*) | `app/api/diagnostics/[id]/route.ts` |
| `/api/diagnostics/[id]` | **PATCH** | ADMIN, DOCTOR, LAB_SERVICE, LAB_TECHNICIAN, LAB_BLOOD_TEST, LAB_XRAY, LAB_CT_SCAN, LAB_MRI, LAB_ULTRASOUND, LAB_URINE_TEST | `app/api/diagnostics/[id]/route.ts` |
| `/api/doctors/available` | **GET** | AUTHENTICATED (*) | `app/api/doctors/available/route.ts` |
| `/api/employees` | **GET** | AUTHENTICATED (*) | `app/api/employees/route.ts` |
| `/api/employees` | **POST** | AUTHENTICATED (*) | `app/api/employees/route.ts` |
| `/api/employees/[id]` | **DELETE** | AUTHENTICATED (*) | `app/api/employees/[id]/route.ts` |
| `/api/employees/[id]` | **GET** | AUTHENTICATED (*) | `app/api/employees/[id]/route.ts` |
| `/api/employees/[id]` | **PUT** | AUTHENTICATED (*) | `app/api/employees/[id]/route.ts` |
| `/api/employees/[id]/availability` | **GET** | AUTHENTICATED (*) | `app/api/employees/[id]/availability/route.ts` |
| `/api/employees/[id]/availability` | **POST** | AUTHENTICATED (*) | `app/api/employees/[id]/availability/route.ts` |
| `/api/employees/available-doctors` | **GET** | AUTHENTICATED (*) | `app/api/employees/available-doctors/route.ts` |
| `/api/eye-exam` | **GET** | AUTHENTICATED (*) | `app/api/eye-exam/route.ts` |
| `/api/eye-exam` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/eye-exam/route.ts` |
| `/api/eye-exam/[id]` | **PATCH** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/eye-exam/[id]/route.ts` |
| `/api/followup` | **GET** | AUTHENTICATED (*) | `app/api/followup/route.ts` |
| `/api/followup` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/followup/route.ts` |
| `/api/followup/[id]` | **GET** | AUTHENTICATED (*) | `app/api/followup/[id]/route.ts` |
| `/api/followup/[id]` | **PATCH** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/followup/[id]/route.ts` |
| `/api/governance/committee-minutes` | **GET** | AUTHENTICATED (*) | `app/api/governance/committee-minutes/route.ts` |
| `/api/governance/committee-minutes` | **POST** | ADMIN, DOCTOR, NURSE | `app/api/governance/committee-minutes/route.ts` |
| `/api/governance/policies` | **GET** | AUTHENTICATED (*) | `app/api/governance/policies/route.ts` |
| `/api/governance/policies` | **POST** | ADMIN, DOCTOR, NURSE | `app/api/governance/policies/route.ts` |
| `/api/health` | **GET** | PUBLIC | `app/api/health/route.ts` |
| `/api/hospital/branding` | **GET** | PUBLIC (Read) | `app/api/hospital/branding/route.ts` |
| `/api/hospital/branding` | **PUT** | ADMIN | `app/api/hospital/branding/route.ts` |
| `/api/infection-control/bmw` | **GET** | AUTHENTICATED (*) | `app/api/infection-control/bmw/route.ts` |
| `/api/infection-control/bmw` | **PATCH** | ADMIN, DOCTOR, NURSE | `app/api/infection-control/bmw/route.ts` |
| `/api/infection-control/bmw` | **POST** | ADMIN, DOCTOR, NURSE | `app/api/infection-control/bmw/route.ts` |
| `/api/infection-control/cssd` | **GET** | AUTHENTICATED (*) | `app/api/infection-control/cssd/route.ts` |
| `/api/infection-control/cssd` | **POST** | ADMIN, DOCTOR, NURSE | `app/api/infection-control/cssd/route.ts` |
| `/api/infection-control/hai` | **GET** | AUTHENTICATED (*) | `app/api/infection-control/hai/route.ts` |
| `/api/infection-control/hai` | **POST** | ADMIN, DOCTOR, NURSE | `app/api/infection-control/hai/route.ts` |
| `/api/inventory/stock` | **GET** | AUTHENTICATED (*) | `app/api/inventory/stock/route.ts` |
| `/api/inventory/stock` | **POST** | ADMIN, PHARMACIST | `app/api/inventory/stock/route.ts` |
| `/api/inventory/stock` | **PUT** | ADMIN, PHARMACIST | `app/api/inventory/stock/route.ts` |
| `/api/ip/admission-orders` | **GET** | AUTHENTICATED (*) | `app/api/ip/admission-orders/route.ts` |
| `/api/ip/admission-orders` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admission-orders/route.ts` |
| `/api/ip/admission-orders/[id]` | **GET** | AUTHENTICATED (*) | `app/api/ip/admission-orders/[id]/route.ts` |
| `/api/ip/admission-orders/[id]` | **PATCH** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admission-orders/[id]/route.ts` |
| `/api/ip/admissions` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/route.ts` |
| `/api/ip/admissions` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/route.ts` |
| `/api/ip/admissions/[id]` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/route.ts` |
| `/api/ip/admissions/[id]` | **PATCH** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/route.ts` |
| `/api/ip/admissions/[id]/consumables` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/consumables/route.ts` |
| `/api/ip/admissions/[id]/consumables` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/consumables/route.ts` |
| `/api/ip/admissions/[id]/diagnostics` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/diagnostics/route.ts` |
| `/api/ip/admissions/[id]/diagnostics` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/diagnostics/route.ts` |
| `/api/ip/admissions/[id]/discharge` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/discharge/route.ts` |
| `/api/ip/admissions/[id]/discharge` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/discharge/route.ts` |
| `/api/ip/admissions/[id]/discharge/docx` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/discharge/docx/route.ts` |
| `/api/ip/admissions/[id]/doctor-notes` | **DELETE** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/doctor-notes/route.ts` |
| `/api/ip/admissions/[id]/doctor-notes` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/doctor-notes/route.ts` |
| `/api/ip/admissions/[id]/doctor-notes` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/doctor-notes/route.ts` |
| `/api/ip/admissions/[id]/items` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/items/route.ts` |
| `/api/ip/admissions/[id]/items` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/items/route.ts` |
| `/api/ip/admissions/[id]/medications` | **DELETE** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/medications/route.ts` |
| `/api/ip/admissions/[id]/medications` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/medications/route.ts` |
| `/api/ip/admissions/[id]/medications` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/medications/route.ts` |
| `/api/ip/admissions/[id]/medications/[medId]/administer` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/medications/[medId]/administer/route.ts` |
| `/api/ip/admissions/[id]/notes` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/notes/route.ts` |
| `/api/ip/admissions/[id]/notes` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/notes/route.ts` |
| `/api/ip/admissions/[id]/observations` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/observations/route.ts` |
| `/api/ip/admissions/[id]/observations` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/observations/route.ts` |
| `/api/ip/admissions/[id]/observations` | **PUT** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/observations/route.ts` |
| `/api/ip/admissions/[id]/procedures` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/procedures/route.ts` |
| `/api/ip/admissions/[id]/procedures` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/procedures/route.ts` |
| `/api/ip/admissions/[id]/surgery-package` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/surgery-package/route.ts` |
| `/api/ip/admissions/[id]/surgery-package` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/surgery-package/route.ts` |
| `/api/ip/admissions/[id]/surgical-notes` | **DELETE** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/surgical-notes/route.ts` |
| `/api/ip/admissions/[id]/surgical-notes` | **GET** | AUTHENTICATED (*) | `app/api/ip/admissions/[id]/surgical-notes/route.ts` |
| `/api/ip/admissions/[id]/surgical-notes` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/surgical-notes/route.ts` |
| `/api/ip/admissions/[id]/surgical-notes` | **PUT** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/admissions/[id]/surgical-notes/route.ts` |
| `/api/ip/consultant-visits` | **DELETE** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/consultant-visits/route.ts` |
| `/api/ip/consultant-visits` | **GET** | AUTHENTICATED (*) | `app/api/ip/consultant-visits/route.ts` |
| `/api/ip/consultant-visits` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/consultant-visits/route.ts` |
| `/api/ip/consultant-visits` | **PUT** | ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER | `app/api/ip/consultant-visits/route.ts` |
| `/api/ip/dashboard/active-admissions` | **GET** | AUTHENTICATED (*) | `app/api/ip/dashboard/active-admissions/route.ts` |
| `/api/ip/dashboard/discharged-admissions` | **GET** | AUTHENTICATED (*) | `app/api/ip/dashboard/discharged-admissions/route.ts` |
| `/api/ip/dashboard/stats` | **GET** | AUTHENTICATED (*) | `app/api/ip/dashboard/stats/route.ts` |
| `/api/op/bills` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/bills/route.ts` |
| `/api/op/bills/visit/[visitId]` | **GET** | AUTHENTICATED (*) | `app/api/op/bills/visit/[visitId]/route.ts` |
| `/api/op/daily-collection` | **DELETE** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/daily-collection/route.ts` |
| `/api/op/daily-collection` | **GET** | AUTHENTICATED (*) | `app/api/op/daily-collection/route.ts` |
| `/api/op/daily-collection` | **PUT** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/daily-collection/route.ts` |
| `/api/op/prescriptions/[prescriptionId]` | **DELETE** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/prescriptions/[prescriptionId]/route.ts` |
| `/api/op/prescriptions/[prescriptionId]` | **GET** | AUTHENTICATED (*) | `app/api/op/prescriptions/[prescriptionId]/route.ts` |
| `/api/op/prescriptions/[prescriptionId]` | **PUT** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/prescriptions/[prescriptionId]/route.ts` |
| `/api/op/prescriptions/[prescriptionId]/send` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/prescriptions/[prescriptionId]/send/route.ts` |
| `/api/op/visits` | **GET** | AUTHENTICATED (*) | `app/api/op/visits/route.ts` |
| `/api/op/visits` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/visits/route.ts` |
| `/api/op/visits/[id]` | **DELETE** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/visits/[id]/route.ts` |
| `/api/op/visits/[id]` | **GET** | AUTHENTICATED (*) | `app/api/op/visits/[id]/route.ts` |
| `/api/op/visits/[id]` | **PATCH** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/visits/[id]/route.ts` |
| `/api/op/visits/[id]/create-department-workflow` | **GET** | AUTHENTICATED (*) | `app/api/op/visits/[id]/create-department-workflow/route.ts` |
| `/api/op/visits/[id]/create-department-workflow` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/visits/[id]/create-department-workflow/route.ts` |
| `/api/op/visits/[id]/diagnostics` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/visits/[id]/diagnostics/route.ts` |
| `/api/op/visits/[id]/prescriptions` | **GET** | AUTHENTICATED (*) | `app/api/op/visits/[id]/prescriptions/route.ts` |
| `/api/op/visits/[id]/prescriptions` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/visits/[id]/prescriptions/route.ts` |
| `/api/op/visits/[id]/status` | **PUT** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/visits/[id]/status/route.ts` |
| `/api/op/visits/[id]/treatment-billing` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK | `app/api/op/visits/[id]/treatment-billing/route.ts` |
| `/api/op/visits/export` | **GET** | AUTHENTICATED (*) | `app/api/op/visits/export/route.ts` |
| `/api/op/visits/next-token` | **GET** | AUTHENTICATED (*) | `app/api/op/visits/next-token/route.ts` |
| `/api/op/visits/stats` | **GET** | AUTHENTICATED (*) | `app/api/op/visits/stats/route.ts` |
| `/api/optical-prescription` | **GET** | AUTHENTICATED (*) | `app/api/optical-prescription/route.ts` |
| `/api/optical-prescription` | **POST** | ADMIN, DOCTOR, NURSE, CONSULTANT | `app/api/optical-prescription/route.ts` |
| `/api/packages` | **GET** | AUTHENTICATED (*) | `app/api/packages/route.ts` |
| `/api/packages` | **POST** | ADMIN, CASHIER, BILLING_CLERK, DOCTOR | `app/api/packages/route.ts` |
| `/api/packages/[id]` | **DELETE** | ADMIN, CASHIER, BILLING_CLERK, DOCTOR | `app/api/packages/[id]/route.ts` |
| `/api/packages/[id]` | **PUT** | ADMIN, CASHIER, BILLING_CLERK, DOCTOR | `app/api/packages/[id]/route.ts` |
| `/api/patient-relations/grievances` | **GET** | AUTHENTICATED (*) | `app/api/patient-relations/grievances/route.ts` |
| `/api/patient-relations/grievances` | **PATCH** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patient-relations/grievances/route.ts` |
| `/api/patient-relations/grievances` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patient-relations/grievances/route.ts` |
| `/api/patient-workflow/complete-task` | **GET** | AUTHENTICATED (*) | `app/api/patient-workflow/complete-task/route.ts` |
| `/api/patient-workflow/complete-task` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patient-workflow/complete-task/route.ts` |
| `/api/patient-workflow/enroll` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patient-workflow/enroll/route.ts` |
| `/api/patient-workflow/next-stage` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patient-workflow/next-stage/route.ts` |
| `/api/patient-workflow/patient/[patientId]` | **GET** | AUTHENTICATED (*) | `app/api/patient-workflow/patient/[patientId]/route.ts` |
| `/api/patient-workflow/progress/[patientId]/[processId]` | **GET** | AUTHENTICATED (*) | `app/api/patient-workflow/progress/[patientId]/[processId]/route.ts` |
| `/api/patients` | **GET** | AUTHENTICATED (*) | `app/api/patients/route.ts` |
| `/api/patients` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patients/route.ts` |
| `/api/patients/[id]` | **DELETE** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patients/[id]/route.ts` |
| `/api/patients/[id]` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/route.ts` |
| `/api/patients/[id]` | **PUT** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patients/[id]/route.ts` |
| `/api/patients/[id]/admissions` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/admissions/route.ts` |
| `/api/patients/[id]/bills` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/bills/route.ts` |
| `/api/patients/[id]/history` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/history/route.ts` |
| `/api/patients/[id]/investigations` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/investigations/route.ts` |
| `/api/patients/[id]/op-transfer` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/op-transfer/route.ts` |
| `/api/patients/[id]/prescriptions` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/prescriptions/route.ts` |
| `/api/patients/[id]/summary` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/summary/route.ts` |
| `/api/patients/[id]/visits` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/visits/route.ts` |
| `/api/patients/[id]/vitals` | **GET** | AUTHENTICATED (*) | `app/api/patients/[id]/vitals/route.ts` |
| `/api/patients/[id]/vitals` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patients/[id]/vitals/route.ts` |
| `/api/patients/quick` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/patients/quick/route.ts` |
| `/api/payments` | **GET** | AUTHENTICATED (*) | `app/api/payments/route.ts` |
| `/api/payments` | **POST** | ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT | `app/api/payments/route.ts` |
| `/api/payments/[id]` | **GET** | AUTHENTICATED (*) | `app/api/payments/[id]/route.ts` |
| `/api/pharmacy/medicines` | **GET** | AUTHENTICATED (*) | `app/api/pharmacy/medicines/route.ts` |
| `/api/process-flow/processes` | **GET** | AUTHENTICATED (*) | `app/api/process-flow/processes/route.ts` |
| `/api/process-flow/processes` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/processes/route.ts` |
| `/api/process-flow/processes/[id]` | **DELETE** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/processes/[id]/route.ts` |
| `/api/process-flow/processes/[id]` | **GET** | AUTHENTICATED (*) | `app/api/process-flow/processes/[id]/route.ts` |
| `/api/process-flow/processes/[id]` | **PUT** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/processes/[id]/route.ts` |
| `/api/process-flow/processes/[id]/hierarchy` | **GET** | AUTHENTICATED (*) | `app/api/process-flow/processes/[id]/hierarchy/route.ts` |
| `/api/process-flow/stages` | **GET** | AUTHENTICATED (*) | `app/api/process-flow/stages/route.ts` |
| `/api/process-flow/stages` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/stages/route.ts` |
| `/api/process-flow/stages/[id]` | **DELETE** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/stages/[id]/route.ts` |
| `/api/process-flow/stages/[id]` | **GET** | AUTHENTICATED (*) | `app/api/process-flow/stages/[id]/route.ts` |
| `/api/process-flow/stages/[id]` | **PUT** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/stages/[id]/route.ts` |
| `/api/process-flow/sub-stages` | **GET** | AUTHENTICATED (*) | `app/api/process-flow/sub-stages/route.ts` |
| `/api/process-flow/sub-stages` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/sub-stages/route.ts` |
| `/api/process-flow/sub-stages/[id]` | **DELETE** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/sub-stages/[id]/route.ts` |
| `/api/process-flow/sub-stages/[id]` | **GET** | AUTHENTICATED (*) | `app/api/process-flow/sub-stages/[id]/route.ts` |
| `/api/process-flow/sub-stages/[id]` | **PUT** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/sub-stages/[id]/route.ts` |
| `/api/process-flow/tasks` | **GET** | AUTHENTICATED (*) | `app/api/process-flow/tasks/route.ts` |
| `/api/process-flow/tasks` | **POST** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/tasks/route.ts` |
| `/api/process-flow/tasks/[id]` | **DELETE** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/tasks/[id]/route.ts` |
| `/api/process-flow/tasks/[id]` | **GET** | AUTHENTICATED (*) | `app/api/process-flow/tasks/[id]/route.ts` |
| `/api/process-flow/tasks/[id]` | **PUT** | ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST | `app/api/process-flow/tasks/[id]/route.ts` |
| `/api/quality/incidents` | **GET** | AUTHENTICATED (*) | `app/api/quality/incidents/route.ts` |
| `/api/quality/incidents` | **PATCH** | ADMIN, DOCTOR, NURSE | `app/api/quality/incidents/route.ts` |
| `/api/quality/incidents` | **POST** | ADMIN, DOCTOR, NURSE | `app/api/quality/incidents/route.ts` |
| `/api/reconciliation` | **GET** | AUTHENTICATED (*) | `app/api/reconciliation/route.ts` |
| `/api/roles` | **DELETE** | ADMIN | `app/api/roles/route.ts` |
| `/api/roles` | **GET** | ADMIN | `app/api/roles/route.ts` |
| `/api/roles` | **POST** | ADMIN | `app/api/roles/route.ts` |
| `/api/room-items` | **GET** | AUTHENTICATED (*) | `app/api/room-items/route.ts` |
| `/api/room-items` | **POST** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/room-items/route.ts` |
| `/api/search/global` | **GET** | AUTHENTICATED (*) | `app/api/search/global/route.ts` |
| `/api/surgery-packages` | **GET** | AUTHENTICATED (*) | `app/api/surgery-packages/route.ts` |
| `/api/surgery-packages` | **POST** | ADMIN, CASHIER, BILLING_CLERK, DOCTOR | `app/api/surgery-packages/route.ts` |
| `/api/surgery-packages/[id]` | **DELETE** | ADMIN, CASHIER, BILLING_CLERK, DOCTOR | `app/api/surgery-packages/[id]/route.ts` |
| `/api/surgery-packages/[id]` | **GET** | AUTHENTICATED (*) | `app/api/surgery-packages/[id]/route.ts` |
| `/api/surgery-packages/[id]` | **PUT** | ADMIN, CASHIER, BILLING_CLERK, DOCTOR | `app/api/surgery-packages/[id]/route.ts` |
| `/api/system/network-ip` | **GET** | ADMIN | `app/api/system/network-ip/route.ts` |
| `/api/upload` | **POST** | AUTHENTICATED (*) | `app/api/upload/route.ts` |
| `/api/upload/diagnostics` | **POST** | AUTHENTICATED (*) | `app/api/upload/diagnostics/route.ts` |
| `/api/uploads/[filename]` | **GET** | AUTHENTICATED (*) | `app/api/uploads/[filename]/route.ts` |
| `/api/users/[id]` | **DELETE** | ADMIN | `app/api/users/[id]/route.ts` |
| `/api/users/[id]` | **PATCH** | ADMIN | `app/api/users/[id]/route.ts` |
| `/api/wards` | **GET** | AUTHENTICATED (*) | `app/api/wards/route.ts` |
| `/api/wards` | **POST** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/route.ts` |
| `/api/wards/[id]` | **DELETE** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/[id]/route.ts` |
| `/api/wards/[id]` | **PUT** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/[id]/route.ts` |
| `/api/wards/beds` | **GET** | AUTHENTICATED (*) | `app/api/wards/beds/route.ts` |
| `/api/wards/beds` | **POST** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/beds/route.ts` |
| `/api/wards/beds/[id]` | **DELETE** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/beds/[id]/route.ts` |
| `/api/wards/beds/[id]` | **PATCH** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/beds/[id]/route.ts` |
| `/api/wards/rooms` | **GET** | AUTHENTICATED (*) | `app/api/wards/rooms/route.ts` |
| `/api/wards/rooms` | **POST** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/rooms/route.ts` |
| `/api/wards/rooms/[id]/items` | **GET** | AUTHENTICATED (*) | `app/api/wards/rooms/[id]/items/route.ts` |
| `/api/wards/rooms/[id]/items` | **POST** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/rooms/[id]/items/route.ts` |
| `/api/wards/rooms/[id]/items/[itemId]` | **DELETE** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/rooms/[id]/items/[itemId]/route.ts` |
| `/api/wards/rooms/[id]/items/[itemId]` | **PATCH** | ADMIN, NURSE, WARD_MANAGEMENT | `app/api/wards/rooms/[id]/items/[itemId]/route.ts` |
