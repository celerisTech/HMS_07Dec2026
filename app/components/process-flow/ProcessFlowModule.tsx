'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  FlowProcess,
  FlowStage,
  FlowSubStage,
  FlowTask,
  ProcessWithHierarchy,
  HierarchyLevel,
  ProcessTotals,
  StageTotals,
} from '@/types/processFlow';
import axios from 'axios';
import { AlertCircle, ChevronRight, Plus, Edit2, Trash2, X, Loader } from 'lucide-react';
import ProcessFlowBreadcrumb from './ProcessFlowBreadcrumb';
import ProcessFlowForm from './ProcessFlowForm';
import ProcessCard from './ProcessCard';
import StageCard from './StageCard';
import SubStageCard from './SubStageCard';
import TaskCard from './TaskCard';
import TotalsDisplay from './TotalsDisplay';

interface ProcessFlowModuleProps {
  onProcessSelect?: (process: FlowProcess) => void;
  onTaskSelect?: (task: FlowTask) => void;
  readonly?: boolean;
}

const ProcessFlowModule: React.FC<ProcessFlowModuleProps> = ({
  onProcessSelect,
  onTaskSelect,
  readonly = false,
}) => {
  // State Management
  const [currentLevel, setCurrentLevel] = useState<HierarchyLevel>('process');
  const [selectedProcess, setSelectedProcess] = useState<FlowProcess | null>(null);
  const [selectedStage, setSelectedStage] = useState<FlowStage | null>(null);
  const [selectedSubstage, setSelectedSubstage] = useState<FlowSubStage | null>(null);
  const [selectedTask, setSelectedTask] = useState<FlowTask | null>(null);

  // Data Management
  const [processes, setProcesses] = useState<FlowProcess[]>([]);
  const [processWithHierarchy, setProcessWithHierarchy] = useState<ProcessWithHierarchy | null>(null);
  const [stages, setStages] = useState<FlowStage[]>([]);
  const [substages, setSubstages] = useState<FlowSubStage[]>([]);
  const [tasks, setTasks] = useState<FlowTask[]>([]);

  // UI State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const API_BASE = '/api/process-flow';

  // ========== FETCH OPERATIONS ==========

  const fetchProcesses = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get(`${API_BASE}/processes`, {
        params: { search, page, limit: 10 },
      });
      setProcesses(response.data.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch processes');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  const fetchProcessHierarchy = useCallback(async (processId: string) => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get(`${API_BASE}/processes/${processId}/hierarchy`);
      setProcessWithHierarchy(response.data.data);
      setStages(response.data.data.stages);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch process');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStages = useCallback(async (processId: string) => {
    try {
      const response = await axios.get(`${API_BASE}/stages`, {
        params: { processId, limit: 100 },
      });
      setStages(response.data.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch stages');
    }
  }, []);

  const fetchSubstages = useCallback(async (stageId: string) => {
    try {
      const response = await axios.get(`${API_BASE}/sub-stages`, {
        params: { stageId, limit: 100 },
      });
      setSubstages(response.data.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch sub-stages');
    }
  }, []);

  const fetchTasks = useCallback(async (substageId: string) => {
    try {
      const response = await axios.get(`${API_BASE}/tasks`, {
        params: { subStageId: substageId, limit: 100 },
      });
      setTasks(response.data.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch tasks');
    }
  }, []);

  // ========== INITIAL LOAD ==========

  useEffect(() => {
    if (currentLevel === 'process') {
      fetchProcesses();
    }
  }, [currentLevel, fetchProcesses]);

  // ========== NAVIGATION ==========

  const handleSelectProcess = (process: FlowProcess) => {
    setSelectedProcess(process);
    setSelectedStage(null);
    setSelectedSubstage(null);
    setSelectedTask(null);
    setCurrentLevel('stage');
    fetchProcessHierarchy(process.id);
    onProcessSelect?.(process);
  };

  const handleSelectStage = (stage: FlowStage) => {
    setSelectedStage(stage);
    setSelectedSubstage(null);
    setSelectedTask(null);
    setCurrentLevel('substage');
    fetchSubstages(stage.id);
  };

  const handleSelectSubstage = (substage: FlowSubStage) => {
    setSelectedSubstage(substage);
    setSelectedTask(null);
    setCurrentLevel('task');
    fetchTasks(substage.id);
  };

  const handleSelectTask = (task: FlowTask) => {
    setSelectedTask(task);
    onTaskSelect?.(task);
  };

  const handleNavigate = (level: HierarchyLevel) => {
    setCurrentLevel(level);
    if (level === 'process') {
      setSelectedProcess(null);
      setSelectedStage(null);
      setSelectedSubstage(null);
      setSelectedTask(null);
    } else if (level === 'stage' && selectedProcess) {
      setSelectedStage(null);
      setSelectedSubstage(null);
      setSelectedTask(null);
    } else if (level === 'substage' && selectedStage) {
      setSelectedSubstage(null);
      setSelectedTask(null);
    }
  };

  // ========== CRUD OPERATIONS ==========

  const handleCreateProcess = async (data: any) => {
    try {
      setLoading(true);
      const response = await axios.post(`${API_BASE}/processes`, data);
      setProcesses([...processes, response.data.data]);
      setModalOpen(false);
      await fetchProcesses();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create process');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleCreateStage = async (data: any) => {
    try {
      if (!selectedProcess) throw new Error('No process selected');
      setLoading(true);
      const response = await axios.post(`${API_BASE}/stages`, {
        ...data,
        processId: selectedProcess.id,
      });
      await fetchProcessHierarchy(selectedProcess.id);
      setModalOpen(false);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create stage');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSubstage = async (data: any) => {
    try {
      if (!selectedStage) throw new Error('No stage selected');
      setLoading(true);
      const response = await axios.post(`${API_BASE}/sub-stages`, {
        ...data,
        stageId: selectedStage.id,
      });
      await fetchSubstages(selectedStage.id);
      setModalOpen(false);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create sub-stage');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTask = async (data: any) => {
    try {
      if (!selectedSubstage) throw new Error('No sub-stage selected');
      setLoading(true);
      const response = await axios.post(`${API_BASE}/tasks`, {
        ...data,
        subStageId: selectedSubstage.id,
      });
      await fetchTasks(selectedSubstage.id);
      setModalOpen(false);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create task');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this item?')) return;

    try {
      setLoading(true);
      let url = '';
      if (currentLevel === 'process') url = `${API_BASE}/processes/${id}`;
      else if (currentLevel === 'stage') url = `${API_BASE}/stages/${id}`;
      else if (currentLevel === 'substage') url = `${API_BASE}/sub-stages/${id}`;
      else if (currentLevel === 'task') url = `${API_BASE}/tasks/${id}`;

      await axios.delete(url);

      // Refresh current view
      if (currentLevel === 'process') await fetchProcesses();
      else if (currentLevel === 'stage' && selectedProcess) await fetchProcessHierarchy(selectedProcess.id);
      else if (currentLevel === 'substage' && selectedStage) await fetchSubstages(selectedStage.id);
      else if (currentLevel === 'task' && selectedSubstage) await fetchTasks(selectedSubstage.id);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete item');
    } finally {
      setLoading(false);
    }
  };

  // ========== RENDER HELPERS ==========

  const getTotalsForLevel = (): ProcessTotals | undefined => {
    if (currentLevel === 'process' && processWithHierarchy) {
      return processWithHierarchy.totals;
    } else if (currentLevel === 'stage' && selectedStage && processWithHierarchy) {
      const stageData = processWithHierarchy.stages.find((s) => s.id === selectedStage.id);
      return stageData?.totals;
    } else if (currentLevel === 'substage' && selectedSubstage && stages) {
      // Calculate from tasks
      const taskTotal = tasks.reduce(
        (acc, task) => ({
          taskCount: acc.taskCount + 1,
          employeesCount: acc.employeesCount + (task.employees || 0),
          itemsCount: acc.itemsCount + (task.items || 0),
          manpowerTotal: acc.manpowerTotal + (task.manpower || 0),
        }),
        { taskCount: 0, employeesCount: 0, itemsCount: 0, manpowerTotal: 0 }
      );
      return taskTotal;
    }
    return undefined;
  };

  const openCreateModal = () => {
    setModalMode('create');
    setModalOpen(true);
  };

  // ========== RENDER ==========

  return (
    <div className="w-full h-full bg-gray-50 rounded-lg p-6">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Patient Tracking Process Flow</h2>
        <p className="text-gray-600 mt-1">Manage processes, stages, sub-stages, and tasks</p>
      </div>

      {/* Breadcrumb Navigation */}
      <ProcessFlowBreadcrumb
        level={currentLevel}
        processName={selectedProcess?.name}
        stageName={selectedStage?.name}
        substageName={selectedSubstage?.name}
        onNavigate={handleNavigate}
      />

      {/* Error Display */}
      {error && (
        <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="text-red-600 mt-0.5" size={20} />
          <div>
            <h3 className="font-semibold text-red-900">Error</h3>
            <p className="text-red-800 text-sm">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="ml-auto text-red-600 hover:text-red-900"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="mt-6 flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-3">
            <Loader className="animate-spin text-blue-600" size={32} />
            <p className="text-gray-600">Loading...</p>
          </div>
        </div>
      )}

      {!loading && (
        <>
          {/* Totals Display */}
          {getTotalsForLevel() && (
            <TotalsDisplay totals={getTotalsForLevel()!} level={currentLevel} />
          )}

          {/* Action Button */}
          {!readonly && (
            <button
              onClick={openCreateModal}
              className="mt-4 mb-6 flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              <Plus size={18} />
              Add {currentLevel === 'process' ? 'Process' : currentLevel === 'stage' ? 'Stage' : currentLevel === 'substage' ? 'Sub-stage' : 'Task'}
            </button>
          )}

          {/* Content Area */}
          <div
            className={`grid gap-4 ${
              currentLevel === 'process' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'
            }`}
          >
            {/* Process Level */}
            {currentLevel === 'process' && processes.length > 0 ? (
              processes.map((process) => (
                <ProcessCard
                  key={process.id}
                  process={process}
                  onClick={() => handleSelectProcess(process)}
                  onDelete={() => handleDelete(process.id)}
                  readonly={readonly}
                />
              ))
            ) : currentLevel === 'process' ? (
              <div className="col-span-full py-12 text-center">
                <p className="text-gray-500">No processes created yet</p>
              </div>
            ) : null}

            {/* Stage Level */}
            {currentLevel === 'stage' && processWithHierarchy?.stages.length ? (
              processWithHierarchy.stages.map((stage) => (
                <StageCard
                  key={stage.id}
                  stage={stage}
                  onClick={() => handleSelectStage(stage)}
                  onDelete={() => handleDelete(stage.id)}
                  readonly={readonly}
                />
              ))
            ) : currentLevel === 'stage' ? (
              <div className="col-span-full py-12 text-center">
                <p className="text-gray-500">No stages in this process</p>
              </div>
            ) : null}

            {/* Sub-stage Level */}
            {currentLevel === 'substage' && substages.length > 0 ? (
              substages.map((substage) => (
                <SubStageCard
                  key={substage.id}
                  substage={substage}
                  onClick={() => handleSelectSubstage(substage)}
                  onDelete={() => handleDelete(substage.id)}
                  readonly={readonly}
                />
              ))
            ) : currentLevel === 'substage' ? (
              <div className="col-span-full py-12 text-center">
                <p className="text-gray-500">No sub-stages in this stage</p>
              </div>
            ) : null}

            {/* Task Level */}
            {currentLevel === 'task' && tasks.length > 0 ? (
              tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onClick={() => handleSelectTask(task)}
                  onDelete={() => handleDelete(task.id)}
                  readonly={readonly}
                />
              ))
            ) : currentLevel === 'task' ? (
              <div className="col-span-full py-12 text-center">
                <p className="text-gray-500">No tasks in this sub-stage</p>
              </div>
            ) : null}
          </div>
        </>
      )}

      {/* Modal for Create/Edit */}
      {!readonly && modalOpen && (
        <ProcessFlowForm
          mode={modalMode}
          level={currentLevel}
          onSubmit={
            currentLevel === 'process'
              ? handleCreateProcess
              : currentLevel === 'stage'
              ? handleCreateStage
              : currentLevel === 'substage'
              ? handleCreateSubstage
              : handleCreateTask
          }
          onCancel={() => setModalOpen(false)}
          isLoading={loading}
        />
      )}
    </div>
  );
};

export default ProcessFlowModule;
