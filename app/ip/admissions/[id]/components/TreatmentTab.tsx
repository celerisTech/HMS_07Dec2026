'use client';

import React from 'react';
import MedicationsTab from './MedicationsTab';
import ProceduresTab from './ProceduresTab';

export default function TreatmentTab({ admissionId }: { admissionId: string }) {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 bg-blue-500 rounded-full" /> Medication Chart
                </h3>
                <MedicationsTab admissionId={admissionId} />
            </div>
            <div>
                <h3 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 bg-purple-500 rounded-full" /> Clinical Procedures
                </h3>
                <ProceduresTab admissionId={admissionId} />
            </div>
        </div>
    );
}
