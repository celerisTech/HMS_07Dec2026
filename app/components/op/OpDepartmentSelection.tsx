'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  Building2,
  CheckCircle2,
  Loader,
  RotateCw,
  Microscope,
  Eye,
  Pill,
  Glasses,
  Stethoscope,
  RotateCcw,
  AlertCircle
} from 'lucide-react';

interface OpDepartmentSelectionProps {
  visitId: string;
  patientId: string;
  patientName: string;
  doctorName?: string;
  onSuccess?: (data: any) => void;
  onCancel?: () => void;
}

// Department metadata
const DEPARTMENT_INFO: Record<string, { icon: any; color: string; description: string }> = {
  Diagnostics: {
    icon: Microscope,
    color: 'blue',
    description: 'Lab tests, imaging, and diagnostic services',
  },
  Refraction: {
    icon: Eye,
    color: 'violet',
    description: 'Eye examination and refraction testing',
  },
  Pharmacy: {
    icon: Pill,
    color: 'emerald',
    description: 'Medication dispensing and counseling',
  },
  'Optical Store': {
    icon: Glasses,
    color: 'amber',
    description: 'Eyeglasses and lens fitting services',
  },
  'Surgical Procedure': {
    icon: Stethoscope,
    color: 'rose',
    description: 'Minor surgical procedures',
  },
  'Follow-up': {
    icon: RotateCcw,
    color: 'indigo',
    description: 'Post-treatment follow-up consultation',
  },
};

export default function OpDepartmentSelection({
  visitId,
  patientId,
  patientName,
  doctorName,
  onSuccess,
  onCancel,
}: OpDepartmentSelectionProps) {
  const [availableDepartments, setAvailableDepartments] = useState<string[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [createdWorkflow, setCreatedWorkflow] = useState<any>(null);

  // Fetch available departments
  useEffect(() => {
    fetchAvailableDepartments();
  }, []);

  const fetchAvailableDepartments = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/op/visits/${visitId}/create-department-workflow`);
      const result = await response.json();

      if (result.success && Array.isArray(result.data)) {
        setAvailableDepartments(result.data);
      } else {
        // Fallback to hardcoded list
        setAvailableDepartments(Object.keys(DEPARTMENT_INFO));
      }
    } catch (error) {
      console.error('Error fetching departments:', error);
      // Fallback to hardcoded list
      setAvailableDepartments(Object.keys(DEPARTMENT_INFO));
    } finally {
      setLoading(false);
    }
  };

  const toggleDepartment = (dept: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (selectedDepartments.length === 0) {
      toast.error('Please select at least one department');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(
        `/api/op/visits/${visitId}/create-department-workflow`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientId,
            departments: selectedDepartments,
            patientName,
            doctorName,
          }),
        }
      );

      const result = await response.json();

      if (!result.success) {
        toast.error(result.error || 'Failed to create workflow');
        setSubmitting(false);
        return;
      }

      // Show success
      setCreatedWorkflow(result.data);
      setShowSuccess(true);
      toast.success(
        `Workflow created with ${selectedDepartments.length} department${selectedDepartments.length > 1 ? 's' : ''}`
      );

      // Callback
      if (onSuccess) {
        setTimeout(() => {
          onSuccess(result.data);
        }, 2000);
      }
    } catch (error) {
      console.error('Error creating workflow:', error);
      toast.error('An unexpected error occurred');
      setSubmitting(false);
    }
  };

  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-300',
    violet: 'bg-violet-100 text-violet-700 hover:bg-violet-200 border-violet-300',
    emerald: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-emerald-300',
    amber: 'bg-amber-100 text-amber-700 hover:bg-amber-200 border-amber-300',
    rose: 'bg-rose-100 text-rose-700 hover:bg-rose-200 border-rose-300',
    indigo: 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200 border-indigo-300',
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex items-center gap-3">
          <div className="p-2 bg-slate-200 text-slate-600 rounded-lg animate-pulse">
            <Building2 size={20} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Creating Workflow</h3>
            <p className="text-sm text-slate-500">Loading available departments...</p>
          </div>
        </div>
        <div className="p-6 flex justify-center">
          <Loader className="animate-spin text-slate-400" size={32} />
        </div>
      </div>
    );
  }

  if (showSuccess && createdWorkflow) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-emerald-50 px-6 py-4 border-b border-emerald-200 flex items-center gap-3">
          <CheckCircle2 className="text-emerald-600" size={24} />
          <div>
            <h3 className="text-lg font-bold text-emerald-900">Workflow Created</h3>
            <p className="text-sm text-emerald-700">Patient pathway configured successfully</p>
          </div>
        </div>
        <div className="p-6 space-y-4 text-center">
          <div className="space-y-2">
            <p className="text-sm text-slate-500">Workflow</p>
            <h4 className="text-xl font-bold text-slate-900">{createdWorkflow.processName}</h4>
          </div>

          <div className="grid grid-cols-2 gap-4 py-4 bg-slate-50 rounded-lg p-4">
            <div>
              <p className="text-xs text-slate-500 uppercase">Stages</p>
              <p className="text-2xl font-bold text-slate-900">{createdWorkflow.stageCount}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase">Departments</p>
              <p className="text-2xl font-bold text-slate-900">{selectedDepartments.length}</p>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <p className="text-slate-600 font-medium">Patient is now enrolled in:</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {selectedDepartments.map((dept) => (
                <span
                  key={dept}
                  className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-medium border border-slate-200"
                >
                  {dept}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <p className="text-xs text-slate-500 mt-4">
              Patient can now proceed through the workflow journey. Track progress in Patient Workflow section.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-blue-50 px-6 py-4 border-b border-blue-200 flex items-center gap-3">
        <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
          <Building2 size={20} />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">Department Selection</h3>
          <p className="text-sm text-slate-600">
            Define departments patient needs to visit during this consultation
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        {/* Patient Info Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 rounded-lg p-4">
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold mb-1">Patient</p>
            <p className="text-sm font-medium text-slate-900">{patientName}</p>
          </div>
          {doctorName && (
            <div>
              <p className="text-xs text-slate-500 uppercase font-semibold mb-1">Doctor</p>
              <p className="text-sm font-medium text-slate-900">{doctorName}</p>
            </div>
          )}
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold mb-1">Date</p>
            <p className="text-sm font-medium text-slate-900">
              {new Date().toLocaleDateString()}
            </p>
          </div>
        </div>

        {/* Department Selection */}
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-slate-900 uppercase tracking-wide mb-4">
            Select Departments <span className="text-red-500">*</span>
          </label>

          {availableDepartments.length === 0 ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="text-yellow-600 mt-0.5" size={18} />
              <div>
                <p className="text-sm font-medium text-yellow-900">No departments available</p>
                <p className="text-xs text-yellow-800 mt-1">
                  Please configure departments in the system.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {availableDepartments.map((dept) => {
                const info = DEPARTMENT_INFO[dept];
                const IconComponent = info?.icon || Building2;
                const color = info?.color || 'slate';
                const isSelected = selectedDepartments.includes(dept);

                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => toggleDepartment(dept)}
                    className={`p-4 rounded-lg border-2 transition-all text-left ${
                      isSelected
                        ? `${colorClasses[color]} border-current`
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3 flex-1">
                        <IconComponent size={20} className="flex-shrink-0 mt-1" />
                        <div>
                          <h4 className="font-semibold text-sm">{dept}</h4>
                          <p
                            className={`text-xs ${
                              isSelected ? 'opacity-90' : 'text-slate-600 opacity-75'
                            }`}
                          >
                            {info?.description || 'Department service'}
                          </p>
                        </div>
                      </div>
                      {isSelected && (
                        <CheckCircle2 size={18} className="flex-shrink-0 mt-1" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Summary */}
        {selectedDepartments.length > 0 && (
          <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
            <p className="text-sm font-medium text-blue-900 mb-2">
              Selected departments ({selectedDepartments.length}):
            </p>
            <div className="flex flex-wrap gap-2">
              {selectedDepartments.map((dept) => (
                <span
                  key={dept}
                  className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium flex items-center gap-2"
                >
                  {dept}
                  <button
                    type="button"
                    onClick={() => toggleDepartment(dept)}
                    className="ml-1 hover:bg-blue-200 rounded-full p-1"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Info Box */}
        <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Note:</strong> Based on your department selections, a customized workflow will be
            created with appropriate stages, sub-stages, and tasks. The patient will progress through each
            department following the defined workflow pathway.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end pt-4 border-t border-slate-200">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-6 py-2.5 bg-slate-100 text-slate-700 rounded-lg text-sm font-semibold hover:bg-slate-200 transition-colors"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || selectedDepartments.length === 0}
            className="px-6 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
          >
            {submitting ? (
              <>
                <Loader size={16} className="animate-spin" />
                Creating Workflow...
              </>
            ) : (
              <>
                <RotateCw size={16} />
                Create Department Workflow
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
