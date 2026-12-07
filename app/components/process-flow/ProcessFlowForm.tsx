'use client';

import React, { useState, useEffect } from 'react';
import { HierarchyLevel, CreateProcessInput, CreateTaskInput } from '@/types/processFlow';
import { X, Loader } from 'lucide-react';

interface ProcessFlowFormProps {
  mode: 'create' | 'edit';
  level: HierarchyLevel;
  initialData?: any;
  onSubmit: (data: any) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

const ProcessFlowForm: React.FC<ProcessFlowFormProps> = ({
  mode,
  level,
  initialData,
  onSubmit,
  onCancel,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState<any>(initialData || {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData(initialData);
    }
  }, [initialData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev: any) => ({
      ...prev,
      [name]: type === 'number' ? parseFloat(value) || 0 : value,
    }));
    // Clear error for this field
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      await onSubmit(formData);
    } catch (err: any) {
      if (err.response?.data?.errors) {
        setErrors(
          Object.entries(err.response.data.errors).reduce(
            (acc: Record<string, string>, [key, messages]: [string, any]) => {
              acc[key] = Array.isArray(messages) ? messages[0] : messages;
              return acc;
            },
            {}
          )
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const getFields = () => {
    switch (level) {
      case 'process':
        return [
          {
            name: 'name',
            label: 'Process Name',
            type: 'text',
            required: true,
            placeholder: 'e.g., Patient Admission Process',
          },
          {
            name: 'description',
            label: 'Description',
            type: 'textarea',
            required: false,
            placeholder: 'Describe the process...',
          },
        ];
      case 'stage':
        return [
          {
            name: 'name',
            label: 'Stage Name',
            type: 'text',
            required: true,
            placeholder: 'e.g., Registration',
          },
        ];
      case 'substage':
        return [
          {
            name: 'name',
            label: 'Sub-stage Name',
            type: 'text',
            required: true,
            placeholder: 'e.g., Document Verification',
          },
        ];
      case 'task':
        return [
          {
            name: 'name',
            label: 'Task Name',
            type: 'text',
            required: true,
            placeholder: 'e.g., Verify ID',
          },
          {
            name: 'department',
            label: 'Department',
            type: 'text',
            required: true,
            placeholder: 'e.g., Admissions',
          },
          {
            name: 'employees',
            label: 'Employees Involved',
            type: 'number',
            required: false,
            placeholder: '0',
          },
          {
            name: 'items',
            label: 'Items Required',
            type: 'number',
            required: false,
            placeholder: '0',
          },
          {
            name: 'manpower',
            label: 'Manpower (hours)',
            type: 'number',
            required: false,
            placeholder: '0',
            step: '0.5',
          },
        ];
      default:
        return [];
    }
  };

  const fields = getFields();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-lg max-w-md w-full mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">
            {mode === 'create' ? `Add New ${level.charAt(0).toUpperCase() + level.slice(1)}` : `Edit ${level}`}
          </h3>
          <button
            onClick={onCancel}
            disabled={submitting}
            className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {fields.map((field) => (
            <div key={field.name}>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {field.label}
                {field.required && <span className="text-red-500">*</span>}
              </label>
              {field.type === 'textarea' ? (
                <textarea
                  name={field.name}
                  value={formData[field.name] || ''}
                  onChange={handleChange}
                  placeholder={field.placeholder}
                  rows={3}
                  disabled={submitting}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 ${
                    errors[field.name] ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
              ) : (
                <input
                  type={field.type}
                  name={field.name}
                  value={formData[field.name] || ''}
                  onChange={handleChange}
                  placeholder={field.placeholder}
                  step={field.step}
                  disabled={submitting}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 ${
                    errors[field.name] ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
              )}
              {errors[field.name] && (
                <p className="text-red-500 text-sm mt-1">{errors[field.name]}</p>
              )}
            </div>
          ))}

          {/* Buttons */}
          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || isLoading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {(submitting || isLoading) && <Loader size={16} className="animate-spin" />}
              {mode === 'create' ? 'Create' : 'Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProcessFlowForm;
