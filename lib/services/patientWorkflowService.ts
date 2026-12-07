import { prisma } from '@/lib/prisma';

/**
 * Patient Workflow Service
 * Tracks patient progress through workflow processes
 */
class PatientWorkflowService {
  /**
   * Enroll patient in a process
   */
  async enrollPatientInProcess(
    patientId: string,
    processId: string
  ): Promise<any> {
    // Check if patient exists
    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
    });
    if (!patient) throw new Error(`Patient not found: ${patientId}`);

    // Check if process exists
    const process = await prisma.flowProcess.findUnique({
      where: { id: processId },
    });
    if (!process) throw new Error(`Process not found: ${processId}`);

    // Check if already enrolled
    const existing = await prisma.patientProcessFlow.findUnique({
      where: { patientId_processId: { patientId, processId } },
    });
    if (existing) {
      return existing;
    }

    // Get first stage
    const firstStage = await prisma.flowStage.findFirst({
      where: { processId },
      orderBy: { orderIndex: 'asc' },
    });

    // Enroll patient
    return prisma.patientProcessFlow.create({
      data: {
        patientId,
        processId,
        currentStageId: firstStage?.id,
        status: 'active',
      },
    });
  }

  /**
   * Get patient's process flow
   */
  async getPatientProcessFlow(patientId: string, processId: string): Promise<any> {
    return prisma.patientProcessFlow.findUnique({
      where: { patientId_processId: { patientId, processId } },
      include: {
        process: {
          include: {
            stages: {
              orderBy: { orderIndex: 'asc' },
              include: {
                subStages: {
                  orderBy: { orderIndex: 'asc' },
                },
              },
            },
          },
        },
        currentStage: true,
      },
    });
  }

  /**
   * Get all processes for a patient
   */
  async getPatientProcesses(patientId: string): Promise<any[]> {
    return prisma.patientProcessFlow.findMany({
      where: { patientId },
      include: {
        process: true,
        currentStage: true,
      },
      orderBy: { startedAt: 'desc' },
    });
  }

  /**
   * Move patient to next stage
   */
  async moveToNextStage(patientId: string, processId: string): Promise<any> {
    const flow = await prisma.patientProcessFlow.findUnique({
      where: { patientId_processId: { patientId, processId } },
    });

    if (!flow) {
      throw new Error('Patient not enrolled in this process');
    }

    // Get all stages
    const stages = await prisma.flowStage.findMany({
      where: { processId },
      orderBy: { orderIndex: 'asc' },
    });

    // Find current stage index
    const currentIndex = stages.findIndex((s) => s.id === flow.currentStageId);

    if (currentIndex === -1 || currentIndex === stages.length - 1) {
      // Mark as completed if at last stage
      return prisma.patientProcessFlow.update({
        where: { id: flow.id },
        data: {
          status: 'completed',
          completedAt: new Date(),
        },
      });
    }

    // Move to next stage
    const nextStage = stages[currentIndex + 1];
    return prisma.patientProcessFlow.update({
      where: { id: flow.id },
      data: {
        currentStageId: nextStage.id,
      },
    });
  }

  /**
   * Mark task as complete for patient
   */
  async completeTask(
    patientId: string,
    taskId: string,
    completedBy?: string,
    notes?: string
  ): Promise<any> {
    return prisma.patientTaskCompletion.upsert({
      where: { patientId_taskId: { patientId, taskId } },
      create: {
        patientId,
        taskId,
        completedBy,
        notes,
      },
      update: {
        completedAt: new Date(),
        notes,
      },
    });
  }

  /**
   * Get completed tasks for patient in a substage
   */
  async getCompletedTasksInSubstage(
    patientId: string,
    substageId: string
  ): Promise<any[]> {
    return prisma.patientTaskCompletion.findMany({
      where: {
        patientId,
        task: {
          subStageId: substageId,
        },
      },
      include: {
        task: true,
      },
    });
  }

  /**
   * Get progress for patient in process
   * Returns completion percentage for each stage
   */
  async getPatientProgress(
    patientId: string,
    processId: string
  ): Promise<{
    processId: string;
    currentStage: string;
    stageProgress: Array<{
      stageId: string;
      stageName: string;
      progress: number;
      completedTasks: number;
      totalTasks: number;
    }>;
    overallProgress: number;
  }> {
    const flow = await this.getPatientProcessFlow(patientId, processId);
    if (!flow) {
      throw new Error('Patient not enrolled in this process');
    }

    const stages = flow.process.stages;
    let totalTasks = 0;
    let completedTasks = 0;

    const stageProgress = await Promise.all(
      stages.map(async (stage: any) => {
        const subStages = stage.subStages;

        let stageTotalTasks = 0;
        let stageCompletedTasks = 0;

        for (const subStage of subStages) {
          const tasks = await prisma.flowTask.findMany({
            where: { subStageId: subStage.id },
          });

          const completions = await prisma.patientTaskCompletion.count({
            where: {
              patientId,
              taskId: { in: tasks.map((t: any) => t.id) },
            },
          });

          stageTotalTasks += tasks.length;
          stageCompletedTasks += completions;
        }

        totalTasks += stageTotalTasks;
        completedTasks += stageCompletedTasks;

        const progress = stageTotalTasks > 0 ? (stageCompletedTasks / stageTotalTasks) * 100 : 0;

        return {
          stageId: stage.id,
          stageName: stage.name,
          progress: Math.round(progress),
          completedTasks: stageCompletedTasks,
          totalTasks: stageTotalTasks,
        };
      })
    );

    const overallProgress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

    return {
      processId,
      currentStage: flow.currentStage?.name || 'Not started',
      stageProgress,
      overallProgress: Math.round(overallProgress),
    };
  }

  /**
   * Update process status
   */
  async updateProcessStatus(
    patientId: string,
    processId: string,
    status: string
  ): Promise<any> {
    return prisma.patientProcessFlow.update({
      where: { patientId_processId: { patientId, processId } },
      data: { status },
    });
  }
}

export const patientWorkflowService = new PatientWorkflowService();
