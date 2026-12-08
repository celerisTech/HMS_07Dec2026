# HMS Robustness Checklist

This document outlines the non-functional requirements and best practices implemented to ensure the Hospital Management System (HMS) can handle the demands of a real-world hospital environment.

## 1. 🚀 Performance & Scalability
- [x] **Database Indexing**: Critical search fields (e.g., `Asset.name`, `Asset.assetCode`, `Patient.phone`) must be indexed to support fast lookups even with 10k+ records.
- [ ] **Load Testing**: Use tools like JMeter or k6 to simulate 500+ concurrent staff sessions, especially in high-traffic modules like Assets and Billing.
- [ ] **Pagination**: Ensure all list APIs implement server-side pagination to prevent memory issues with large datasets.

## 2. 🔐 Security & Access Control
- [x] **RBAC Enforcement**: All API routes must check user sessions and roles. Destructive operations (CREATE, UPDATE, DELETE) should be restricted to administrators.
- [x] **Input Validation**: Use Zod schemas for all request payloads to prevent malformed data and mitigate injection risks.
- [ ] **Rate Limiting**: Implement Express middleware to limit the number of requests per IP to prevent DoS attacks.
- [ ] **Data Encryption**: Sensitive data (e.g., salary, purchase costs) should be encrypted at rest if the database is exposed over a network.

## 3. 🔗 Integration & Data Integrity
- [x] **Optimistic Locking**: Use the `version` field in Prisma models to prevent "lost updates" during concurrent edits by multiple staff members.
- [ ] **Transactional Operations**: Use Prisma transactions for complex operations that involve multiple tables (e.g., asset disposal updating financial ledgers) to ensure atomicity.
- [ ] **Audit Logging**: Maintain detailed audit logs for sensitive changes to track user behavior and ensure accountability.

## 4. 👤 User Experience (UX) Robustness
- [x] **Double-Click Prevention**: Use loading states and disabled buttons in the UI to prevent duplicate record creation.
- [ ] **Robust Form States**: Ensure long-running forms handle timeouts gracefully and provide feedback to the user.
- [ ] **Input Sanitization**: Automatically strip invisible characters or malicious scripts from copy-pasted serial numbers or notes.

## 5. 🔁 Disaster Recovery
- [ ] **Manual Backups**: Regularly export critical data to Excel/CSV as a fallback.
- [ ] **Automated Backups**: Configure scheduled MySQL backups and test the restoration process quarterly.
- [ ] **Failure Recovery**: Implement logic to handle network drops mid-transaction without corrupting state.

---

*This checklist should be reviewed during every major feature development phase and updated as new modules are added.*
