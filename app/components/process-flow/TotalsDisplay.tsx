'use client';

import React from 'react';
import { ProcessTotals, HierarchyLevel } from '@/types/processFlow';
import { BarChart3 } from 'lucide-react';

interface TotalsDisplayProps {
  totals: ProcessTotals;
  level: HierarchyLevel;
}

const TotalsDisplay: React.FC<TotalsDisplayProps> = ({ totals, level }) => {
  return (
    <div className="mb-6 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6">
      <div className="flex items-center gap-2 mb-4">
        <BarChart3 className="text-blue-600" size={20} />
        <h4 className="text-lg font-semibold text-gray-900">
          Metrics - {level.charAt(0).toUpperCase() + level.slice(1)}
        </h4>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg p-4 border border-blue-100">
          <p className="text-xs font-medium text-gray-600 mb-1">Total Tasks</p>
          <p className="text-2xl font-bold text-blue-600">{totals.taskCount}</p>
        </div>

        <div className="bg-white rounded-lg p-4 border border-green-100">
          <p className="text-xs font-medium text-gray-600 mb-1">Employees</p>
          <p className="text-2xl font-bold text-green-600">{totals.employeesCount}</p>
        </div>

        <div className="bg-white rounded-lg p-4 border border-orange-100">
          <p className="text-xs font-medium text-gray-600 mb-1">Items</p>
          <p className="text-2xl font-bold text-orange-600">{totals.itemsCount}</p>
        </div>

        <div className="bg-white rounded-lg p-4 border border-purple-100">
          <p className="text-xs font-medium text-gray-600 mb-1">Manpower (hours)</p>
          <p className="text-2xl font-bold text-purple-600">{totals.manpowerTotal.toFixed(1)}</p>
        </div>
      </div>
    </div>
  );
};

export default TotalsDisplay;
