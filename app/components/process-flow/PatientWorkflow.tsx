'use client';

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { AlertCircle, CheckCircle, Circle, Loader, Plus, ChevronRight } from 'lucide-react';
import ProcessFlowModule from './ProcessFlowModule';

interface PatientWorkflowProps {
  patientId: string;
  patientName?: string;
}

interface ProcessFlow {
  id: string;
  processId: string;
  status: string;
  currentStageId: string;
  currentStage: { id: string; name: string } | null;
  process: {
    id: string;
    name: string;
    description: string;
  };
  startedAt: string;
  completedAt: string | null;
}

interface Progress {
  processId: string;
  currentStage: string;
  overallProgress: number;
  stageProgress: Array<{
    stageId: string;
    stageName: string;
    progress: number;
    completedTasks: number;
    totalTasks: number;
  }>;
}

const PatientWorkflow: React.FC<PatientWorkflowProps> = ({ patientId, patientName }) => {
  const [processes, setProcesses] = useState<ProcessFlow[]>([]);
  const [selectedProcess, setSelectedProcess] = useState<ProcessFlow | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);

  const API_BASE = '/api/patient-workflow';

  // Fetch patient's processes
  const fetchProcesses = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get(`${API_BASE}/patient/${patientId}`);
      setProcesses(response.data.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch processes');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  // Fetch progress for selected process
  const fetchProgress = useCallback(async (processId: string) => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${API_BASE}/progress/${patientId}/${processId}`
      );
      setProgress(response.data.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch progress');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  // Load processes on mount
  useEffect(() => {
    fetchProcesses();
  }, [fetchProcesses]);

  // Load progress when process selected
  useEffect(() => {
    if (selectedProcess) {
      fetchProgress(selectedProcess.processId);
    }
  }, [selectedProcess, fetchProgress]);

  const handleSelectProcess = (process: ProcessFlow) => {
    setSelectedProcess(process);
  };

  const handleEnrollInProcess = async () => {
    try {
      setEnrolling(true);
      // This will be triggered from the ProcessFlowModule
      // via callback when a process is selected
    } catch (err) {
      setError('Failed to enroll patient');
    } finally {
      setEnrolling(false);
    }
  };

  const handleMoveToNextStage = async () => {
    if (!selectedProcess) return;

    try {
      await axios.post(`${API_BASE}/next-stage`, {
        patientId,
        processId: selectedProcess.processId,
      });
      await fetchProcesses();
      await fetchProgress(selectedProcess.processId);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to move to next stage');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Patient Workflow Tracking</h2>
        {patientName && <p className="text-gray-600 mt-1">Patient: {patientName}</p>}
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="text-red-600 mt-0.5" size={20} />
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader className="animate-spin text-blue-600" size={32} />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-6">
          {/* Left: Process List */}
          <div className="col-span-1">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
              <div className="p-4 border-b border-gray-200">
                <h3 className="font-semibold text-gray-900">Active Workflows</h3>
              </div>

              <div className="p-4 space-y-2 max-h-96 overflow-auto">
                {processes.length > 0 ? (
                  processes.map((proc) => (
                    <button
                      key={proc.id}
                      onClick={() => handleSelectProcess(proc)}
                      className={`w-full text-left p-3 rounded-lg transition ${
                        selectedProcess?.id === proc.id
                          ? 'bg-blue-50 border border-blue-200'
                          : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {proc.status === 'completed' ? (
                          <CheckCircle
                            className="text-green-600 flex-shrink-0 mt-0.5"
                            size={18}
                          />
                        ) : (
                          <Circle className="text-blue-600 flex-shrink-0 mt-0.5" size={18} />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-gray-900 truncate">
                            {proc.process.name}
                          </p>
                          <p className="text-xs text-gray-600">
                            {proc.currentStage?.name || 'Not started'}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {proc.status.charAt(0).toUpperCase() + proc.status.slice(1)}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <p className="text-gray-500 text-sm">No workflows assigned</p>
                )}
              </div>
            </div>
          </div>

          {/* Right: Progress & Details */}
          <div className="col-span-2 space-y-4">
            {selectedProcess && progress ? (
              <>
                {/* Overall Progress */}
                <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-gray-900">
                      {selectedProcess.process.name}
                    </h3>
                    <span className="text-2xl font-bold text-blue-600">
                      {progress.overallProgress}%
                    </span>
                  </div>

                  <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-blue-600 h-full transition-all duration-300"
                      style={{ width: `${progress.overallProgress}%` }}
                    />
                  </div>

                  <p className="text-sm text-gray-600 mt-2">
                    Current Stage: <span className="font-medium">{progress.currentStage}</span>
                  </p>
                </div>

                {/* Stage Progress */}
                <div className="space-y-3">
                  {progress.stageProgress.map((stage) => (
                    <div
                      key={stage.stageId}
                      className="bg-white rounded-lg border border-gray-200 shadow-sm p-4"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium text-gray-900">{stage.stageName}</h4>
                        <span className="text-sm font-semibold text-gray-600">
                          {stage.completedTasks}/{stage.totalTasks} tasks
                        </span>
                      </div>

                      <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-green-500 h-full transition-all duration-300"
                          style={{ width: `${stage.progress}%` }}
                        />
                      </div>

                      <p className="text-xs text-gray-600 mt-2">{stage.progress}% Complete</p>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <button
                    onClick={handleMoveToNextStage}
                    disabled={selectedProcess.status === 'completed'}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
                  >
                    <ChevronRight size={18} />
                    Move to Next Stage
                  </button>
                </div>
              </>
            ) : (
              <div className="bg-gray-50 rounded-lg p-8 text-center">
                <p className="text-gray-500">Select a workflow to view details</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Process Flow Module - For assigning new processes */}
      <div className="border-t border-gray-200 pt-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Assign New Workflow</h3>
        
        {/* Simple Process Selector */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <p className="text-sm text-gray-600 mb-3">
            Select a workflow template to assign to this patient:
          </p>
          {/* You would integrate the ProcessFlowModule here to show available processes */}
          <p className="text-xs text-gray-500">
            Available processes will be listed here for patient enrollment
          </p>
        </div>
      </div>
    </div>
  );
};

export default PatientWorkflow;
