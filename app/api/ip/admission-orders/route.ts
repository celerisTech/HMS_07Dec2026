import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';

// Re-validated IP Admission Orders route

// GET /api/ip/admission-orders
async function _hms_GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const doctorId = searchParams.get('doctorId');
    const priority = searchParams.get('priority');
    const patientId = searchParams.get('patientId');
    const search = searchParams.get('search');
    const limit = parseInt(searchParams.get('limit') || '100', 10);

    const where: any = {};

    if (patientId) {
      where.patientId = patientId;
    }

    if (status && status !== 'ALL') {
      where.status = status;
    }

    if (doctorId && doctorId !== 'ALL') {
      where.doctorId = doctorId;
    }

    if (priority && priority !== 'ALL') {
      where.priority = priority;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { patient: { firstName: { contains: q } } },
        { patient: { lastName: { contains: q } } },
        { patient: { patientId: { contains: q } } },
        { patient: { phone: { contains: q } } },
        { diagnosis: { contains: q } },
        { orderNumber: { contains: q } }
      ];
    }

    const ipModel = (prisma as any).iPAdmissionOrder;
    if (ipModel && typeof ipModel.findMany === 'function') {
      const orders = await ipModel.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          patient: {
            select: {
              id: true,
              patientId: true,
              firstName: true,
              lastName: true,
              age: true,
              gender: true,
              bloodGroup: true,
              phone: true
            }
          },
          doctor: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              specialization: true
            }
          },
          opVisit: {
            select: {
              id: true,
              tokenNumber: true,
              visitDate: true,
              status: true,
              chiefComplaint: true,
              diagnosis: true,
              bloodPressure: true,
              temperature: true,
              pulseRate: true,
              saturation: true,
              weight: true
            }
          },
          admission: {
            select: {
              id: true,
              admissionDate: true,
              roomNumber: true,
              bedNumber: true,
              status: true
            }
          }
        }
      });

      return NextResponse.json({
        success: true,
        data: orders
      });
    }

    // Safe SQL fallback when model is not generated in Prisma client
    try {
      let filterClause = '';
      const params: any[] = [];
      if (status && status !== 'ALL') {
        filterClause += ' AND o.status = ?';
        params.push(status);
      }
      if (patientId) {
        filterClause += ' AND o.patientId = ?';
        params.push(patientId);
      }
      params.push(limit);

      const rawOrders: any = await prisma.$queryRawUnsafe(`
        SELECT o.*,
               p.firstName as pFirstName, p.lastName as pLastName, p.patientId as pMrd, p.age as pAge, p.gender as pGender, p.phone as pPhone, p.bloodGroup as pBloodGroup,
               d.firstName as dFirstName, d.lastName as dLastName, d.specialization as dSpec, d.employeeCode as dCode,
               v.tokenNumber as vToken, v.visitDate as vDate, v.status as vStatus, v.chiefComplaint as vComplaint, v.diagnosis as vDiag,
               a.roomNumber as aRoom, a.bedNumber as aBed, a.status as aStatus, a.admissionDate as aDate
        FROM ip_admission_orders o
        LEFT JOIN patients p ON o.patientId = p.id
        LEFT JOIN employees d ON o.doctorId = d.id
        LEFT JOIN op_visits v ON o.opVisitId = v.id
        LEFT JOIN admissions a ON o.admissionId = a.id
        WHERE 1=1 ${filterClause}
        ORDER BY o.createdAt DESC
        LIMIT ?
      `, ...params).catch(() => []);

      const formatted = (rawOrders || []).map((r: any) => ({
        id: r.id,
        orderNumber: r.orderNumber,
        patientId: r.patientId,
        opVisitId: r.opVisitId,
        doctorId: r.doctorId,
        admissionId: r.admissionId,
        orderPassedBy: r.orderPassedBy,
        admissionDate: r.admissionDate,
        expectedDischargeDate: r.expectedDischargeDate,
        diagnosis: r.diagnosis,
        admissionType: r.admissionType,
        priority: r.priority,
        clinicalNotes: r.clinicalNotes,
        status: r.status,
        createdAt: r.createdAt,
        patient: r.pFirstName ? {
          id: r.patientId,
          patientId: r.pMrd,
          firstName: r.pFirstName,
          lastName: r.pLastName,
          age: r.pAge,
          gender: r.pGender,
          bloodGroup: r.pBloodGroup,
          phone: r.pPhone
        } : null,
        doctor: r.dFirstName ? {
          id: r.doctorId,
          employeeCode: r.dCode,
          firstName: r.dFirstName,
          lastName: r.dLastName,
          specialization: r.dSpec
        } : null,
        opVisit: r.vToken ? {
          id: r.opVisitId,
          tokenNumber: r.vToken,
          visitDate: r.vDate,
          status: r.vStatus,
          chiefComplaint: r.vComplaint,
          diagnosis: r.vDiag
        } : null,
        admission: r.aRoom ? {
          id: r.admissionId,
          roomNumber: r.aRoom,
          bedNumber: r.aBed,
          status: r.aStatus,
          admissionDate: r.aDate
        } : null
      }));

      return NextResponse.json({ success: true, data: formatted });
    } catch {
      return NextResponse.json({ success: true, data: [] });
    }
  } catch (error: any) {
    console.error('Error fetching IP admission orders:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch IP admission orders' },
      { status: 500 }
    );
  }
}

// POST /api/ip/admission-orders (Doctor submits IP Admission Order)
async function _hms_POST(request: NextRequest) {
  try {
    const ipModel = (prisma as any).iPAdmissionOrder;
    const body = await request.json();
    const {
      patientId,
      opVisitId,
      doctorId,
      attendingDoctorId,
      orderPassedBy,
      expectedDischargeDate,
      diagnosis,
      admissionType = 'PLANNED',
      priority = 'ROUTINE',
      clinicalNotes,
      createdBy,
      pathway,
      medicalHistory,
      medications,
      allergies
    } = body;

    let resolvedAdmissionType = admissionType;
    if (pathway === 'OP_TRANSFER') resolvedAdmissionType = 'OP_TRANSFER';
    else if (pathway === 'EMERGENCY') resolvedAdmissionType = 'EMERGENCY';
    else if (pathway === 'ACCIDENT_MLC') resolvedAdmissionType = 'TRAUMA_MLC';
    else if (pathway === 'MATERNITY') resolvedAdmissionType = 'MATERNITY';

    let resolvedClinicalNotes = clinicalNotes || null;
    if (pathway && !(resolvedClinicalNotes || '').includes('[PATHWAY:')) {
      resolvedClinicalNotes = `[PATHWAY:${pathway}] ${resolvedClinicalNotes || ''}`.trim();
    }

    if (!patientId) {
      return NextResponse.json({ success: false, error: 'Patient is required' }, { status: 400 });
    }
    if (!doctorId) {
      return NextResponse.json({ success: false, error: 'Doctor is required' }, { status: 400 });
    }
    // Provisional diagnosis is optional; default to a clean clinical placeholder if empty
    const finalDiagnosis = (diagnosis && diagnosis.trim()) ? diagnosis.trim() : 'Under Observation / IP Admission Advised';

    // Check if patient already has an active admission
    const activeAdmission = await prisma.admission.findFirst({
      where: {
        patientId,
        status: 'admitted'
      }
    });

    if (activeAdmission) {
      return NextResponse.json({
        success: false,
        error: `Patient is already admitted (Room: ${activeAdmission.roomNumber}, Bed: ${activeAdmission.bedNumber})`
      }, { status: 400 });
    }

    // Check if there is already a pending order for this patient
    let existingPendingOrder: any = null;
    if (ipModel && typeof ipModel.findFirst === 'function') {
      existingPendingOrder = await ipModel.findFirst({
        where: {
          patientId,
          status: 'PENDING'
        }
      });
    } else {
      const rows: any = (await prisma.$queryRawUnsafe(
        'SELECT id, orderNumber FROM ip_admission_orders WHERE patientId = ? AND status = "PENDING" LIMIT 1',
        patientId
      ).catch(() => []));
      existingPendingOrder = rows[0] || null;
    }

    if (existingPendingOrder) {
      return NextResponse.json({
        success: false,
        error: `An active IP Admission request (#${existingPendingOrder.orderNumber}) is already pending at Front Desk for this patient.`,
        orderId: existingPendingOrder.id
      }, { status: 409 });
    }

    // Generate unique order number (e.g. IPO-2026-0001)
    const year = new Date().getFullYear();
    let count = 0;
    if (ipModel && typeof ipModel.count === 'function') {
      count = await ipModel.count();
    } else {
      const cRows: any = (await prisma.$queryRawUnsafe('SELECT COUNT(*) as cnt FROM ip_admission_orders').catch(() => []));
      count = Number(cRows[0]?.cnt || 0);
    }
    const orderNumber = `IPO-${year}-${(count + 1).toString().padStart(4, '0')}`;

    // Properly resolve who passed/created this order (Doctor, Admin, CMO, etc.)
    let resolvedOrderPassedBy = orderPassedBy?.trim() || null;
    if (!resolvedOrderPassedBy || resolvedOrderPassedBy.toLowerCase() === 'doctor') {
      if (createdBy) {
        try {
          const creator = await prisma.user.findUnique({
            where: { id: createdBy },
            select: { fullName: true, username: true, role: true, privilege: true }
          });
          if (creator) {
            const isAdm = creator.role?.toUpperCase() === 'ADMIN' || creator.privilege?.toUpperCase() === 'ADMIN' || creator.username?.toLowerCase() === 'admin';
            if (isAdm) {
              resolvedOrderPassedBy = creator.fullName ? `${creator.fullName} (Admin)` : 'Hospital Administrator';
            }
          }
        } catch {}
      }

      if (!resolvedOrderPassedBy || resolvedOrderPassedBy.toLowerCase() === 'doctor') {
        try {
          const doc = await prisma.employee.findUnique({
            where: { id: doctorId },
            select: { firstName: true, lastName: true }
          });
          if (doc) {
            const docName = `${doc.firstName} ${doc.lastName || ''}`.trim();
            resolvedOrderPassedBy = docName.toLowerCase().startsWith('dr.') || docName.toLowerCase().startsWith('dr ')
              ? docName
              : `Dr. ${docName}`;
          }
        } catch {}
      }
    }

    let newOrder: any = null;
    if (ipModel && typeof ipModel.create === 'function') {
      newOrder = await ipModel.create({
        data: {
          orderNumber,
          patientId,
          opVisitId: opVisitId || null,
          doctorId,
          attendingDoctorId: attendingDoctorId || doctorId,
          orderPassedBy: resolvedOrderPassedBy || 'Hospital Administrator',
          admissionDate: new Date(),
          expectedDischargeDate: expectedDischargeDate ? new Date(expectedDischargeDate) : null,
          diagnosis: finalDiagnosis,
          admissionType: resolvedAdmissionType,
          priority,
          clinicalNotes: resolvedClinicalNotes || null,
          status: 'PENDING',
          createdBy: createdBy || null
        },
        include: {
          patient: {
            select: {
              id: true,
              patientId: true,
              firstName: true,
              lastName: true,
              age: true,
              gender: true,
              phone: true
            }
          },
          doctor: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              specialization: true
            }
          }
        }
      });
    } else {
      const newId = crypto.randomUUID();
      await prisma.$executeRawUnsafe(`
        INSERT INTO ip_admission_orders (
          id, orderNumber, patientId, opVisitId, doctorId, attendingDoctorId,
          orderPassedBy, admissionDate, expectedDischargeDate, diagnosis,
          admissionType, priority, clinicalNotes, status, createdBy, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, 'PENDING', ?, NOW(), NOW())
      `, newId, orderNumber, patientId, opVisitId || null, doctorId, attendingDoctorId || doctorId,
         resolvedOrderPassedBy || 'Hospital Administrator', expectedDischargeDate ? new Date(expectedDischargeDate) : null,
         finalDiagnosis, resolvedAdmissionType, priority, resolvedClinicalNotes || null, createdBy || null
      ).catch(() => {});

      newOrder = {
        id: newId,
        orderNumber,
        patientId,
        status: 'PENDING',
        admissionType: resolvedAdmissionType,
        priority,
        diagnosis: finalDiagnosis
      };
    }

    // Persist Clinical History & Alerts to Patient Profile so Front Desk and Doctors receive full context
    if (medicalHistory && (medicalHistory.preExistingDiseases || medicalHistory.pastSurgeries || medicalHistory.familyMedicalHistory || medicalHistory.chronicConditions)) {
      try {
        const existingHistory = await prisma.patientMedicalHistory.findFirst({
          where: { patientId }
        });
        const preExistingDiseases = medicalHistory.preExistingDiseases || null;
        const chronicConditions = medicalHistory.chronicConditions || preExistingDiseases || null;
        const pastSurgeries = medicalHistory.pastSurgeries || null;
        const familyMedicalHistory = medicalHistory.familyMedicalHistory || null;

        if (existingHistory) {
          await prisma.patientMedicalHistory.update({
            where: { id: existingHistory.id },
            data: {
              preExistingDiseases,
              chronicConditions,
              pastSurgeries,
              familyMedicalHistory,
            }
          });
        } else {
          await prisma.patientMedicalHistory.create({
            data: {
              patientId,
              preExistingDiseases,
              chronicConditions,
              pastSurgeries,
              familyMedicalHistory,
            }
          });
        }
      } catch (mhErr) {
        console.warn('Could not save medical history on admission order:', mhErr);
      }
    }

    if (Array.isArray(medications) && medications.length > 0) {
      try {
        const existingMedIds = medications.filter((m: any) => m.id && !m.id.startsWith('op-rx-')).map((m: any) => m.id);
        await prisma.patientRegularMedication.deleteMany({
          where: {
            patientId,
            id: { notIn: existingMedIds }
          }
        });
        for (const med of medications) {
          if (!med.medicationName || !med.medicationName.trim()) continue;
          if (med.reason && med.reason.includes('From OP Visit Prescription')) continue;
          if (med.id && med.id.startsWith('op-rx-')) continue;
          if (med.id) {
            await prisma.patientRegularMedication.update({
              where: { id: med.id },
              data: {
                medicationName: med.medicationName.trim(),
                dosage: med.dosage || null,
                frequency: med.frequency || null,
                reason: med.reason || null,
                isActive: med.isActive !== false
              }
            });
          } else {
            await prisma.patientRegularMedication.create({
              data: {
                patientId,
                medicationName: med.medicationName.trim(),
                dosage: med.dosage || null,
                frequency: med.frequency || null,
                reason: med.reason || null,
                isActive: med.isActive !== false
              }
            });
          }
        }
      } catch (medErr) {
        console.warn('Could not save regular medications on admission order:', medErr);
      }
    }

    if (Array.isArray(allergies) && allergies.length > 0) {
      try {
        const existingAllergyIds = allergies.filter((a: any) => a.id).map((a: any) => a.id);
        await prisma.patientAllergy.deleteMany({
          where: {
            patientId,
            id: { notIn: existingAllergyIds }
          }
        });
        for (const allergy of allergies) {
          if (!allergy.allergenName || !allergy.allergenName.trim()) continue;
          if (allergy.id) {
            await prisma.patientAllergy.update({
              where: { id: allergy.id },
              data: {
                allergyType: allergy.allergyType || 'Medicine',
                allergenName: allergy.allergenName.trim(),
                reaction: allergy.reaction || null,
                severity: allergy.severity || 'Moderate'
              }
            });
          } else {
            await prisma.patientAllergy.create({
              data: {
                patientId,
                allergyType: allergy.allergyType || 'Medicine',
                allergenName: allergy.allergenName.trim(),
                reaction: allergy.reaction || null,
                severity: allergy.severity || 'Moderate'
              }
            });
          }
        }
      } catch (allErr) {
        console.warn('Could not save allergies on admission order:', allErr);
      }
    }

    // NOTE: We intentionally DO NOT update OPVisit status to COMPLETED here.
    // The OP visit stays active until the Receptionist confirms bed allocation and admission.

    return NextResponse.json({
      success: true,
      message: 'IP Admission Request submitted successfully to Front Desk',
      data: newOrder
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating IP admission order:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create IP admission order' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER', 'FRONT_DESK', 'RECEPTIONIST']);
