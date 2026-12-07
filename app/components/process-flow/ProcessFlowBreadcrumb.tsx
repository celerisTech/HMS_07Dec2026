'use client';

import React from 'react';
import { HierarchyLevel } from '@/types/processFlow';
import { ChevronRight, Home } from 'lucide-react';

interface ProcessFlowBreadcrumbProps {
  level: HierarchyLevel;
  processName?: string;
  stageName?: string;
  substageName?: string;
  onNavigate: (level: HierarchyLevel) => void;
}

const ProcessFlowBreadcrumb: React.FC<ProcessFlowBreadcrumbProps> = ({
  level,
  processName,
  stageName,
  substageName,
  onNavigate,
}) => {
  const breadcrumbs: { level: HierarchyLevel; label: string; active: boolean }[] = [
    { level: 'process', label: 'Processes', active: level === 'process' },
  ];

  if (processName) {
    breadcrumbs.push({ level: 'stage', label: processName, active: level === 'stage' });
  }

  if (stageName && processName) {
    breadcrumbs.push({ level: 'substage', label: stageName, active: level === 'substage' });
  }

  if (substageName && stageName && processName) {
    breadcrumbs.push({ level: 'task', label: substageName, active: level === 'task' });
  }

  return (
    <div className="flex items-center gap-2 mb-6 p-3 bg-white rounded-lg border border-gray-200">
      <button
        onClick={() => onNavigate('process')}
        className="flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-blue-600 transition"
      >
        <Home size={16} />
        <span>Home</span>
      </button>

      {breadcrumbs.map((breadcrumb, index) => (
        <React.Fragment key={breadcrumb.level}>
          <ChevronRight size={16} className="text-gray-400" />
          <button
            onClick={() => onNavigate(breadcrumb.level)}
            className={`text-sm font-medium transition ${
              breadcrumb.active
                ? 'text-blue-600 cursor-default'
                : 'text-gray-600 hover:text-blue-600'
            }`}
          >
            {breadcrumb.label}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
};

export default ProcessFlowBreadcrumb;
