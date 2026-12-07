'use client';

import React from 'react';
import { FlowSubStage, SubStageWithHierarchy } from '@/types/processFlow';
import { Trash2, ChevronRight } from 'lucide-react';

interface SubStageCardProps {
  substage: FlowSubStage;
  onClick: () => void;
  onDelete?: () => void;
  readonly?: boolean;
}

const SubStageCard: React.FC<SubStageCardProps> = ({
  substage,
  onClick,
  onDelete,
  readonly,
}) => {
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition cursor-pointer">
      <div onClick={onClick} className="p-4 border-b border-gray-100">
        <div className="flex items-start justify-between mb-2">
          <h3 className="font-semibold text-gray-900">{substage.name}</h3>
          <ChevronRight className="text-gray-400" size={20} />
        </div>
        <p className="text-xs text-gray-500">Click to view tasks</p>
      </div>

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

export default SubStageCard;
