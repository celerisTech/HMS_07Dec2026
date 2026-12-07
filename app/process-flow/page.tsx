'use client';

import React, { useState } from 'react';
import ProcessFlowModule from '@/app/components/process-flow/ProcessFlowModule';
import StandardHeader from '@/app/components/StandardHeader';
import { FlowProcess, FlowTask } from '@/types/processFlow';

export default function ProcessFlowPage() {
  const [selectedProcess, setSelectedProcess] = useState<FlowProcess | null>(null);
  const [selectedTask, setSelectedTask] = useState<FlowTask | null>(null);

  const handleProcessSelect = (process: FlowProcess) => {
    console.log('Process selected:', process);
    setSelectedProcess(process);
  };

  const handleTaskSelect = (task: FlowTask) => {
    console.log('Task selected:', task);
    setSelectedTask(task);
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <StandardHeader
        title="Patient Process Flow Management"
        description="Manage patient tracking workflows"
      />

      <div className="p-6">
        <ProcessFlowModule
          onProcessSelect={handleProcessSelect}
          onTaskSelect={handleTaskSelect}
          readonly={false}
        />
      </div>
    </div>
  );
}
