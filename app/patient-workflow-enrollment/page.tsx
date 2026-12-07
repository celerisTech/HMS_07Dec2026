'use client';

import React, { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle, Loader, Plus, X } from 'lucide-react';
import axios from 'axios';
import StandardHeader from '@/app/components/StandardHeader';

interface Process {
  id: string;
  name: string;
  description?: string;
  stageCount?: number;
}

interface PatientProcessFlow {
  id: string;
  processId: string;
  process: Process;
  status: string;
  currentStageId?: string;
  startedAt: string;
  completedAt?: string;
}

export default function PatientWorkflowEnrollmentPage() {
  const [patientId, setPatientId] = useState('');
  const [patient, setPatient] = useState<any>(null);
  const [processes, setProcesses] = useState<Process[]>([]);
  const [enrolledFlows, setEnrolledFlows] = useState<PatientProcessFlow[]>([]);
  const [loadingProcesses, setLoadingProcesses] = useState(false);
  const [loadingEnrollment, setLoadingEnrollment] = useState(false);
  const [selectedProcessId, setSelectedProcessId] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');

  // Fetch available processes
  useEffect(() => {
    const fetchProcesses = async () => {
      try {
        setLoadingProcesses(true);
        const response = await axios.get('/api/process-flow/processes');
        setProcesses(response.data.data || []);
      } catch (error) {
        console.error('Failed to fetch processes:', error);
        setMessage('Failed to load workflow processes');
        setMessageType('error');
      } finally {
        setLoadingProcesses(false);
      }
    };

    fetchProcesses();
  }, []);

  // Fetch patient data and enrolled workflows
  const fetchPatientData = async () => {
    if (!patientId.trim()) {
      setMessage('Please enter a patient ID');
      setMessageType('error');
      return;
    }

    try {
      setLoadingEnrollment(true);
      setMessage('');

      // Fetch patient info
      const patientResponse = await axios.get(`/api/patients/${patientId}`);
      setPatient(patientResponse.data.data);

      // Fetch enrolled workflows
      const workflowResponse = await axios.get(`/api/patient-workflow/patient/${patientId}`);
      setEnrolledFlows(workflowResponse.data.data || []);

      setMessage('Patient data loaded successfully');
      setMessageType('success');
    } catch (error: any) {
      console.error('Failed to fetch patient data:', error);
      setPatient(null);
      setEnrolledFlows([]);
      setMessage(error.response?.data?.message || 'Patient not found');
      setMessageType('error');
    } finally {
      setLoadingEnrollment(false);
    }
  };

  // Enroll patient in workflow
  const handleEnroll = async () => {
    if (!selectedProcessId) {
      setMessage('Please select a workflow process');
      setMessageType('error');
      return;
    }

    try {
      setLoadingEnrollment(true);
      const response = await axios.post('/api/patient-workflow/enroll', {
        patientId,
        processId: selectedProcessId,
      });

      setEnrolledFlows([...enrolledFlows, response.data.data]);
      setSelectedProcessId('');
      setMessage('Patient enrolled in workflow successfully');
      setMessageType('success');

      // Clear message after 3 seconds
      setTimeout(() => setMessage(''), 3000);
    } catch (error: any) {
      console.error('Failed to enroll patient:', error);
      setMessage(error.response?.data?.message || 'Failed to enroll patient');
      setMessageType('error');
    } finally {
      setLoadingEnrollment(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'paused':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <StandardHeader
        title="Enroll Patients in Workflows"
        description="Link patients to workflow processes for tracking progress"
      />

      <div className="p-6">
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Patient Selection */}
          <div className="xl:col-span-1">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold mb-4">Select Patient</h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Patient ID or Phone
                  </label>
                  <input
                    type="text"
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && fetchPatientData()}
                    placeholder="e.g., P001 or 9876543210"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <button
                  onClick={fetchPatientData}
                  disabled={loadingEnrollment}
                  className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {loadingEnrollment ? (
                    <>
                      <Loader className="inline mr-2 animate-spin" size={18} />
                      Loading...
                    </>
                  ) : (
                    'Load Patient'
                  )}
                </button>
              </div>

              {message && (
                <div
                  className={`mt-4 p-3 rounded-lg flex items-start gap-2 ${
                    messageType === 'success'
                      ? 'bg-green-50 border border-green-200'
                      : 'bg-red-50 border border-red-200'
                  }`}
                >
                  {messageType === 'success' ? (
                    <CheckCircle className="text-green-600 mt-0.5" size={18} />
                  ) : (
                    <AlertCircle className="text-red-600 mt-0.5" size={18} />
                  )}
                  <p
                    className={`text-sm ${
                      messageType === 'success'
                        ? 'text-green-800'
                        : 'text-red-800'
                    }`}
                  >
                    {message}
                  </p>
                </div>
              )}

              {patient && (
                <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm font-medium text-blue-900 mb-2">
                    Current Patient
                  </p>
                  <div className="text-sm text-blue-800 space-y-1">
                    <p>
                      <strong>{patient.firstName} {patient.lastName}</strong>
                    </p>
                    <p>ID: {patient.patientId}</p>
                    <p>Phone: {patient.phone}</p>
                    {patient.dateOfBirth && (
                      <p>
                        DOB: {new Date(patient.dateOfBirth).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Workflow Selection & Enrollment */}
          <div className="xl:col-span-1">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold mb-4">Enroll in Workflow</h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Process
                  </label>
                  <select
                    value={selectedProcessId}
                    onChange={(e) => setSelectedProcessId(e.target.value)}
                    disabled={!patient || loadingProcesses}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent disabled:opacity-50"
                  >
                    <option value="">Choose a process...</option>
                    {processes.map((process) => (
                      <option key={process.id} value={process.id}>
                        {process.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={handleEnroll}
                  disabled={!patient || !selectedProcessId || loadingEnrollment}
                  className="w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 transition flex items-center justify-center gap-2"
                >
                  <Plus size={18} />
                  Enroll Patient
                </button>
              </div>

              {process && (
                <div className="mt-6 p-4 bg-green-50 rounded-lg border border-green-200">
                  <p className="text-sm text-green-800">
                    <strong>Selected:</strong> Patient will be enrolled in the
                    selected workflow process starting from the first stage.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Active Workflows */}
          <div className="xl:col-span-1">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold mb-4">Active Workflows</h2>

              {enrolledFlows.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <AlertCircle className="mx-auto mb-2 opacity-50" size={32} />
                  <p className="text-sm">No active workflows</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {enrolledFlows.map((flow) => (
                    <div
                      key={flow.id}
                      className="p-3 border border-gray-200 rounded-lg"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <p className="font-medium text-sm text-gray-900">
                            {flow.process?.name}
                          </p>
                          <p className="text-xs text-gray-600 mt-1">
                            Started:{' '}
                            {new Date(flow.startedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span
                          className={`text-xs px-2 py-1 rounded ${getStatusColor(
                            flow.status
                          )}`}
                        >
                          {flow.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Process List for Reference */}
        <div className="mt-6 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Available Processes</h2>

          {loadingProcesses ? (
            <div className="text-center py-8 text-gray-500">
              <Loader className="inline animate-spin mr-2" size={18} />
              Loading processes...
            </div>
          ) : processes.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <AlertCircle className="mx-auto mb-2 opacity-50" size={32} />
              <p>No workflow processes available</p>
              <p className="text-sm mt-2">
                Please create processes in the Process Flow module first.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {processes.map((process) => (
                <div
                  key={process.id}
                  className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 transition"
                >
                  <h3 className="font-medium text-gray-900">{process.name}</h3>
                  {process.description && (
                    <p className="text-sm text-gray-600 mt-2">
                      {process.description}
                    </p>
                  )}
                  <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                    <span>
                      {process.stageCount || 0} stages
                    </span>
                    <button
                      onClick={() => {
                        setSelectedProcessId(process.id);
                        document.querySelector('select')?.focus();
                      }}
                      className="text-blue-600 hover:text-blue-700 font-medium"
                    >
                      Select
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
