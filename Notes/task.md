# Hospital Management System - Development Task
**Deployment Type:** Hybrid (Standalone Apps + Centralized Database)

## Phase 1: Planning & Documentation ✅
- [x] Create system architecture workflow diagram
- [x] Create comprehensive implementation guide
- [x] Define database schema
- [x] Define API endpoints structure
- [x] Create hybrid deployment guide

## Phase 2: Central Database Server Setup
- [ ] Install MySQL 8.0+ on central server
- [ ] Create database and user with remote access
- [ ] Configure MySQL for LAN connections (bind-address = 0.0.0.0)
- [ ] Setup firewall rules (port 3306)
- [ ] Set static IP for server (e.g., 192.168.1.100)
- [ ] Import database schema
- [ ] Test remote connectivity from workstations

## Phase 3: Project Setup
- [ ] Initialize Electron.js + React project
- [ ] Setup Node.js backend structure
- [ ] Move backend folder into frontend directory
- [ ] Install all dependencies (frontend + backend)
- [ ] Install mysql2 for database configuration UI
- [ ] Setup project structure for bundling

## Phase 4: Configuration UI Development
- [ ] Create config-window.html for database setup
- [ ] Implement database connection testing
- [ ] Update electron.js to handle configuration
- [ ] Add IPC handlers for config save/load
- [ ] Create .env file generation from config
- [ ] Test configuration flow

## Phase 5: Core Modules Development
- [ ] User authentication & role-based access control
- [ ] Patient registration module
  - [ ] Basic details form
  - [ ] Medical history
  - [ ] Photo capture
  - [ ] Allergy information
- [ ] OP token system
  - [ ] Token generation
  - [ ] Queue management (FIFO/Priority)
  - [ ] Doctor assignment
- [ ] Employee master management
  - [ ] Doctors, Nurses, Lab Technicians
  - [ ] Pharmacists, Consultants, Physiotherapists
- [ ] IP admission process
  - [ ] Room assignment
  - [ ] Daily observations (4-hour intervals)
  - [ ] Medicine administration
  - [ ] Progress logging
- [ ] Discharge summary preparation
- [ ] Billing system (OP & IP)
  - [ ] GST calculation (CGST + SGST)
  - [ ] Multiple payment modes
  - [ ] Invoice generation
- [ ] Room management
  - [ ] Room types and rates
  - [ ] Availability tracking
- [ ] Lab & diagnostics integration
  - [ ] Test requests
  - [ ] Result entry
  - [ ] Report generation
- [ ] Pharmacy/Inventory management
  - [ ] Stock tracking
  - [ ] Medicine dispensing

## Phase 6: Advanced Features
- [ ] SMS/Notification system
  - [ ] Token alerts
  - [ ] Lab report notifications
- [ ] Reports generation
  - [ ] Daily collection report
  - [ ] Patient statistics
  - [ ] Doctor-wise OP report
  - [ ] Department revenue
  - [ ] Export to PDF/Excel
- [ ] Data backup & restore
  - [ ] Automated daily backup script
  - [ ] Schedule via Task Scheduler
- [ ] Export functionality (PDF, Excel)

## Phase 7: Build & Package
- [ ] Create application icon (.ico)
- [ ] Create LICENSE.txt
- [ ] Update package.json for electron-builder
- [ ] Configure NSIS installer settings
- [ ] Bundle backend with frontend
- [ ] Build Windows executable (.exe)
- [ ] Test installer on clean machine

## Phase 8: Testing
- [ ] Unit testing (backend APIs)
- [ ] Frontend component testing
- [ ] Integration testing
- [ ] Database connection testing
- [ ] Multi-user concurrent access testing
- [ ] Network failure handling
- [ ] Performance testing with sample data

## Phase 9: Deployment
- [ ] Setup central MySQL server
- [ ] Configure network (static IPs)
- [ ] Install application on all workstations
- [ ] Configure database connection on each machine
- [ ] Test connectivity from all workstations
- [ ] Setup automated backup on server
- [ ] Create user documentation
- [ ] Conduct user training

## Phase 10: Maintenance & Support
- [ ] Monitor database performance
- [ ] Regular backup verification
- [ ] Security updates
- [ ] User support documentation
- [ ] Troubleshooting guide

---

## Quick Reference

**Deployment Architecture:**
- Multiple workstations: Standalone .exe (Frontend + Backend)
- Central server: MySQL database only
- All apps connect to same database via LAN

**Key Files:**
- Implementation Guide: `hms_implementation_guide.md`
- Hybrid Deployment: `hybrid_deployment_guide.md`
- Database Schema: `hms_database_schema.md`
- Workflow Diagrams: `hms_workflow_diagram.md`
