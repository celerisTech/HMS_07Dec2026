import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';
import crypto from 'crypto';

// GET all admissions with filters
async function _hms_GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const doctorId = searchParams.get('doctorId');
    const patientId = searchParams.get('patientId');
    const search = searchParams.get('search');
    const limit = parseInt(searchParams.get('limit') || '200');
    const forceFresh = searchParams.get('fresh') === 'true';

    const queryKey = `${status || ''}_${doctorId || ''}_${patientId || ''}_${search || ''}_${limit}`;

    if (!forceFresh) {
      const cached = ipServerCache.getAdmissionsList(queryKey);
      if (cached) return NextResponse.json(cached);
    }


    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (doctorId) {
      where.doctorId = doctorId;
    }

    if (patientId) {
      where.patientId = patientId;
    }

    if (search) {
      where.OR = [
        { patient: { firstName: { contains: search, mode: 'insensitive' } } },
        { patient: { lastName: { contains: search, mode: 'insensitive' } } },
        { patient: { patientId: { contains: search, mode: 'insensitive' } } },
        { diagnosis: { contains: search, mode: 'insensitive' } }
      ];
    }

    const admissions = await prisma.admission.findMany({
      where,
      select: {
        id: true,
        patientId: true,
        doctorId: true,
        admissionDate: true,
        expectedDischargeDate: true,
        dischargeDate: true,
        admissionType: true,
        roomNumber: true,
        bedNumber: true,
        diagnosis: true,
        chiefComplaint: true,
        notes: true,
        status: true,
        surgeryPackageId: true,
        surgeryPackageName: true,
        surgeryPackagePrice: true,
        patient: {
          select: {
            id: true,
            patientId: true,
            firstName: true,
            lastName: true,
            gender: true,
            age: true,
            phone: true,
            bloodGroup: true,
          }
        },
        doctor: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            specialization: true,
          }
        }
      },
      orderBy: {
        admissionDate: 'desc'
      },
      take: limit
    });


    // PERFORMANCE: Optimize ward enrichment by only fetching beds referenced in the admissions list
    const roomBedPairs = Array.from(new Set(admissions.map(a => `${a.roomNumber}-${a.bedNumber}`)));
    const roomNumbers = Array.from(new Set(admissions.map(a => a.roomNumber)));

    // Fetch only the wards whose rooms are currently in the admissions list
    const relevantWards = await prisma.ward.findMany({
      where: {
        rooms: {
          some: {
            roomNumber: { in: roomNumbers }
          }
        }
      },
      include: {
        rooms: {
          include: {
            beds: true
          }
        }
      }
    });

    const wardLookup = new Map();
    relevantWards.forEach(ward => {
      ward.rooms.forEach(room => {
        room.beds.forEach(bed => {
          wardLookup.set(`${room.roomNumber}-${bed.bedNumber}`, {
            ward: { id: ward.id, wardName: ward.wardName, wardType: ward.wardType, dailyRoomCharge: ward.dailyRoomCharge },
            room: { id: room.id, roomNumber: room.roomNumber, roomType: room.roomType },
            bed: { id: bed.id, bedNumber: bed.bedNumber, status: bed.status }
          });
        });
      });
    });

    const enrichedAdmissions = admissions.map(admission => {
      const lookup = wardLookup.get(`${admission.roomNumber}-${admission.bedNumber}`) || {};
      return {
        ...admission,
        ward: lookup.ward || null,
        room: lookup.room || null,
        bed: lookup.bed || null
      };
    });

    ipServerCache.setAdmissionsList(queryKey, enrichedAdmissions);

    return NextResponse.json(enrichedAdmissions);
  } catch (error) {
    console.error('Error fetching admissions:', error);
    return NextResponse.json({ error: 'Failed to fetch admissions' }, { status: 500 });
  }
}

// POST create new admission
async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const {
      patientId,
      doctorId,
      wardId,
      roomId,
      bedId,
      admissionDate,
      expectedDischargeDate,
      admissionType,
      diagnosis,
      chiefComplaint,
      orderPassedBy,
      notes,
      surgeryPackageId,
      surgeryPackageName,
      surgeryPackagePrice,
      vitals,
      opVisitId,
      medicalHistory,
      medications,
      allergies,
      accidentData,
      isEmergencyFastTrack,
      consentPending,
      ipOrderId,
      admittedBy,
      estimatedStayCost,
      initialAdvanceAmount,
      advancePaymentMode
    } = body;

    // Validate required fields
    if (!patientId || !wardId || !roomId || !bedId) {
      return NextResponse.json(
        { error: 'Patient, Ward, Room, and Bed are required' },
        { status: 400 }
      );
    }

    // Check if bed is available
    const bed = await prisma.bed.findUnique({
      where: { id: bedId },
      include: {
        room: {
          include: {
            ward: true
          }
        }
      }
    }).catch((err) => {
      console.error('Error fetching bed:', err);
      throw new Error(`Database error: ${err.message}`);
    });

    if (!bed) {
      return NextResponse.json({ error: 'Bed not found' }, { status: 404 });
    }

    if (!bed.room) {
      return NextResponse.json({ error: 'Room not found for this bed' }, { status: 404 });
    }

    if (!bed.room.ward) {
      return NextResponse.json({ error: 'Ward not found for this room' }, { status: 404 });
    }

    if (bed.status !== 'AVAILABLE') {
      return NextResponse.json({ error: 'Selected bed is not available' }, { status: 400 });
    }

    // Check if patient already has an active admission
    const existingAdmission = await prisma.admission.findFirst({
      where: {
        patientId,
        status: 'admitted'
      }
    });

    if (existingAdmission) {
      return NextResponse.json(
        { error: 'Patient already has an active admission' },
        { status: 400 }
      );
    }

    // Auto-generate AR number if MLC pathway
    let generatedArNo: string | null = null;
    if (admissionType === 'TRAUMA_MLC' || accidentData) {
      const year = new Date().getFullYear();
      const countResult: any = await prisma.$queryRawUnsafe(`SELECT COUNT(*) as total FROM accident_registers`).catch(() => [{ total: 0 }]);
      const seq = (parseInt(countResult[0]?.total || 0, 10) + 1).toString().padStart(4, '0');
      generatedArNo = accidentData?.arNumber || `AR/${year}/${seq}`;
    }

    // Assemble enhanced admission notes with pathway metadata flags
    let finalNotes = notes || '';
    if (orderPassedBy && !finalNotes.includes(orderPassedBy)) {
      finalNotes = `[Order Passed By: ${orderPassedBy}] ${finalNotes}`.trim();
    }
    if (generatedArNo) {
      finalNotes = `[MLC_AR:${generatedArNo}] ${finalNotes}`.trim();
    }
    if (isEmergencyFastTrack || consentPending) {
      finalNotes = `[EMERGENCY_FAST_TRACK: Consent Pending] ${finalNotes}`.trim();
    }
    if (initialAdvanceAmount !== undefined && initialAdvanceAmount !== null && Number(initialAdvanceAmount) > 0) {
      finalNotes = `[INITIAL_ADVANCE: ₹${initialAdvanceAmount} (${advancePaymentMode || 'CASH'})] ${finalNotes}`.trim();
    }
    if (estimatedStayCost !== undefined && estimatedStayCost !== null && Number(estimatedStayCost) > 0) {
      finalNotes = `[ESTIMATED_STAY: ₹${estimatedStayCost}] ${finalNotes}`.trim();
    }

    // Create admission and update bed status in a lean atomic transaction
    const result = await prisma.$transaction(async (tx) => {
      // Atomic bed allocation: Ensure status was AVAILABLE at the instant of update to prevent race conditions
      const updateBedResult = await tx.bed.updateMany({
        where: { id: bedId, status: 'AVAILABLE' },
        data: { status: 'OCCUPIED' }
      });

      if (updateBedResult.count === 0) {
        throw new Error('BED_ALREADY_OCCUPIED: The selected bed was just allocated to another patient. Please select another available bed.');
      }

      // Create admission (stores room/bed numbers as strings, not IDs)
      const admission = await tx.admission.create({
        data: {
          patientId,
          doctorId: doctorId || null,
          admissionDate: admissionDate ? new Date(admissionDate) : new Date(),
          expectedDischargeDate: expectedDischargeDate ? new Date(expectedDischargeDate) : null,
          admissionType: admissionType || 'REGULAR',
          roomNumber: bed.room.roomNumber,
          bedNumber: bed.bedNumber,
          diagnosis: diagnosis || null,
          chiefComplaint: chiefComplaint || (orderPassedBy ? `Order passed by: ${orderPassedBy}` : null),
          notes: finalNotes || null,
          status: 'admitted',
          surgeryPackageId: surgeryPackageId || null,
          surgeryPackageName: surgeryPackageName || null,
          surgeryPackagePrice: surgeryPackagePrice ? parseFloat(surgeryPackagePrice.toString()) : null,
        },
        include: {
          patient: true,
          doctor: true
        }
      });

      // If this admission was converted/processed from a doctor's IP Admission Order, link and update it
      if (ipOrderId) {
        try {
          if ((tx as any).iPAdmissionOrder?.update) {
            await (tx as any).iPAdmissionOrder.update({
              where: { id: ipOrderId },
              data: {
                status: 'ADMITTED',
                admissionId: admission.id,
                processedBy: admittedBy || 'Receptionist'
              }
            });
          } else {
            await tx.$executeRawUnsafe(
              'UPDATE ip_admission_orders SET status = "ADMITTED", admissionId = ?, processedBy = ?, updatedAt = NOW() WHERE id = ?',
              admission.id, admittedBy || 'Receptionist', ipOrderId
            ).catch(() => {});
          }
        } catch (ipOrderErr) {
          console.warn('Could not update IP admission order link:', ipOrderErr);
        }
      }

      // Update room status if all beds are occupied
      const roomBeds = await tx.bed.findMany({
        where: { roomId }
      });

      const allOccupied = roomBeds.every(b => b.status === 'OCCUPIED' || b.id === bedId);
      if (allOccupied) {
        await tx.room.update({
          where: { id: roomId },
          data: { status: 'OCCUPIED' }
        });
      }

      return {
        ...admission,
        arNumber: generatedArNo,
        ward: { id: bed.room.ward.id, wardName: bed.room.ward.wardName, wardType: bed.room.ward.wardType, dailyRoomCharge: bed.room.ward.dailyRoomCharge },
        room: { id: bed.room.id, roomNumber: bed.room.roomNumber, roomType: bed.room.roomType },
        bed: { id: bed.id, bedNumber: bed.bedNumber, status: 'OCCUPIED' }
      };
    }, {
      maxWait: 15000,
      timeout: 30000
    });

    // Run non-atomic secondary clinical/history updates concurrently outside the transaction
    // so slow WAN queries never expire the bed-allocation transaction lock
    await Promise.all([
      // 1. Auto-seed initial DailyObservation vitals migrated from OP or Emergency triage
      (async () => {
        if (vitals && (vitals.bloodPressure || vitals.temperature || vitals.pulseRate || vitals.pulse || vitals.respiratoryRate || vitals.saturation || vitals.spO2)) {
          try {
            await prisma.dailyObservation.create({
              data: {
                admissionId: result.id,
                observationDate: new Date(),
                temperature: vitals.temperature || null,
                bloodPressure: vitals.bloodPressure || null,
                pulse: vitals.pulseRate || vitals.pulse || null,
                respiratoryRate: vitals.respiratoryRate || null,
                spO2: vitals.saturation || vitals.spO2 || null,
                notes: 'Baseline Admission Vitals (Auto-migrated from OP/Intake triage)'
              }
            });
          } catch (e) {
            console.warn('Could not seed baseline vitals:', e);
          }
        }
      })(),

      // 2. If transferred from OP Visit, mark OP visit as COMPLETED and link IP admission without overwriting clinical notes
      (async () => {
        if (opVisitId) {
          try {
            const existingOp = await prisma.oPVisit.findUnique({
              where: { id: opVisitId },
              select: { notes: true }
            });
            const transferTag = `[Transferred to IP: #${result.id.slice(0, 8)}]`;
            let nextNotes: string = transferTag;
            const rawNotes = (existingOp?.notes || '').trim();
            if (rawNotes.startsWith('{')) {
              try {
                const parsed = JSON.parse(rawNotes);
                if (parsed && typeof parsed === 'object') {
                  nextNotes = JSON.stringify({
                    ...parsed,
                    transferredAdmissionId: result.id,
                    transferredTag: transferTag
                  });
                } else {
                  nextNotes = rawNotes;
                }
              } catch {
                nextNotes = `${rawNotes}\n${transferTag}`;
              }
            } else if (rawNotes) {
              nextNotes = rawNotes.includes(transferTag) ? rawNotes : `${rawNotes}\n${transferTag}`;
            }

            await prisma.oPVisit.update({
              where: { id: opVisitId },
              data: {
                status: 'COMPLETED',
                notes: nextNotes
              }
            });
          } catch (opErr) {
            console.warn('Could not update source OP visit:', opErr);
          }
        }
      })(),

      // 3. Save / Update Patient Medical History
      (async () => {
        if (medicalHistory) {
          try {
            const existingHistory = await prisma.patientMedicalHistory.findFirst({
              where: { patientId },
            });
            if (existingHistory) {
              await prisma.patientMedicalHistory.update({
                where: { id: existingHistory.id },
                data: {
                  preExistingDiseases: medicalHistory.preExistingDiseases || null,
                  chronicConditions: medicalHistory.chronicConditions || null,
                  pastSurgeries: medicalHistory.pastSurgeries || null,
                  familyMedicalHistory: medicalHistory.familyMedicalHistory || null,
                },
              });
            } else if (medicalHistory.preExistingDiseases || medicalHistory.pastSurgeries || medicalHistory.familyMedicalHistory) {
              await prisma.patientMedicalHistory.create({
                data: {
                  patientId,
                  preExistingDiseases: medicalHistory.preExistingDiseases || null,
                  chronicConditions: medicalHistory.chronicConditions || null,
                  pastSurgeries: medicalHistory.pastSurgeries || null,
                  familyMedicalHistory: medicalHistory.familyMedicalHistory || null,
                },
              });
            }
          } catch (mhErr) {
            console.warn('Could not save patient medical history:', mhErr);
          }
        }
      })(),

      // 4. Save / Update Patient Regular Medications
      (async () => {
        if (Array.isArray(medications)) {
          try {
            const incomingMeds = medications;
            const existingMedIds = incomingMeds.filter((m: any) => m.id).map((m: any) => m.id);
            await prisma.patientRegularMedication.deleteMany({
              where: {
                patientId,
                id: { notIn: existingMedIds },
              },
            });
            for (const med of incomingMeds) {
              if (med.reason && med.reason.includes('From OP Visit Prescription')) continue;
              if (med.id && String(med.id).startsWith('op-rx-')) continue;
              if (med.id) {
                await prisma.patientRegularMedication.update({
                  where: { id: med.id },
                  data: {
                    medicationName: med.medicationName,
                    dosage: med.dosage || null,
                    frequency: med.frequency || null,
                    reason: med.reason || null,
                    isActive: med.isActive ?? true,
                  },
                });
              } else if (med.medicationName && med.medicationName.trim()) {
                await prisma.patientRegularMedication.create({
                  data: {
                    patientId,
                    medicationName: med.medicationName.trim(),
                    dosage: med.dosage || null,
                    frequency: med.frequency || null,
                    reason: med.reason || null,
                    isActive: med.isActive ?? true,
                  },
                });
              }
            }
          } catch (medErr) {
            console.warn('Could not save patient regular medications:', medErr);
          }
        }
      })(),

      // 5. Save / Update Patient Allergies
      (async () => {
        if (Array.isArray(allergies)) {
          try {
            const incomingAllergies = allergies;
            const existingAllergyIds = incomingAllergies.filter((a: any) => a.id).map((a: any) => a.id);
            await prisma.patientAllergy.deleteMany({
              where: {
                patientId,
                id: { notIn: existingAllergyIds },
              },
            });
            for (const allergy of incomingAllergies) {
              if (allergy.id) {
                await prisma.patientAllergy.update({
                  where: { id: allergy.id },
                  data: {
                    allergyType: allergy.allergyType || 'Medicine',
                    allergenName: allergy.allergenName,
                    reaction: allergy.reaction || null,
                    severity: allergy.severity || 'Moderate',
                  },
                });
              } else if (allergy.allergenName && allergy.allergenName.trim()) {
                await prisma.patientAllergy.create({
                  data: {
                    patientId,
                    allergyType: allergy.allergyType || 'Medicine',
                    allergenName: allergy.allergenName.trim(),
                    reaction: allergy.reaction || null,
                    severity: allergy.severity || 'Moderate',
                  },
                });
              }
            }
          } catch (allErr) {
            console.warn('Could not save patient allergies:', allErr);
          }
        }
      })(),

      // 6. Auto-create MLC Accident Register record (RH/039)
      (async () => {
        if (admissionType === 'TRAUMA_MLC' && generatedArNo) {
          try {
            const accId = crypto.randomUUID();
            const year = new Date().getFullYear();
            const generatedFoilNo = `FOIL-${year}-${generatedArNo.split('/').pop() || '0001'}`;
            const acc = accidentData || {};

            await prisma.$executeRawUnsafe(
              `INSERT INTO accident_registers (
                id, arNumber, ipNumber, uhid, patientName, age, gender, fatherOrHusbandName,
                occupation, address, phone, identificationMarks, modeOfArrival, broughtBy,
                relationship, isPoliceInformed, policeStation, policeIntimationDate, foilNumber,
                emergencyType, mechanismOfInjury, thirdPartyVehicleNo, siteOfAccident, landmark,
                incidentDateTime, injuriesSustained, injuryNature, isDyingDeclaration, outcome,
                doctorName, doctorRegNo, createdAt, updatedAt
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, NOW(), ?, ?, 0, 'ADMISSION_TO_WARD', ?, ?, NOW(), NOW())`,
              accId,
              generatedArNo,
              result.id.slice(0, 8),
              result.patient.patientId,
              `${result.patient.firstName} ${result.patient.lastName || ''}`.trim(),
              parseInt(result.patient.age?.toString() || '0', 10),
              result.patient.gender || 'M',
              acc.fatherOrHusbandName || null,
              acc.occupation || null,
              result.patient.address || acc.address || null,
              result.patient.phone || acc.phone || null,
              acc.identificationMarks ? JSON.stringify(Array.isArray(acc.identificationMarks) ? acc.identificationMarks : [acc.identificationMarks]) : null,
              acc.modeOfArrival || 'Ambulance / Emergency Walk-in',
              acc.broughtBy || 'Attender / Emergency Service',
              acc.relationship || 'Relative',
              acc.isPoliceInformed !== false ? 1 : 0,
              acc.policeStation || 'Local Police Station',
              generatedFoilNo,
              acc.emergencyType || 'RTA / Trauma',
              acc.mechanismOfInjury || null,
              acc.thirdPartyVehicleNo || null,
              acc.siteOfAccident || null,
              acc.landmark || null,
              acc.injuriesSustained ? JSON.stringify(Array.isArray(acc.injuriesSustained) ? acc.injuriesSustained : [acc.injuriesSustained]) : null,
              acc.injuryNature || 'GRIEVOUS',
              result.doctor ? `Dr. ${result.doctor.firstName} ${result.doctor.lastName || ''}`.trim() : 'Duty Medical Officer',
              result.doctor?.employeeCode || 'REG-MED'
            );
          } catch (accErr) {
            console.error('Error auto-creating accident register:', accErr);
          }
        }
      })()
    ]);

    ipServerCache.invalidateAllAdmissionData();

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    console.error('Error creating admission:', error);
    return NextResponse.json({
      error: 'Failed to create admission',
      details: error?.message || 'Unknown error'
    }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER', 'FRONT_DESK', 'RECEPTIONIST']);
