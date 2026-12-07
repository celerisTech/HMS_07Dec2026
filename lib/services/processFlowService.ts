import { prisma } from '@/lib/prisma';
import {
  CreateProcessInput,
  CreateStageInput,
  CreateSubStageInput,
  CreateTaskInput,
  UpdateProcessInput,
  UpdateStageInput,
  UpdateSubStageInput,
  UpdateTaskInput,
  ProcessWithHierarchy,
  StageWithHierarchy,
  SubStageWithHierarchy,
  TaskTotals,
  StageTotals,
  ProcessTotals,
} from '@/types/processFlow';

/**
 * ProcessFlowService - Business logic for hierarchical workflow management
 * Handles rollup calculations, validations, and CRUD operations
 * NO data is stored in database - all totals are calculated dynamically
 */
class ProcessFlowService {
  /**
   * Calculate task totals from a task
   */
  private calculateTaskTotals(task: any): TaskTotals {
    return {
      taskCount: 1,
      employeesCount: task.employees || 0,
      itemsCount: task.items || 0,
      manpowerTotal: task.manpower || 0,
    };
  }

  /**
   * Calculate substage totals by summing all tasks
   */
  private calculateSubStageTotals(tasks: any[]): StageTotals {
    return tasks.reduce(
      (acc, task) => ({
        taskCount: acc.taskCount + 1,
        employeesCount: acc.employeesCount + (task.employees || 0),
        itemsCount: acc.itemsCount + (task.items || 0),
        manpowerTotal: acc.manpowerTotal + (task.manpower || 0),
      }),
      { taskCount: 0, employeesCount: 0, itemsCount: 0, manpowerTotal: 0 }
    );
  }

  /**
   * Calculate stage totals by summing all substages
   */
  private calculateStageTotals(subStages: SubStageWithHierarchy[]): ProcessTotals {
    return subStages.reduce(
      (acc, subStage) => ({
        taskCount: acc.taskCount + (subStage.totals?.taskCount || 0),
        employeesCount: acc.employeesCount + (subStage.totals?.employeesCount || 0),
        itemsCount: acc.itemsCount + (subStage.totals?.itemsCount || 0),
        manpowerTotal: acc.manpowerTotal + (subStage.totals?.manpowerTotal || 0),
      }),
      { taskCount: 0, employeesCount: 0, itemsCount: 0, manpowerTotal: 0 }
    );
  }

  /**
   * Calculate process totals by summing all stages
   */
  private calculateProcessTotals(stages: StageWithHierarchy[]): ProcessTotals {
    return stages.reduce(
      (acc, stage) => ({
        taskCount: acc.taskCount + (stage.totals?.taskCount || 0),
        employeesCount: acc.employeesCount + (stage.totals?.employeesCount || 0),
        itemsCount: acc.itemsCount + (stage.totals?.itemsCount || 0),
        manpowerTotal: acc.manpowerTotal + (stage.totals?.manpowerTotal || 0),
      }),
      { taskCount: 0, employeesCount: 0, itemsCount: 0, manpowerTotal: 0 }
    );
  }

  /**
   * Build full hierarchy for a process with computed totals
   */
  async buildProcessHierarchy(processId: string): Promise<ProcessWithHierarchy> {
    const process = await prisma.flowProcess.findUnique({
      where: { id: processId },
    });

    if (!process) {
      throw new Error(`Process not found: ${processId}`);
    }

    const stages = await prisma.flowStage.findMany({
      where: { processId },
      orderBy: { orderIndex: 'asc' },
    });

    const stagesWithHierarchy: StageWithHierarchy[] = await Promise.all(
      stages.map(async (stage) => {
        const subStages = await prisma.flowSubStage.findMany({
          where: { stageId: stage.id },
          orderBy: { orderIndex: 'asc' },
        });

        const subStagesWithHierarchy: SubStageWithHierarchy[] = await Promise.all(
          subStages.map(async (subStage) => {
            const tasks = await prisma.flowTask.findMany({
              where: { subStageId: subStage.id },
              orderBy: { orderIndex: 'asc' },
            });

            return {
              ...subStage,
              tasks,
              totals: this.calculateSubStageTotals(tasks),
            };
          })
        );

        return {
          ...stage,
          subStages: subStagesWithHierarchy,
          totals: this.calculateStageTotals(subStagesWithHierarchy),
        };
      })
    );

    return {
      ...process,
      stages: stagesWithHierarchy,
      totals: this.calculateProcessTotals(stagesWithHierarchy),
    };
  }

  // ========== PROCESS OPERATIONS ==========

  async createProcess(input: CreateProcessInput): Promise<any> {
    // Get the max orderIndex for new processes
    const maxOrder = await prisma.flowProcess.aggregate({
      _max: { orderIndex: true },
    });

    const orderIndex = (maxOrder._max.orderIndex || -1) + 1;

    return prisma.flowProcess.create({
      data: {
        name: input.name,
        description: input.description,
        orderIndex,
      },
    });
  }

  async getProcess(id: string): Promise<any> {
    return prisma.flowProcess.findUnique({
      where: { id },
    });
  }

  async getProcessWithHierarchy(id: string): Promise<ProcessWithHierarchy> {
    return this.buildProcessHierarchy(id);
  }

  async listProcesses(
    page: number = 1,
    limit: number = 10,
    search?: string
  ): Promise<{ data: any[]; total: number; page: number; limit: number }> {
    const skip = (page - 1) * limit;

    const where: any = search
      ? {
        name: { contains: search },
      }
      : {};

    const [processes, total] = await Promise.all([
      prisma.flowProcess.findMany({
        where,
        skip,
        take: limit,
        orderBy: { orderIndex: 'asc' },
      }),
      prisma.flowProcess.count({ where }),
    ]);

    return {
      data: processes,
      total,
      page,
      limit,
    };
  }

  async updateProcess(id: string, input: UpdateProcessInput): Promise<any> {
    const exists = await prisma.flowProcess.findUnique({ where: { id } });
    if (!exists) {
      throw new Error(`Process not found: ${id}`);
    }

    return prisma.flowProcess.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
      },
    });
  }

  async deleteProcess(id: string): Promise<any> {
    const exists = await prisma.flowProcess.findUnique({ where: { id } });
    if (!exists) {
      throw new Error(`Process not found: ${id}`);
    }

    return prisma.flowProcess.delete({ where: { id } });
  }

  async reorderProcesses(reorderData: { id: string; orderIndex: number }[]): Promise<void> {
    await Promise.all(
      reorderData.map((item) =>
        prisma.flowProcess.update({
          where: { id: item.id },
          data: { orderIndex: item.orderIndex },
        })
      )
    );
  }

  // ========== STAGE OPERATIONS ==========

  async createStage(input: CreateStageInput): Promise<any> {
    // Validate parent process exists
    const process = await prisma.flowProcess.findUnique({
      where: { id: input.processId },
    });
    if (!process) {
      throw new Error(`Parent process not found: ${input.processId}`);
    }

    // Get max orderIndex for this process
    const maxOrder = await prisma.flowStage.aggregate({
      where: { processId: input.processId },
      _max: { orderIndex: true },
    });

    const orderIndex = (maxOrder._max.orderIndex || -1) + 1;

    return prisma.flowStage.create({
      data: {
        name: input.name,
        processId: input.processId,
        orderIndex,
      },
    });
  }

  async getStage(id: string): Promise<any> {
    return prisma.flowStage.findUnique({
      where: { id },
    });
  }

  async listStagesByProcess(
    processId: string,
    page: number = 1,
    limit: number = 10,
    search?: string
  ): Promise<{ data: any[]; total: number; page: number; limit: number }> {
    const skip = (page - 1) * limit;

    const where: any = { processId };
    if (search) {
      where.name = { contains: search };
    }

    const [stages, total] = await Promise.all([
      prisma.flowStage.findMany({
        where,
        skip,
        take: limit,
        orderBy: { orderIndex: 'asc' },
      }),
      prisma.flowStage.count({ where }),
    ]);

    return {
      data: stages,
      total,
      page,
      limit,
    };
  }

  async updateStage(id: string, input: UpdateStageInput): Promise<any> {
    const exists = await prisma.flowStage.findUnique({ where: { id } });
    if (!exists) {
      throw new Error(`Stage not found: ${id}`);
    }

    return prisma.flowStage.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name }),
      },
    });
  }

  async deleteStage(id: string): Promise<any> {
    const exists = await prisma.flowStage.findUnique({ where: { id } });
    if (!exists) {
      throw new Error(`Stage not found: ${id}`);
    }

    return prisma.flowStage.delete({ where: { id } });
  }

  async reorderStages(reorderData: { id: string; orderIndex: number }[]): Promise<void> {
    await Promise.all(
      reorderData.map((item) =>
        prisma.flowStage.update({
          where: { id: item.id },
          data: { orderIndex: item.orderIndex },
        })
      )
    );
  }

  // ========== SUB-STAGE OPERATIONS ==========

  async createSubStage(input: CreateSubStageInput): Promise<any> {
    // Validate parent stage exists
    const stage = await prisma.flowStage.findUnique({
      where: { id: input.stageId },
    });
    if (!stage) {
      throw new Error(`Parent stage not found: ${input.stageId}`);
    }

    // Get max orderIndex for this stage
    const maxOrder = await prisma.flowSubStage.aggregate({
      where: { stageId: input.stageId },
      _max: { orderIndex: true },
    });

    const orderIndex = (maxOrder._max.orderIndex || -1) + 1;

    return prisma.flowSubStage.create({
      data: {
        name: input.name,
        stageId: input.stageId,
        orderIndex,
      },
    });
  }

  async getSubStage(id: string): Promise<any> {
    return prisma.flowSubStage.findUnique({
      where: { id },
    });
  }

  async listSubStagesByStage(
    stageId: string,
    page: number = 1,
    limit: number = 10,
    search?: string
  ): Promise<{ data: any[]; total: number; page: number; limit: number }> {
    const skip = (page - 1) * limit;

    const where: any = { stageId };
    if (search) {
      where.name = { contains: search };
    }

    const [subStages, total] = await Promise.all([
      prisma.flowSubStage.findMany({
        where,
        skip,
        take: limit,
        orderBy: { orderIndex: 'asc' },
      }),
      prisma.flowSubStage.count({ where }),
    ]);

    return {
      data: subStages,
      total,
      page,
      limit,
    };
  }

  async updateSubStage(id: string, input: UpdateSubStageInput): Promise<any> {
    const exists = await prisma.flowSubStage.findUnique({ where: { id } });
    if (!exists) {
      throw new Error(`Sub-stage not found: ${id}`);
    }

    return prisma.flowSubStage.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name }),
      },
    });
  }

  async deleteSubStage(id: string): Promise<any> {
    const exists = await prisma.flowSubStage.findUnique({ where: { id } });
    if (!exists) {
      throw new Error(`Sub-stage not found: ${id}`);
    }

    return prisma.flowSubStage.delete({ where: { id } });
  }

  async reorderSubStages(reorderData: { id: string; orderIndex: number }[]): Promise<void> {
    await Promise.all(
      reorderData.map((item) =>
        prisma.flowSubStage.update({
          where: { id: item.id },
          data: { orderIndex: item.orderIndex },
        })
      )
    );
  }

  // ========== TASK OPERATIONS ==========

  async createTask(input: CreateTaskInput): Promise<any> {
    // Validate parent sub-stage exists
    const subStage = await prisma.flowSubStage.findUnique({
      where: { id: input.subStageId },
    });
    if (!subStage) {
      throw new Error(`Parent sub-stage not found: ${input.subStageId}`);
    }

    // Get max orderIndex for this sub-stage
    const maxOrder = await prisma.flowTask.aggregate({
      where: { subStageId: input.subStageId },
      _max: { orderIndex: true },
    });

    const orderIndex = (maxOrder._max.orderIndex || -1) + 1;

    return prisma.flowTask.create({
      data: {
        name: input.name,
        department: input.department,
        employees: input.employees || 0,
        items: input.items || 0,
        manpower: input.manpower || 0,
        subStageId: input.subStageId,
        orderIndex,
      },
    });
  }

  async getTask(id: string): Promise<any> {
    return prisma.flowTask.findUnique({
      where: { id },
    });
  }

  async listTasksBySubStage(
    subStageId: string,
    page: number = 1,
    limit: number = 10,
    search?: string
  ): Promise<{ data: any[]; total: number; page: number; limit: number }> {
    const skip = (page - 1) * limit;

    const where: any = { subStageId };
    if (search) {
      where.name = { contains: search };
    }

    const [tasks, total] = await Promise.all([
      prisma.flowTask.findMany({
        where,
        skip,
        take: limit,
        orderBy: { orderIndex: 'asc' },
      }),
      prisma.flowTask.count({ where }),
    ]);

    return {
      data: tasks,
      total,
      page,
      limit,
    };
  }

  async updateTask(id: string, input: UpdateTaskInput): Promise<any> {
    const exists = await prisma.flowTask.findUnique({ where: { id } });
    if (!exists) {
      throw new Error(`Task not found: ${id}`);
    }

    return prisma.flowTask.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name }),
        ...(input.department && { department: input.department }),
        ...(input.employees !== undefined && { employees: input.employees }),
        ...(input.items !== undefined && { items: input.items }),
        ...(input.manpower !== undefined && { manpower: input.manpower }),
      },
    });
  }

  async deleteTask(id: string): Promise<any> {
    const exists = await prisma.flowTask.findUnique({ where: { id } });
    if (!exists) {
      throw new Error(`Task not found: ${id}`);
    }

    return prisma.flowTask.delete({ where: { id } });
  }

  async reorderTasks(reorderData: { id: string; orderIndex: number }[]): Promise<void> {
    await Promise.all(
      reorderData.map((item) =>
        prisma.flowTask.update({
          where: { id: item.id },
          data: { orderIndex: item.orderIndex },
        })
      )
    );
  }
}

export const processFlowService = new ProcessFlowService();
