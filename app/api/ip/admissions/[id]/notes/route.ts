import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import crypto from 'crypto';

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const notes: any[] = await prisma.$queryRawUnsafe(
            `SELECT id, admissionId, noteDate, noteTime, note, vitalSigns, assessment, recordedBy,
                    shift, interventions, patientResponse, signatureDataUrl, createdAt, updatedAt
             FROM nursing_notes
             WHERE admissionId = ?
             ORDER BY noteDate DESC, createdAt DESC`,
            params.id
        );
        return NextResponse.json(notes);
    } catch (error) {
        console.error('Error fetching nursing notes:', error);
        return NextResponse.json({ error: 'Failed to fetch nursing notes' }, { status: 500 });
    }
}

async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const {
            noteDate, noteTime, note, vitalSigns, assessment, recordedBy,
            shift, interventions, patientResponse, signatureDataUrl
        } = body;

        const id = crypto.randomUUID();
        const dateVal = noteDate ? new Date(noteDate) : new Date();
        const timeVal = noteTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        await prisma.$executeRawUnsafe(
            `INSERT INTO nursing_notes (
                id, admissionId, noteDate, noteTime, note, vitalSigns, assessment, recordedBy,
                shift, interventions, patientResponse, signatureDataUrl, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            id,
            params.id,
            dateVal,
            timeVal,
            note || '',
            vitalSigns || null,
            assessment || null,
            recordedBy || 'Staff',
            shift || 'MORNING',
            interventions || null,
            patientResponse || null,
            signatureDataUrl || null
        );

        const created: any[] = await prisma.$queryRawUnsafe(
            `SELECT * FROM nursing_notes WHERE id = ? LIMIT 1`,
            id
        );

        return NextResponse.json(created[0] || { id, admissionId: params.id }, { status: 201 });
    } catch (error) {
        console.error('Error adding nursing note:', error);
        return NextResponse.json({ error: 'Failed to add nursing note' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
