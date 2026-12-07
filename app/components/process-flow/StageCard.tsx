'use client';

import React from 'react';
import { FlowStage, StageWithHierarchy } from '@/types/processFlow';
import { Trash2, ChevronRight } from 'lucide-react';

interface StageCardProps {
  stage: StageWithHierarchy;
  onClick: () => void;
  onDelete?: () => void;
  readonly?: boolean;
}

const StageCard: React.FC<StageCardProps> = ({
  stage,
  onClick,
  onDelete,
  readonly,
}) => {
  const totals = stage.totals;

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition cursor-pointer">
      <div onClick={onClick} className="p-4 border-b border-gray-100">
        <div className="flex items-start justify-between mb-2">
          <h3 className="font-semibold text-gray-900">{stage.name}</h3>
          <ChevronRight className="text-gray-400" size={20} />
        </div>
        <p className="text-xs text-gray-500">{stage.subStages.length} sub-stages</p>
      </div>

      {totals && (
        <div className="px-4 py-3 bg-gray-50 grid grid-cols-2 gap-2 text-xs">
          <div>
            <p className="text-gray-600">Tasks</p>
            <p className="font-semibold text-gray-900">{totals.taskCount}</p>
          </div>
          <div>
            <p className="text-gray-600">Employees</p>
            <p className="font-semibold text-gray-900">{totals.employeesCount}</p>
          </div>
          <div>
            <p className="text-gray-600">Items</p>
            <p className="font-semibold text-gray-900">{totals.itemsCount}</p>
          </div>
          <div>
            <p className="text-gray-600">Manpower</p>
            <p className="font-semibold text-gray-900">{totals.manpowerTotal.toFixed(1)}h</p>
          </div>
        </div>
      )}

      {!readonly && onDelete && (
        <div className="px-4 py-2 bg-white border-t border-gray-100 flex justify-end">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="text-red-600 hover:text-red-700 p-1 transition"
          >
            <Trash2 size={16} />
          </button>
        </div>
      )}
    </div>
  );
};

export default StageCard;
