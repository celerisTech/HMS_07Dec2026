'use client';

import React from 'react';
import { FlowTask } from '@/types/processFlow';
import { Trash2 } from 'lucide-react';

interface TaskCardProps {
  task: FlowTask;
  onClick?: () => void;
  onDelete?: () => void;
  readonly?: boolean;
}

const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onClick,
  onDelete,
  readonly,
}) => {
  return (
    <div
      className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition"
      onClick={onClick}
    >
      <div className="p-4">
        <div className="flex items-start justify-between mb-2">
          <h3 className="font-semibold text-gray-900">{task.name}</h3>
          {!readonly && onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="text-red-600 hover:text-red-700 p-1 transition"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600">Department:</span>
            <span className="text-sm font-medium text-gray-900">{task.department}</span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-100">
            <div className="text-center">
              <p className="text-xs text-gray-600">Employees</p>
              <p className="text-sm font-semibold text-gray-900">{task.employees}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-600">Items</p>
              <p className="text-sm font-semibold text-gray-900">{task.items}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-600">Manpower</p>
              <p className="text-sm font-semibold text-gray-900">{task.manpower.toFixed(1)}h</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TaskCard;
