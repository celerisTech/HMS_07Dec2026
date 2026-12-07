'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import axios from 'axios';
import PatientWorkflow from '@/app/components/process-flow/PatientWorkflow';
import StandardHeader from '@/app/components/StandardHeader';
import { AlertCircle, Loader } from 'lucide-react';

function PatientWorkflowPageContent() {
  const searchParams = useSearchParams();
  const patientId = searchParams.get('patientId');
  const [patient, setPatient] = useState<any>(null);
  const [loading, setLoading] = useState(!!patientId);

  useEffect(() => {
    if (!patientId) return;

    const fetchPatient = async () => {
      try {
        const response = await axios.get(`/api/patients/${patientId}`);
        setPatient(response.data.data);
      } catch (error) {
        console.error('Failed to fetch patient:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPatient();
  }, [patientId]);

  if (!patientId) {
    return (
      <div className="min-h-screen bg-gray-100">
        <StandardHeader title="Patient Workflow Tracking" description="Track patient progress through workflows" />
        <div className="p-6">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="text-yellow-600 mt-0.5" size={20} />
            <div>
              <h3 className="font-semibold text-yellow-900">No Patient Selected</h3>
              <p className="text-yellow-800 text-sm">
                Please select a patient from the patients list to view their workflow tracking.
              </p>
              <p className="text-yellow-800 text-sm mt-2">
                Add <code className="bg-yellow-100 px-2 py-1 rounded">?patientId=PATIENT_ID</code> to the URL or select from patients page.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <Loader className="animate-spin text-blue-600 mx-auto mb-4" size={32} />
          <p className="text-gray-600">Loading patient data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <StandardHeader
        title="Patient Workflow Tracking"
        description="Track patient progress through medical workflows"
      />

      <div className="p-6">
        {patient ? (
          <PatientWorkflow
            patientId={patientId}
            patientName={`${patient.firstName} ${patient.lastName} (${patient.patientId})`}
          />
        ) : (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="text-red-600 mt-0.5" size={20} />
            <div>
              <h3 className="font-semibold text-red-900">Patient Not Found</h3>
              <p className="text-red-800 text-sm">
                The patient with ID {patientId} could not be found.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PatientWorkflowPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-gray-100 flex items-center justify-center">
                <Loader className="animate-spin text-blue-600" size={32} />
            </div>
        }>
            <PatientWorkflowPageContent />
        </Suspense>
    );
}
