import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';

async function _hms_GET(
  request: NextRequest,
  { params }: { params: { admissionId: string } }
) {
  try {
    const { admissionId } = params;
    const urlParams = request.nextUrl.searchParams;
    const queryPackageId = urlParams.get('surgeryPackageId');
    const billEndAtParam = urlParams.get('billEndAt');
    const forceRefresh = urlParams.get('refresh') === 'true' || Boolean(billEndAtParam);

    // ⚡ Ultra-fast in-memory cache hit (< 3ms response)
    if (!queryPackageId && !forceRefresh && !billEndAtParam) {
      const cached = ipServerCache.getBillingCalculation(admissionId);
      if (cached) {
        return NextResponse.json(cached);
      }
    }

    // ⚡ Parallel DB fetch: fetch admission, wards (if not cached), procedures, consumables, returns, medications & master pricing concurrently
    let allWards: any[] | null = ipServerCache.getAllWards();

    const [
      admission,
      procedures,
      consumables,
      itemReturns,
      medications,
      testMasterResult,
      wardsResult
    ] = await Promise.all([
      prisma.admission.findUnique({
      where: { id: admissionId },
      include: {
        patient: true,
        doctor: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            specialization: true,
            consultationFee: true,
          }
        }
      }
      }),
      prisma.iPProcedure.findMany({
        where: { admissionId }
      }),
      prisma.iPConsumable.findMany({
        where: { admissionId }
      }),
      prisma.iPReturn.findMany({
        where: { admissionId }
      }),
      prisma.iPMedication.findMany({
        where: { admissionId },
        include: {
          administrations: true
        }
      }),
      prisma.$queryRawUnsafe('SELECT testName, category, price FROM diagnostic_tests').catch(e => {
        console.warn('Could not load diagnostic pricing master table:', e);
        return [] as any[];
      }),
      allWards ? Promise.resolve(allWards) : prisma.ward.findMany({
        include: {
          rooms: {
            include: { beds: true }
          }
        }
      }).catch(e => {
        console.warn('Could not load wards:', e);
        return [] as any[];
      })
    ]);

    const [consultantVisitsResult, doctorsResult, bedsideEquipmentResult, ipProceduresResult, doctorFeeMasterRows, wardChargesRows] = await Promise.all([
      prisma.$queryRawUnsafe(
        `SELECT id, doctorId, doctorName, specialization, DATE_FORMAT(visitDate, '%Y-%m-%d') AS visitDate, visitTime, dayNumber, visitType FROM consultant_visits WHERE admissionId = ? ORDER BY visitDate ASC, visitTime ASC, createdAt ASC`,
        admissionId
      ).catch(() => [] as any[]),
      prisma.employee.findMany({
        where: { employeeType: 'DOCTOR' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          specialization: true,
          consultationFee: true
        }
      }).catch(() => [] as any[]),
      prisma.$queryRawUnsafe(
        `SELECT id, itemName, DATE_FORMAT(usageDate, '%Y-%m-%d') AS usageDate, DATE_FORMAT(endDate, '%Y-%m-%d') AS endDate, startTime, endTime, totalHours, hourlyRate, totalAmount, staffSign, remarks FROM ip_bedside_equipment_usage WHERE admissionId = ? ORDER BY usageDate ASC, startTime ASC, createdAt ASC`,
        admissionId
      ).catch(() => [] as any[]),
      prisma.$queryRawUnsafe(
        `SELECT id, procedureName, billingType, DATE_FORMAT(usageDate, '%Y-%m-%d') AS usageDate, DATE_FORMAT(endDate, '%Y-%m-%d') AS endDate, startTime, endTime, quantity, totalHours, unitRate, totalAmount, staffSign, remarks FROM ip_procedure_logs WHERE admissionId = ? ORDER BY usageDate ASC, createdAt ASC`,
        admissionId
      ).catch(() => [] as any[]),
      prisma.$queryRawUnsafe(
        `SELECT settingValue FROM hospital_settings WHERE settingKey = 'doctor_fee_master' LIMIT 1`
      ).catch(() => [] as any[]),
      prisma.$queryRawUnsafe(
        `SELECT settingValue FROM hospital_settings WHERE settingKey = 'ward_charges_master' LIMIT 1`
      ).catch(() => [] as any[])
    ]);

    if (!admission) {
      return NextResponse.json(
        { success: false, error: 'Admission not found' },
        { status: 404 }
      );
    }

    if (!allWards && wardsResult) {
      allWards = wardsResult as any[];
      ipServerCache.setAllWards(allWards);
    }
    const wardsList = (allWards || []) as any[];

    // Check if admission has surgery package saved or passed in query
    let activePackageId = queryPackageId;
    if (!activePackageId) {
      try {
        const pkgQuery: any[] = await prisma.$queryRawUnsafe(
          'SELECT surgeryPackageId FROM admissions WHERE id = ? LIMIT 1',
          admissionId
        );
        if (pkgQuery && pkgQuery.length > 0 && pkgQuery[0].surgeryPackageId) {
          activePackageId = pkgQuery[0].surgeryPackageId;
        }
      } catch (e) {
        console.warn('Could not read surgeryPackageId from admissions:', e);
      }
    }

    // ⚡ Concurrently fetch surgery package and diagnostic orders
    const [surgeryPackageResult, diagnosticOrdersResult] = await Promise.all([
      (activePackageId && activePackageId !== 'NONE')
        ? prisma.$queryRawUnsafe('SELECT * FROM surgery_packages WHERE id = ? LIMIT 1', activePackageId).catch(e => {
            console.warn('Could not load surgery package:', e);
            return [] as any[];
          })
        : Promise.resolve([] as any[]),
      prisma.diagnosticOrder.findMany({
        where: {
          OR: [
            { admissionId },
            {
              patientId: admission.patientId,
              status: 'PENDING_PAYMENT'
            }
          ]
        },
        include: {
        items: {
          select: {
            id: true,
            orderId: true,
            bodyPart: true,
            scanType: true,
            cost: true,
            status: true
          }
        }
      }
      }).catch(e => {
        console.warn('Could not load diagnostic orders:', e);
        return [] as any[];
      })
    ]);

    let surgeryPackage: any = null;
    if (surgeryPackageResult && (surgeryPackageResult as any[]).length > 0) {
      surgeryPackage = (surgeryPackageResult as any[])[0];
    }

    // Get ward info — use multi-step fallback so we always find the daily rate
    let ward: any = null;

    // Step 1: exact room number match
    for (const w of wardsList) {
      if (w.rooms?.some((r: any) => r.roomNumber === admission.roomNumber)) {
        ward = w; break;
      }
    }
    // Step 2: bed number match (any room)
    if (!ward) {
      for (const w of wardsList) {
        if (w.rooms?.some((r: any) => r.beds?.some((b: any) => b.bedNumber === admission.bedNumber))) {
          ward = w; break;
        }
      }
    }
    // Step 3: fallback to first available ward
    if (!ward && wardsList.length > 0) {
      ward = wardsList[0];
    }

    // Calculate stay duration (24h = 1 day, 1-hour grace period, >1h up to 12h = +0.5 day, >12h = +1 day)
    const parsedBillEnd = billEndAtParam ? new Date(billEndAtParam) : null;
    const endDate = (parsedBillEnd && !isNaN(parsedBillEnd.getTime()))
      ? parsedBillEnd
      : (admission.dischargeDate ? new Date(admission.dischargeDate) : new Date());
    const startDate = new Date(admission.admissionDate);
    const totalHours = Math.max(0, (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60));
    const fullDays = Math.floor(totalHours / 24);
    const extraHours = totalHours - fullDays * 24;
    let days = 1;
    if (fullDays >= 1) {
      if (extraHours <= 1) {
        days = fullDays;
      } else if (extraHours <= 12) {
        days = fullDays + 0.5;
      } else {
        days = fullDays + 1;
      }
    }
    const roomRatePerDay = ward ? parseFloat(ward.dailyRoomCharge.toString()) : 0;
    const standardRoomCharges = Math.round(days * roomRatePerDay * 100) / 100;

    // Parse Ward-wise Nursing/BioMedical charges & Doctor Room Visiting Fee Master (always available for IP billing)
    let wardChargesMap: Record<string, any> = {};
    try {
      if (Array.isArray(wardChargesRows) && wardChargesRows.length > 0 && wardChargesRows[0]?.settingValue) {
        const raw = wardChargesRows[0].settingValue;
        wardChargesMap = typeof raw === 'string' ? JSON.parse(raw) : raw;
      }
    } catch {}
    const wardExtraCharges = ward?.id ? (wardChargesMap[ward.id] || {}) : {};
    const roomNursingRatePerDay = Number(wardExtraCharges.dailyNursingCharge || 0);
    const roomBioMedicalRatePerDay = Number(wardExtraCharges.dailyBioMedicalCharge || 0);

    let doctorFeeMaster: Record<string, any> = {};
    try {
      if (Array.isArray(doctorFeeMasterRows) && doctorFeeMasterRows.length > 0 && doctorFeeMasterRows[0]?.settingValue) {
        const rawVal = doctorFeeMasterRows[0].settingValue;
        doctorFeeMaster = typeof rawVal === 'string' ? JSON.parse(rawVal) : rawVal;
      }
    } catch {}

    const resolveDoctorRoomVisitFee = (docId: string | null | undefined, fallbackFee: number): number => {
      if (!docId || !doctorFeeMaster?.[docId]?.roomVisitingCharges) return fallbackFee;
      const roomCharges: Record<string, any> = doctorFeeMaster[docId].roomVisitingCharges || {};
      const candidates = [
        ward?.id,
        ward?.wardType,
        ward?.wardName,
        admission.roomNumber,
      ]
        .filter(Boolean)
        .map((c: any) => String(c).trim().toLowerCase());

      for (const [k, val] of Object.entries(roomCharges)) {
        const numVal = Number(val);
        if (!isNaN(numVal) && numVal > 0 && candidates.includes(k.trim().toLowerCase())) {
          return numVal;
        }
      }
      for (const [k, val] of Object.entries(roomCharges)) {
        const numVal = Number(val);
        const normKey = k.trim().toLowerCase().replace(/\s+ward$/i, '').trim();
        if (!isNaN(numVal) && numVal > 0 && normKey && candidates.some(c => c.replace(/\s+ward$/i, '').trim() === normKey || c.includes(normKey) || normKey.includes(c))) {
          return numVal;
        }
      }
      return fallbackFee;
    };

    const doctorRoomFees: Record<string, number> = {};
    if (Array.isArray(doctorsResult)) {
      for (const d of doctorsResult as any[]) {
        doctorRoomFees[d.id] = resolveDoctorRoomVisitFee(d.id, Number(d.consultationFee || 0));
      }
    }
    const primaryDoctorRoomFee = admission.doctorId
      ? (doctorRoomFees[admission.doctorId] ?? resolveDoctorRoomVisitFee(admission.doctorId, Number(admission.doctor?.consultationFee || 0)))
      : 0;

    const standardProcedureCharges = procedures.reduce((sum, proc) => sum + (parseFloat(proc.cost?.toString() || '0')), 0);
    const totalConsumableCharges = consumables.reduce((sum, cons) => sum + parseFloat(cons.totalCost.toString()), 0);
    const missingItemCharges = itemReturns.reduce((sum, ret) => {
      const itemCost = (ret.quantity || 0) * 100;
      return sum + itemCost;
    }, 0);

    const resolvedMedications = await Promise.all(
      medications.map(async (med: any) => {
        const isIvFluid =
          med.frequency === 'IV_FLUID' ||
          med.duration === 'IV Fluid' ||
          String(med.notes || '').includes('[IV_FLUID]');
        if (isIvFluid) {
          return { ...med, resolvedCost: 0 };
        }
        let medCost = parseFloat(med.cost?.toString() || '0');
        if (medCost <= 0 && med.medicineName) {
          try {
            const rows: any[] = await prisma.$queryRawUnsafe(
              'SELECT sale_rate, mrp FROM billing_items WHERE is_active = 1 AND (item_name = ? OR item_name LIKE ? OR generic_name LIKE ?) LIMIT 1',
              med.medicineName, `%${med.medicineName}%`, `%${med.medicineName}%`
            );
            if (rows && rows.length > 0) {
              const unitPrice = parseFloat(rows[0].sale_rate || rows[0].mrp || '0');
              if (unitPrice > 0) medCost = unitPrice;
            }
          } catch {}
        }
        return { ...med, resolvedCost: medCost };
      })
    );
    const totalMedicationCharges = resolvedMedications.reduce((sum: number, med: any) => {
      const cost = med.resolvedCost || 0;
      return sum + cost;
    }, 0);

    // Fetch dynamic prices from the Master table
    let priceMap = new Map<string, number>();
    let categoryMap = new Map<string, number>();
    const testMaster = (testMasterResult || []) as any[];
    testMaster.forEach((t: any) => {
      const price = Number(t.price);
      priceMap.set(t.testName, price);
      if (!categoryMap.has(t.category)) {
        categoryMap.set(t.category, price);
      }
    });

    const diagnosticOrders = (diagnosticOrdersResult || []) as any[];
    const allDiagnosticItems: any[] = [];
    let diagnosticCharges = 0;
    let alreadyPaidDiagnosticCharges = 0;

    diagnosticOrders.forEach((order: any) => {
      (order.items || []).forEach((item: any) => {
        if (item.status === 'CANCELLED') return;
        const storedCost = parseFloat(item.cost?.toString() || '0');
        const masterCost = priceMap.get(item.bodyPart) || priceMap.get(item.scanType) || categoryMap.get(item.scanType) || 0;
        const cost = storedCost > 0 ? storedCost : masterCost;
        const isPaid = item.status === 'BILLED';

        allDiagnosticItems.push({
          ...item,
          cost,
          orderId: order.id,
          isPaid,
        });

        if (isPaid) {
          alreadyPaidDiagnosticCharges += cost;
        } else {
          diagnosticCharges += cost;
        }
      });
    });

    // Build breakdown with Surgery Package logic
    const breakdown: any = {};
    let inclusionsList: string[] = [];
    let exclusionsAndExtras: string[] = [];

    if (surgeryPackage) {
      const pkgPrice = parseFloat(surgeryPackage.packagePrice.toString());
      const includedDays = parseInt(surgeryPackage.includedDays?.toString() || '1') || 1;
      const consLimit = parseFloat(surgeryPackage.includedConsumablesLimit?.toString() || '0');
      const medsLimit = parseFloat(surgeryPackage.includedMedicinesLimit?.toString() || '0');

      // 1. Primary Surgery Package Line Item
      breakdown.surgeryPackage = {
        description: `Agreed Surgery Package: ${surgeryPackage.packageName}`,
        quantity: 1,
        unitPrice: pkgPrice,
        amount: pkgPrice,
        isPackage: true,
        packageDetails: {
          id: surgeryPackage.id,
          name: surgeryPackage.packageName,
          category: surgeryPackage.category,
          price: pkgPrice,
          includedDays,
          includedRoomType: surgeryPackage.includedRoomType,
          includedConsumablesLimit: consLimit,
          includedMedicinesLimit: medsLimit,
          inclusions: surgeryPackage.inclusions,
          exclusions: surgeryPackage.exclusions
        }
      };

      inclusionsList.push(`Predefined Agreed Surgery Package: ₹${pkgPrice.toLocaleString('en-IN')}`);
      inclusionsList.push(`Operating Theatre (OT) & Lead Surgeon / Anesthesia Fees`);

      // 2. Room Stay Allowance & Category Upgrade / Extra Days
      let includedWardRate = 1000;
      if (surgeryPackage.includedRoomType) {
        const pkgRoomType = String(surgeryPackage.includedRoomType).trim().toUpperCase();
        const matchedWard = wardsList.find(w => 
          w.wardType?.toUpperCase() === pkgRoomType || 
          w.wardName?.trim().toUpperCase() === pkgRoomType
        );
        if (matchedWard) {
          includedWardRate = parseFloat(matchedWard.dailyRoomCharge.toString());
        } else {
          const genWard = wardsList.find(w => 
            w.wardType?.toUpperCase() === 'GENERAL' || 
            w.wardName?.toLowerCase().includes('general')
          );
          if (genWard) {
            includedWardRate = parseFloat(genWard.dailyRoomCharge.toString());
          }
        }
      }

      const coveredDays = Math.min(days, includedDays);
      const extraStayDays = Math.max(0, days - includedDays);
      const upgradePerDay = Math.max(0, roomRatePerDay - includedWardRate);
      const upgradeCharges = coveredDays * upgradePerDay;
      const extraDaysRoomCharges = extraStayDays * roomRatePerDay;
      const totalExtraRoomCharges = upgradeCharges + extraDaysRoomCharges;
      const includedRoomAllowance = coveredDays * includedWardRate;

      // 2a. Room Stay Package Allowance (INCLUDED in Package)
      breakdown.roomCharges = {
        description: `Package Included Stay: ${coveredDays} of ${includedDays} day${includedDays !== 1 ? 's' : ''} allowance (${surgeryPackage.includedRoomType || 'GENERAL'} Ward @ ₹${includedWardRate.toLocaleString('en-IN')}/day)`,
        quantity: coveredDays,
        unitPrice: includedWardRate,
        amount: 0,
        originalAmount: includedRoomAllowance,
        allowanceCovered: includedRoomAllowance,
        isIncluded: true
      };
      inclusionsList.push(`Room Stay: ${coveredDays} day(s) allowance @ ₹${includedWardRate.toLocaleString('en-IN')}/day covered in package (${surgeryPackage.includedRoomType || 'GENERAL'})`);

      // 2b. Room Upgrade / Extra Stay (EXCLUDED / EXTRA CHARGE)
      if (totalExtraRoomCharges > 0) {
        let desc = '';
        if (upgradeCharges > 0 && extraStayDays > 0) {
          desc = `Room Upgrade: ${ward?.wardName || 'Deluxe'} (₹${roomRatePerDay.toLocaleString('en-IN')}/day − ₹${includedWardRate.toLocaleString('en-IN')}/day allowance = ₹${upgradePerDay.toLocaleString('en-IN')}/day × ${coveredDays}d) + ${extraStayDays} extra day(s) @ ₹${roomRatePerDay.toLocaleString('en-IN')}/day`;
        } else if (upgradeCharges > 0) {
          desc = `Room Upgrade: ${ward?.wardName || 'Deluxe'} (₹${roomRatePerDay.toLocaleString('en-IN')}/day) − Package Allowance (₹${includedWardRate.toLocaleString('en-IN')}/day) = ₹${upgradePerDay.toLocaleString('en-IN')}/day × ${coveredDays} day${coveredDays !== 1 ? 's' : ''}`;
        } else {
          desc = `Extra Room Stay: ${extraStayDays} extra day(s) beyond package allowance @ ₹${roomRatePerDay.toLocaleString('en-IN')}/day`;
        }

        breakdown.roomUpgrade = {
          description: desc,
          quantity: coveredDays,
          unitPrice: upgradePerDay,
          amount: totalExtraRoomCharges,
          originalAmount: standardRoomCharges,
          upgradeRate: upgradePerDay,
          actualRate: roomRatePerDay,
          packageAllowanceRate: includedWardRate,
          isIncluded: false,
          isExtra: true
        };
        exclusionsAndExtras.push(`Room Upgrade / Extra Charges: ₹${totalExtraRoomCharges.toLocaleString('en-IN')}`);
      }

      // 3. Treatment & Procedures (Covered in Package - only if recorded)
      if (procedures.length > 0) {
        breakdown.procedures = {
          description: `Surgical Treatment & Procedures (${procedures.length} procedure${procedures.length !== 1 ? 's' : ''} - INCLUDED in Surgery Package)`,
          quantity: procedures.length,
          unitPrice: 0,
          amount: 0,
          originalAmount: standardProcedureCharges,
          isIncluded: true
        };
        inclusionsList.push(`Primary Surgical Procedure & OT Treatment covered in package`);
      }

      // 4. Medications (Covered in Package allowance - only if prescribed)
      if (medications.length > 0) {
        if (medsLimit > 0) {
          const extraMeds = Math.max(0, totalMedicationCharges - medsLimit);
          if (extraMeds === 0) {
            breakdown.medications = {
              description: `Routine Medications (${medications.length} items prescribed - Fully covered under ₹${medsLimit.toLocaleString('en-IN')} allowance)`,
              quantity: medications.length,
              unitPrice: 0,
              amount: 0,
              originalAmount: totalMedicationCharges,
              isIncluded: true
            };
            inclusionsList.push(`Medications: Routine medications up to ₹${medsLimit.toLocaleString('en-IN')} covered in package`);
          } else {
            breakdown.medications = {
              description: `Extra Medications (Total ₹${totalMedicationCharges.toFixed(0)} - ₹${medsLimit.toFixed(0)} package allowance)`,
              quantity: medications.length,
              unitPrice: extraMeds,
              amount: extraMeds,
              originalAmount: totalMedicationCharges,
              isIncluded: false,
              coveredAmount: medsLimit,
              extraAmount: extraMeds
            };
            inclusionsList.push(`Medications: Covered up to package allowance ₹${medsLimit.toLocaleString('en-IN')}`);
            exclusionsAndExtras.push(`Extra Medications above allowance: ₹${extraMeds.toLocaleString('en-IN')}`);
          }
        } else {
          breakdown.medications = {
            description: `Routine Medications (${medications.length} items - INCLUDED in Surgery Package)`,
            quantity: medications.length,
            unitPrice: 0,
            amount: 0,
            originalAmount: totalMedicationCharges,
            isIncluded: true
          };
          inclusionsList.push(`Standard Routine Post-Op Medications covered in package`);
        }
      }

      // 5. Consumables (Covered in Package allowance - only if recorded)
      if (consumables.length > 0) {
        if (consLimit > 0) {
          const extraConsumables = Math.max(0, totalConsumableCharges - consLimit);
          if (extraConsumables === 0) {
            breakdown.consumables = {
              description: `OT Consumables (${consumables.length} items - Fully covered under ₹${consLimit.toLocaleString('en-IN')} allowance)`,
              quantity: consumables.reduce((sum, c) => sum + c.quantity, 0),
              unitPrice: 0,
              amount: 0,
              originalAmount: totalConsumableCharges,
              isIncluded: true
            };
            inclusionsList.push(`Consumables: Standard consumables up to ₹${consLimit.toLocaleString('en-IN')} covered in package`);
          } else {
            breakdown.consumables = {
              description: `Extra Consumables (Total ₹${totalConsumableCharges.toFixed(0)} - ₹${consLimit.toFixed(0)} package allowance)`,
              quantity: consumables.reduce((sum, c) => sum + c.quantity, 0),
              unitPrice: extraConsumables,
              amount: extraConsumables,
              originalAmount: totalConsumableCharges,
              isIncluded: false,
              coveredAmount: consLimit,
              extraAmount: extraConsumables
            };
            inclusionsList.push(`Consumables: Covered up to package allowance ₹${consLimit.toLocaleString('en-IN')}`);
            exclusionsAndExtras.push(`Extra Consumables above allowance: ₹${extraConsumables.toLocaleString('en-IN')}`);
          }
        } else {
          breakdown.consumables = {
            description: `Standard OT Consumables (${consumables.length} items - INCLUDED in Surgery Package)`,
            quantity: consumables.reduce((sum, c) => sum + c.quantity, 0),
            unitPrice: 0,
            amount: 0,
            originalAmount: totalConsumableCharges,
            isIncluded: true
          };
          inclusionsList.push(`Standard OT Consumables covered in package`);
        }
      }

      // 6. Diagnostics Breakdown (Package Included Tests vs Non-Package Extra Tests)
      const packageIncludedTests: string[] = (surgeryPackage.inclusions || '')
        .split(',')
        .map((s: string) => s.trim().toLowerCase())
        .filter(Boolean);

      const isItemInPackage = (item: any): boolean => {
        if (packageIncludedTests.length === 0) return false;
        const bodyPart = (item.bodyPart || '').trim().toLowerCase();
        const scanType = (item.scanType || '').trim().toLowerCase();

        // 1. Exact match with bodyPart or scanType
        if (packageIncludedTests.some(inc => inc === bodyPart || inc === scanType)) {
          return true;
        }

        // 2. Substring match for specific bodyPart (not 'general')
        if (bodyPart && bodyPart !== 'general') {
          if (packageIncludedTests.some(inc => bodyPart.includes(inc) || inc.includes(bodyPart))) {
            return true;
          }
        }

        // 3. Match from result JSON if available
        if (item.result) {
          try {
            const resObj = typeof item.result === 'string' ? JSON.parse(item.result) : item.result;
            if (resObj.parameters && Array.isArray(resObj.parameters)) {
              for (const p of resObj.parameters) {
                const pName = (p.name || '').trim().toLowerCase();
                if (packageIncludedTests.some(inc => inc === pName || inc.includes(pName) || pName.includes(inc))) {
                  return true;
                }
              }
            }
          } catch {}
        }

        // 4. ScanType matching if bodyPart is 'general'
        if (scanType && packageIncludedTests.some(inc => inc === scanType || inc.includes(scanType) || scanType.includes(inc))) {
          return true;
        }

        return false;
      };

      const includedDiagItems: any[] = [];
      const extraDiagItems: any[] = [];
      let includedDiagCharges = 0;
      let extraDiagCharges = 0;
      let alreadyPaidExtraDiagCharges = 0;

      allDiagnosticItems.forEach((itemWithCost: any) => {
        if (isItemInPackage(itemWithCost)) {
          includedDiagItems.push(itemWithCost);
          includedDiagCharges += itemWithCost.cost;
        } else {
          extraDiagItems.push(itemWithCost);
          if (itemWithCost.isPaid) {
            alreadyPaidExtraDiagCharges += itemWithCost.cost;
          } else {
            extraDiagCharges += itemWithCost.cost;
          }
        }
      });

      // 6a. Package Included Diagnostics
      if (includedDiagItems.length > 0) {
        const testNames = includedDiagItems.map(i => i.bodyPart !== 'General' ? i.bodyPart : i.scanType).join(', ');
        breakdown.diagnostics = {
          description: `Package Included Diagnostics (${includedDiagItems.length} test${includedDiagItems.length !== 1 ? 's' : ''}: ${testNames})`,
          quantity: includedDiagItems.length,
          unitPrice: 0,
          amount: 0,
          originalAmount: includedDiagCharges,
          isIncluded: true,
          includedItems: includedDiagItems
        };
        inclusionsList.push(`Diagnostics: ${testNames} covered under package`);
      }

      // 6b. Non-Package Extra Diagnostics (NOT INCLUDED in Package; already-paid tests shown with amount but excluded from total)
      if (extraDiagItems.length > 0) {
        const extraTestNames = extraDiagItems.map(i => i.bodyPart !== 'General' ? i.bodyPart : i.scanType).join(', ');
        breakdown.diagnosticExtras = {
          description: alreadyPaidExtraDiagCharges > 0 && extraDiagCharges === 0
            ? `Extra Diagnostics (${extraDiagItems.length} test${extraDiagItems.length !== 1 ? 's' : ''} — Already Paid in OP/Cashier)`
            : `Extra Diagnostics (Non-Package: ${extraTestNames})`,
          quantity: extraDiagItems.length,
          unitPrice: extraDiagItems.length > 0 ? extraDiagCharges / extraDiagItems.length : 0,
          amount: extraDiagCharges,
          originalAmount: extraDiagCharges + alreadyPaidExtraDiagCharges,
          alreadyPaidAmount: alreadyPaidExtraDiagCharges,
          isIncluded: false,
          isExtra: true,
          extraItems: extraDiagItems
        };
        if (extraDiagCharges > 0) {
          exclusionsAndExtras.push(`Extra Diagnostics not in package (${extraTestNames}): ₹${extraDiagCharges.toLocaleString('en-IN')}`);
        }
      }

      // Append package custom inclusions/exclusions text
      if (surgeryPackage.inclusions) {
        const customInc = surgeryPackage.inclusions.split(',').map((s: string) => s.trim()).filter(Boolean);
        inclusionsList.push(...customInc);
      }
      if (surgeryPackage.exclusions) {
        const customExc = surgeryPackage.exclusions.split(',').map((s: string) => s.trim()).filter(Boolean);
        exclusionsAndExtras.push(...customExc);
      }
    } else {
      // Standard Fee-for-Service IP Billing (No Surgery Package)
      breakdown.roomCharges = {
        description: `Room charges (${days} days @ ₹${roomRatePerDay}/day)`,
        quantity: days,
        unitPrice: roomRatePerDay,
        amount: standardRoomCharges,
      };

      // Ward-wise Nursing & Bio Medical Charges
      const nursingRatePerDay = roomNursingRatePerDay;
      const bioMedicalRatePerDay = roomBioMedicalRatePerDay;

      if (nursingRatePerDay > 0) {
        breakdown.nursingCharges = {
          description: `Nursing & Bedside Care Charges (${days} days @ ₹${nursingRatePerDay}/day)`,
          quantity: days,
          unitPrice: nursingRatePerDay,
          amount: days * nursingRatePerDay,
        };
      }

      if (bioMedicalRatePerDay > 0) {
        breakdown.bioMedicalCharges = {
          description: `Bio Medical Waste & Equipment Charges (${days} days @ ₹${bioMedicalRatePerDay}/day)`,
          quantity: days,
          unitPrice: bioMedicalRatePerDay,
          amount: days * bioMedicalRatePerDay,
        };
      }

      if (medications.length > 0) {
        breakdown.medications = {
          description: `Medications (${medications.length} items prescribed)`,
          quantity: medications.length,
          unitPrice: resolvedMedications.length > 0 ? (totalMedicationCharges / resolvedMedications.length) : 0,
          items: resolvedMedications.map((m: any) => ({
            id: m.id,
            medicineName: m.medicineName,
            dosage: m.dosage,
            frequency: m.frequency,
            duration: m.duration,
            cost: m.resolvedCost || 0
          })),
          amount: totalMedicationCharges,
        };
      }

      if (allDiagnosticItems.length > 0) {
        const unpaidCount = allDiagnosticItems.filter(i => !i.isPaid).length;
        const paidCount = allDiagnosticItems.filter(i => i.isPaid).length;
        let diagDesc = `Diagnostics (${diagnosticOrders.length} orders)`;
        if (paidCount > 0 && unpaidCount === 0) {
          diagDesc = `Diagnostics (${paidCount} test${paidCount !== 1 ? 's' : ''} — Already Paid in OP/Cashier)`;
        } else if (paidCount > 0 && unpaidCount > 0) {
          diagDesc = `Diagnostics (${unpaidCount} pending, ${paidCount} already paid in OP/Cashier)`;
        }

        breakdown.diagnostics = {
          description: diagDesc,
          quantity: allDiagnosticItems.length,
          unitPrice: unpaidCount > 0 ? diagnosticCharges / unpaidCount : 0,
          amount: diagnosticCharges,
          originalAmount: diagnosticCharges + alreadyPaidDiagnosticCharges,
          alreadyPaidAmount: alreadyPaidDiagnosticCharges,
          items: allDiagnosticItems,
        };
      }

      if (standardProcedureCharges > 0) {
        breakdown.procedures = {
          description: `Procedures (${procedures.length} procedures)`,
          quantity: procedures.length,
          unitPrice: standardProcedureCharges / procedures.length,
          amount: standardProcedureCharges,
        };
      }

      if (totalConsumableCharges > 0) {
        breakdown.consumables = {
          description: `Consumables (${consumables.length} items)`,
          quantity: consumables.reduce((sum, c) => sum + c.quantity, 0),
          unitPrice: totalConsumableCharges / consumables.reduce((sum, c) => sum + c.quantity, 0),
          amount: totalConsumableCharges,
        };
      }

      if (missingItemCharges > 0) {
        breakdown.missingItems = {
          description: `Missing/Damaged Items Charges`,
          quantity: 1,
          unitPrice: missingItemCharges,
          amount: missingItemCharges,
        };
      }
    }

    // Hospital Inpatient Registration / Admission Fee (Deferred from IP intake to IP Billing ledger)
    try {
      const rows: any[] = await prisma.$queryRawUnsafe(
        "SELECT settingValue FROM hospital_settings WHERE settingKey = 'registration_fee' LIMIT 1"
      );
      if (rows && rows.length > 0) {
        const parsed = typeof rows[0].settingValue === 'string' ? JSON.parse(rows[0].settingValue) : rows[0].settingValue;
        if (parsed?.isEnabled && Number(parsed?.amount) > 0) {
          const feeAmt = Number(parsed.amount);
          const isPkgIncluded = surgeryPackage && surgeryPackage.inclusions?.toLowerCase().includes('registration');
          breakdown.registrationFee = {
            description: 'Hospital Inpatient Registration & Admission Fee',
            quantity: 1,
            unitPrice: feeAmt,
            amount: isPkgIncluded ? 0 : feeAmt,
            originalAmount: feeAmt,
            isIncluded: Boolean(isPkgIncluded),
          };
          if (isPkgIncluded) {
            inclusionsList.push('Hospital Registration Fee: Covered in package');
          }
        }
      }
    } catch (e) {
      console.warn('Could not read registration_fee setting:', e);
    }

    // Consultant Bedside Visits / Doctor Fee
    const consultantVisitsRaw = Array.isArray(consultantVisitsResult) ? consultantVisitsResult : [];
    if (consultantVisitsRaw.length > 0) {
      const doctorsList = Array.isArray(doctorsResult) ? doctorsResult : [];
      const normalizeDocName = (name: string) =>
        (name || '')
          .toLowerCase()
          .replace(/^dr\.?\s*/i, '')
          .replace(/\s+/g, ' ')
          .trim();

      const doctorById = new Map<string, { id: string; name: string; spec: string; fee: number }>();
      const doctorByName = new Map<string, { id: string; name: string; spec: string; fee: number }>();

      doctorsList.forEach((d: any) => {
        const fullName = `Dr. ${d.firstName || ''} ${d.lastName || ''}`.trim();
        const entry = {
          id: d.id,
          name: fullName,
          spec: d.specialization || 'Consultant',
          fee: Number(d.consultationFee || 0)
        };
        doctorById.set(d.id, entry);
        doctorByName.set(normalizeDocName(fullName), entry);
      });

      // Uses outer doctorFeeMaster and resolveDoctorRoomVisitFee

      const visitItems = consultantVisitsRaw.map((v: any) => {
        const matched =
          (v.doctorId ? doctorById.get(v.doctorId) : undefined) ||
          doctorByName.get(normalizeDocName(v.doctorName || ''));
        const docId = v.doctorId || matched?.id || null;
        const baseFee = matched ? matched.fee : 0;
        const fee = resolveDoctorRoomVisitFee(docId, baseFee);
        return {
          id: v.id,
          doctorId: docId,
          doctorName: v.doctorName || matched?.name || 'Consultant Doctor',
          specialization: v.specialization || matched?.spec || 'Consultant',
          visitDate: v.visitDate ? String(v.visitDate) : '',
          visitTime: v.visitTime || '',
          dayNumber: Number(v.dayNumber || 1),
          visitType: v.visitType || 'ROUTINE',
          fee
        };
      });

      const doctorSummaryMap = new Map<string, { doctorName: string; specialization: string; visitsCount: number; feePerVisit: number; totalFee: number }>();
      visitItems.forEach((v: any) => {
        const key = normalizeDocName(v.doctorName) || v.doctorName;
        const existing = doctorSummaryMap.get(key);
        if (existing) {
          existing.visitsCount += 1;
          existing.totalFee += v.fee;
        } else {
          doctorSummaryMap.set(key, {
            doctorName: v.doctorName,
            specialization: v.specialization,
            visitsCount: 1,
            feePerVisit: v.fee,
            totalFee: v.fee
          });
        }
      });

      const totalConsultantFee = visitItems.reduce((sum: number, v: any) => sum + v.fee, 0);
      const isPkgConsultantIncluded =
        surgeryPackage &&
        (surgeryPackage.inclusions?.toLowerCase().includes('consultant') ||
          surgeryPackage.inclusions?.toLowerCase().includes('doctor visit'));

      breakdown.consultantVisits = {
        description: `Doctor Fee (${visitItems.length} Consultant Visit${visitItems.length !== 1 ? 's' : ''})`,
        quantity: visitItems.length,
        unitPrice: visitItems.length > 0 ? totalConsultantFee / visitItems.length : 0,
        amount: isPkgConsultantIncluded ? 0 : totalConsultantFee,
        originalAmount: totalConsultantFee,
        isIncluded: Boolean(isPkgConsultantIncluded),
        items: visitItems,
        doctorSummary: Array.from(doctorSummaryMap.values())
      };

      if (isPkgConsultantIncluded) {
        inclusionsList.push(`Consultant Doctor Visits (${visitItems.length}): Covered in package`);
      }
    }

    // Bedside Equipment Usage (Hourly charges from Nurse & Bedside Sheet)
    const equipmentRows = Array.isArray(bedsideEquipmentResult) ? bedsideEquipmentResult : [];
    if (equipmentRows.length > 0) {
      const equipItems = equipmentRows.map((eq: any) => ({
        id: eq.id,
        itemName: eq.itemName,
        usageDate: eq.usageDate,
        endDate: eq.endDate,
        startTime: eq.startTime,
        endTime: eq.endTime,
        totalHours: Number(eq.totalHours || 0),
        hourlyRate: Number(eq.hourlyRate || 0),
        totalAmount: Number(eq.totalAmount || 0),
        staffSign: eq.staffSign || '',
        remarks: eq.remarks || '',
      }));

      const equipSummaryMap = new Map<string, { itemName: string; totalHours: number; hourlyRate: number; totalAmount: number }>();
      equipItems.forEach((eq: any) => {
        const key = (eq.itemName || '').trim().toUpperCase();
        const existing = equipSummaryMap.get(key);
        if (existing) {
          existing.totalHours = Math.round((existing.totalHours + eq.totalHours) * 100) / 100;
          existing.totalAmount = Math.round((existing.totalAmount + eq.totalAmount) * 100) / 100;
        } else {
          equipSummaryMap.set(key, {
            itemName: eq.itemName,
            totalHours: eq.totalHours,
            hourlyRate: eq.hourlyRate,
            totalAmount: eq.totalAmount,
          });
        }
      });

      const totalEquipHours = Math.round(equipItems.reduce((s: number, e: any) => s + e.totalHours, 0) * 100) / 100;
      const totalEquipAmount = Math.round(equipItems.reduce((s: number, e: any) => s + e.totalAmount, 0) * 100) / 100;

      if (totalEquipAmount > 0 || equipItems.length > 0) {
        breakdown.bedsideEquipment = {
          description: `Bedside Equipment (${equipItems.length} log${equipItems.length !== 1 ? 's' : ''} · ${totalEquipHours.toFixed(2)} hrs)`,
          quantity: totalEquipHours,
          unitPrice: totalEquipHours > 0 ? totalEquipAmount / totalEquipHours : 0,
          amount: totalEquipAmount,
          items: equipItems,
          itemSummary: Array.from(equipSummaryMap.values()),
        };
      }
    }

    // IP Procedures (Qty & Hourly charges from Procedure Sheet)
    const procedureRows = Array.isArray(ipProceduresResult) ? ipProceduresResult : [];
    if (procedureRows.length > 0) {
      const procItems = procedureRows.map((p: any) => ({
        id: p.id,
        procedureName: p.procedureName,
        billingType: p.billingType === 'HOURLY' ? 'HOURLY' : 'QTY',
        usageDate: p.usageDate,
        endDate: p.endDate,
        startTime: p.startTime,
        endTime: p.endTime,
        quantity: Number(p.quantity || 0),
        totalHours: Number(p.totalHours || 0),
        unitRate: Number(p.unitRate || 0),
        totalAmount: Number(p.totalAmount || 0),
        staffSign: p.staffSign || '',
        remarks: p.remarks || '',
      }));

      const procSummaryMap = new Map<string, { procedureName: string; billingType: string; totalQty: number; totalHours: number; totalAmount: number }>();
      procItems.forEach((p: any) => {
        const key = `${(p.procedureName || '').trim().toUpperCase()}__${p.billingType}`;
        const existing = procSummaryMap.get(key);
        if (existing) {
          existing.totalQty = Math.round((existing.totalQty + p.quantity) * 100) / 100;
          existing.totalHours = Math.round((existing.totalHours + p.totalHours) * 100) / 100;
          existing.totalAmount = Math.round((existing.totalAmount + p.totalAmount) * 100) / 100;
        } else {
          procSummaryMap.set(key, {
            procedureName: p.procedureName,
            billingType: p.billingType,
            totalQty: p.quantity,
            totalHours: p.totalHours,
            totalAmount: p.totalAmount,
          });
        }
      });

      const totalProcAmount = Math.round(procItems.reduce((s: number, p: any) => s + p.totalAmount, 0) * 100) / 100;
      if (totalProcAmount > 0 || procItems.length > 0) {
        breakdown.ipProcedures = {
          description: `IP Procedures (${procItems.length} log${procItems.length !== 1 ? 's' : ''})`,
          quantity: procItems.length,
          unitPrice: procItems.length > 0 ? totalProcAmount / procItems.length : 0,
          amount: totalProcAmount,
          items: procItems,
          itemSummary: Array.from(procSummaryMap.values()),
        };
      }
    }

    const subtotal = Object.values(breakdown).reduce(
      (sum: number, item: any) => sum + item.amount,
      0
    );

    const packagePrice = surgeryPackage ? parseFloat(surgeryPackage.packagePrice.toString()) : 0;
    const extraCharges = surgeryPackage ? Math.max(0, Number(subtotal) - Number(packagePrice)) : 0;

    const responsePayload = {
      success: true,
      data: {
        admission: {
          id: admission.id,
          admissionDate: admission.admissionDate,
          dischargeDate: admission.dischargeDate,
          roomNumber: admission.roomNumber,
          bedNumber: admission.bedNumber,
          days: days,
          surgeryPackageId: surgeryPackage?.id || null,
          surgeryPackageName: surgeryPackage?.packageName || null,
          ward: ward ? {
            name: ward.wardName,
            type: ward.wardType,
            dailyCharge: ward.dailyRoomCharge
          } : null,
          roomRates: {
            days,
            roomRatePerDay,
            nursingRatePerDay: roomNursingRatePerDay,
            bioMedicalRatePerDay: roomBioMedicalRatePerDay,
            primaryDoctorRoomFee,
            doctorRoomFees
          }
        },
        hasSurgeryPackage: !!surgeryPackage,
        surgeryPackage: surgeryPackage ? {
          id: surgeryPackage.id,
          packageName: surgeryPackage.packageName,
          category: surgeryPackage.category,
          packagePrice: parseFloat(surgeryPackage.packagePrice.toString()),
          includedDays: surgeryPackage.includedDays,
          includedRoomType: surgeryPackage.includedRoomType,
          includedConsumablesLimit: parseFloat(surgeryPackage.includedConsumablesLimit?.toString() || '0'),
          includedMedicinesLimit: parseFloat(surgeryPackage.includedMedicinesLimit?.toString() || '0'),
          inclusions: surgeryPackage.inclusions,
          exclusions: surgeryPackage.exclusions,
          description: surgeryPackage.description
        } : null,
        inclusionsList,
        exclusionsAndExtras,
        packagePrice,
        extraCharges,
        breakdown,
        subtotal,
        message: surgeryPackage
          ? `Calculated using predefined surgery package "${surgeryPackage.packageName}"`
          : 'IP bill calculation preview (Standard itemized)'
      },
    };

    if (!queryPackageId) {
      ipServerCache.setBillingCalculation(admissionId, responsePayload);
    }

    return NextResponse.json(responsePayload);
  } catch (error: any) {
    console.error('Error calculating IP bill:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to calculate IP bill',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
