/**
 * Process Flow Module - Type Definitions
 * Used for frontend, backend, and API contracts
 */

// ========== TOTALS ==========
export interface TaskTotals {
  taskCount: number;
  employeesCount: number;
  itemsCount: number;
  manpowerTotal: number;
}

export interface StageTotals {
  taskCount: number;
  employeesCount: number;
  itemsCount: number;
  manpowerTotal: number;
}

export interface ProcessTotals {
  taskCount: number;
  employeesCount: number;
  itemsCount: number;
  manpowerTotal: number;
}

// ========== ENTITIES ==========

export interface FlowProcess {
  id: string;
  name: string;
  description?: string | null;
  orderIndex: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlowStage {
  id: string;
  name: string;
  processId: string;
  orderIndex: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlowSubStage {
  id: string;
  name: string;
  stageId: string;
  orderIndex: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlowTask {
  id: string;
  name: string;
  subStageId: string;
  department: string;
  employees: number;
  items: number;
  manpower: number;
  orderIndex: number;
  createdAt: Date;
  updatedAt: Date;
}

// ========== HIERARCHIES (with computed totals) ==========

export interface SubStageWithHierarchy extends FlowSubStage {
  tasks: FlowTask[];
  totals: StageTotals;
}

export interface StageWithHierarchy extends FlowStage {
  subStages: SubStageWithHierarchy[];
  totals: ProcessTotals;
}

export interface ProcessWithHierarchy extends FlowProcess {
  stages: StageWithHierarchy[];
  totals: ProcessTotals;
}

// ========== INPUT DTOs (Create) ==========

export interface CreateProcessInput {
  name: string;
  description?: string;
}

export interface CreateStageInput {
  name: string;
  processId: string;
}

export interface CreateSubStageInput {
  name: string;
  stageId: string;
}

export interface CreateTaskInput {
  name: string;
  department: string;
  employees?: number;
  items?: number;
  manpower?: number;
  subStageId: string;
}

// ========== INPUT DTOs (Update) ==========

export interface UpdateProcessInput {
  name?: string;
  description?: string;
}

export interface UpdateStageInput {
  name?: string;
}

export interface UpdateSubStageInput {
  name?: string;
}

export interface UpdateTaskInput {
  name?: string;
  department?: string;
  employees?: number;
  items?: number;
  manpower?: number;
}

// ========== REORDER ==========

export interface ReorderItem {
  id: string;
  orderIndex: number;
}

// ========== API RESPONSES ==========

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// ========== ERROR TYPES ==========

export interface ValidationError {
  field: string;
  message: string;
}

export interface ApiError {
  message: string;
  errors?: ValidationError[];
  statusCode: number;
}

// ========== STATE MANAGEMENT ==========

export type HierarchyLevel = 'process' | 'stage' | 'substage' | 'task';

export interface ProcessFlowState {
  // Current navigation level
  currentLevel: HierarchyLevel;
  
  // Selected items at each level
  selectedProcessId?: string;
  selectedStageId?: string;
  selectedSubstageId?: string;
  selectedTaskId?: string;
  
  // Data
  processes: FlowProcess[];
  currentProcess?: ProcessWithHierarchy;
  stages: FlowStage[];
  substages: FlowSubStage[];
  tasks: FlowTask[];
  
  // UI States
  loading: boolean;
  error?: string;
  modalOpen: boolean;
  modalMode: 'create' | 'edit';
  
  // Form state
  formData?: CreateProcessInput | CreateStageInput | CreateSubStageInput | CreateTaskInput;
}

// ========== COMPONENT PROPS ==========

export interface ProcessFlowModuleProps {
  onProcessSelect?: (process: FlowProcess) => void;
  onTaskSelect?: (task: FlowTask) => void;
  readonly?: boolean;
}

export interface ProcessFlowBreadcrumbProps {
  level: HierarchyLevel;
  processName?: string;
  stageName?: string;
  substageName?: string;
  onNavigate: (level: HierarchyLevel) => void;
}

export interface ProcessCardProps {
  process: FlowProcess;
  totals?: ProcessTotals;
  onClick: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export interface TaskCardProps {
  task: FlowTask;
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export interface ProcessFlowFormProps {
  mode: 'create' | 'edit';
  level: HierarchyLevel;
  initialData?: any;
  onSubmit: (data: any) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}
