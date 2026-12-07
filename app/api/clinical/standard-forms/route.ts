import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function _hms_GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const admissionId = searchParams.get('admissionId');
        const formCode = searchParams.get('formCode');
        const patientId = searchParams.get('patientId');

        let query = 'SELECT * FROM clinical_standard_forms WHERE 1=1';
        const params: any[] = [];

        if (admissionId) {
            query += ' AND admissionId = ?';
            params.push(admissionId);
        }
        if (formCode) {
            query += ' AND formCode = ?';
            params.push(formCode);
        }
        if (patientId) {
            query += ' AND patientId = ?';
            params.push(patientId);
        }

        query += ' ORDER BY updatedAt DESC';

        const rows: any[] = await prisma.$queryRawUnsafe(query, ...params);
        return NextResponse.json({
            success: true,
            data: rows
        });
    } catch (error: any) {
        console.error('Error fetching clinical standard forms:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

async function _hms_POST(req: NextRequest) {
    try {
        const body = await req.json();
        const {
            formCode,
            formTitle,
            admissionId,
            patientId,
            uhid,
            formData,
            status = 'COMPLETED',
            completedBy,
            signedByDoctor,
            doctorSignature,
            nurseSignature
        } = body;

        if (!formCode || !patientId || !uhid) {
            return NextResponse.json({
                success: false,
                error: 'formCode, patientId, and uhid are required'
            }, { status: 400 });
        }

        const id = crypto.randomUUID();
        const jsonStr = typeof formData === 'object' ? JSON.stringify(formData) : (formData || '{}');

        // Check if a form with this admissionId and formCode already exists; if so, update it
        let existing: any[] = [];
        if (admissionId) {
            existing = await prisma.$queryRawUnsafe(
                'SELECT id FROM clinical_standard_forms WHERE admissionId = ? AND formCode = ? ORDER BY updatedAt DESC LIMIT 1',
                admissionId,
                formCode
            );
        }

        if (existing.length > 0) {
            const existingId = existing[0].id;
            await prisma.$executeRawUnsafe(
                `UPDATE clinical_standard_forms 
                 SET formData = ?, status = ?, completedBy = ?, signedByDoctor = ?, 
                     doctorSignature = ?, nurseSignature = ?, updatedAt = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                jsonStr,
                status,
                completedBy || null,
                signedByDoctor || null,
                doctorSignature || null,
                nurseSignature || null,
                existingId
            );

            // Clean up any older duplicate rows for this form and admission
            try {
                await prisma.$executeRawUnsafe(
                    'DELETE FROM clinical_standard_forms WHERE admissionId = ? AND formCode = ? AND id != ?',
                    admissionId,
                    formCode,
                    existingId
                );
            } catch (_) {}

            return NextResponse.json({
                success: true,
                id: existingId,
                message: 'Form updated successfully'
            });
        }

        await prisma.$executeRawUnsafe(
            `INSERT INTO clinical_standard_forms (
                id, formCode, formTitle, admissionId, patientId, uhid, formData, 
                status, completedBy, signedByDoctor, doctorSignature, nurseSignature, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            id,
            formCode,
            formTitle || formCode,
            admissionId || null,
            patientId,
            uhid,
            jsonStr,
            status,
            completedBy || null,
            signedByDoctor || null,
            doctorSignature || null,
            nurseSignature || null
        );

        return NextResponse.json({
            success: true,
            id,
            message: 'Form created successfully'
        }, { status: 201 });
    } catch (error: any) {
        console.error('Error saving clinical standard form:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

async function _hms_DELETE(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const admissionId = searchParams.get('admissionId');
        const formCode = searchParams.get('formCode');
        const patientId = searchParams.get('patientId');
        const id = searchParams.get('id');

        if (id) {
            await prisma.$executeRawUnsafe('DELETE FROM clinical_standard_forms WHERE id = ?', id);
            return NextResponse.json({ success: true, message: 'Form deleted successfully' });
        }

        if (admissionId && formCode) {
            await prisma.$executeRawUnsafe(
                'DELETE FROM clinical_standard_forms WHERE admissionId = ? AND formCode = ?',
                admissionId,
                formCode
            );
            return NextResponse.json({ success: true, message: 'Form deleted successfully' });
        }

        if (patientId && formCode) {
            await prisma.$executeRawUnsafe(
                'DELETE FROM clinical_standard_forms WHERE patientId = ? AND formCode = ?',
                patientId,
                formCode
            );
            return NextResponse.json({ success: true, message: 'Form deleted successfully' });
        }

        return NextResponse.json({ success: false, error: 'admissionId and formCode or id are required' }, { status: 400 });
    } catch (error: any) {
        console.error('Error deleting clinical standard form:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
