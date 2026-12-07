import { prisma } from '@/lib/prisma';

/**
 * OPDepartmentWorkflowService
 * Creates dynamic workflow processes based on selected departments for OP consultations
 * Each department becomes a stage with appropriate substages and tasks
 */

// Department-specific workflow templates
const DEPARTMENT_WORKFLOWS: Record<string, {
  stageOrder: number;
  substages: Array<{
    name: string;
    order: number;
    tasks: Array<{
      name: string;
      order: number;
      department?: string | number;
      employees?: number;
      items?: number;
      manpower?: number;
    }>;
  }>;
}> = {
  Diagnostics: {
    stageOrder: 1,
    substages: [
      {
        name: 'Test Registration',
        order: 1,
        tasks: [
          {
            name: 'Register diagnostic request',
            order: 1,
            employees: 1,
            manpower: 0.5,
          },
          {
            name: 'Verify insurance and reports',
            order: 2,
            employees: 1,
            items: 1,
            manpower: 0.25,
          },
        ],
      },
      {
        name: 'Test Execution',
        order: 2,
        tasks: [
          {
            name: 'Perform diagnostic test',
            order: 1,
            employees: 2,
            items: 2,
            manpower: 1,
          },
          {
            name: 'Quality check and documentation',
            order: 2,
            employees: 1,
            items: 1,
            manpower: 0.5,
          },
        ],
      },
      {
        name: 'Report Generation',
        order: 3,
        tasks: [
          {
            name: 'Generate and verify report',
            order: 1,
            employees: 1,
            manpower: 0.75,
          },
          {
            name: 'Hand over to patient/doctor',
            order: 2,
            employees: 1,
            manpower: 0.25,
          },
        ],
      },
    ],
  },

  Refraction: {
    stageOrder: 2,
    substages: [
      {
        name: 'Patient Assessment',
        order: 1,
        tasks: [
          {
            name: 'Visual acuity testing',
            order: 1,
            employees: 1,
            items: 1,
            manpower: 0.5,
          },
          {
            name: 'Eye health screening',
            order: 2,
            employees: 1,
            items: 2,
            manpower: 0.75,
          },
        ],
      },
      {
        name: 'Refraction Testing',
        order: 2,
        tasks: [
          {
            name: 'Perform refraction test',
            order: 1,
            employees: 1,
            items: 3,
            manpower: 1,
          },
          {
            name: 'Document findings',
            order: 2,
            employees: 1,
            manpower: 0.25,
          },
        ],
      },
      {
        name: 'Prescription Generation',
        order: 3,
        tasks: [
          {
            name: 'Generate prescription',
            order: 1,
            employees: 1,
            manpower: 0.5,
          },
          {
            name: 'Provide prescription to patient',
            order: 2,
            employees: 1,
            manpower: 0.25,
          },
        ],
      },
    ],
  },

  Pharmacy: {
    stageOrder: 3,
    substages: [
      {
        name: 'Prescription Receipt',
        order: 1,
        tasks: [
          {
            name: 'Receive and verify prescription',
            order: 1,
            employees: 1,
            manpower: 0.25,
          },
          {
            name: 'Check drug interactions',
            order: 2,
            employees: 1,
            items: 1,
            manpower: 0.5,
          },
        ],
      },
      {
        name: 'Medication Dispensing',
        order: 2,
        tasks: [
          {
            name: 'Prepare medications',
            order: 1,
            employees: 1,
            items: 2,
            manpower: 1,
          },
          {
            name: 'Package and label drugs',
            order: 2,
            employees: 1,
            items: 1,
            manpower: 0.5,
          },
        ],
      },
      {
        name: 'Patient Education',
        order: 3,
        tasks: [
          {
            name: 'Counsel on medication usage',
            order: 1,
            employees: 1,
            manpower: 0.75,
          },
          {
            name: 'Provide dosage instructions',
            order: 2,
            employees: 1,
            manpower: 0.25,
          },
        ],
      },
    ],
  },

  'Optical Store': {
    stageOrder: 4,
    substages: [
      {
        name: 'Frame Selection',
        order: 1,
        tasks: [
          {
            name: 'Display available frames',
            order: 1,
            employees: 1,
            items: 1,
            manpower: 0.5,
          },
          {
            name: 'Help customer select frame',
            order: 2,
            employees: 1,
            manpower: 0.75,
          },
        ],
      },
      {
        name: 'Lens Fitting',
        order: 2,
        tasks: [
          {
            name: 'Fit lenses to frame',
            order: 1,
            employees: 1,
            items: 2,
            manpower: 1,
          },
          {
            name: 'Quality inspection',
            order: 2,
            employees: 1,
            manpower: 0.5,
          },
        ],
      },
      {
        name: 'Final Delivery',
        order: 3,
        tasks: [
          {
            name: 'Final adjustment and fitting',
            order: 1,
            employees: 1,
            manpower: 0.5,
          },
          {
            name: 'Hand over to customer',
            order: 2,
            employees: 1,
            manpower: 0.25,
          },
        ],
      },
    ],
  },

  'Surgical Procedure': {
    stageOrder: 5,
    substages: [
      {
        name: 'Pre-Operative Preparation',
        order: 1,
        tasks: [
          {
            name: 'Pre-operative assessment',
            order: 1,
            employees: 2,
            items: 2,
            manpower: 1,
          },
          {
            name: 'Prepare operation theater',
            order: 2,
            employees: 3,
            items: 5,
            manpower: 1.5,
          },
        ],
      },
      {
        name: 'Surgical Procedure',
        order: 2,
        tasks: [
          {
            name: 'Perform surgery',
            order: 1,
            employees: 4,
            items: 10,
            manpower: 2,
          },
          {
            name: 'Document procedure details',
            order: 2,
            employees: 1,
            manpower: 0.5,
          },
        ],
      },
      {
        name: 'Post-Operative Care',
        order: 3,
        tasks: [
          {
            name: 'Immediate post-op monitoring',
            order: 1,
            employees: 2,
            items: 3,
            manpower: 1.5,
          },
          {
            name: 'Transfer to recovery ward',
            order: 2,
            employees: 2,
            manpower: 0.5,
          },
        ],
      },
    ],
  },

  'Follow-up': {
    stageOrder: 6,
    substages: [
      {
        name: 'Follow-up Consultation',
        order: 1,
        tasks: [
          {
            name: 'Check patient status',
            order: 1,
            employees: 1,
            items: 1,
            manpower: 0.5,
          },
          {
            name: 'Perform follow-up examination',
            order: 2,
            employees: 1,
            items: 2,
            manpower: 1,
          },
        ],
      },
      {
        name: 'Treatment Adjustment',
        order: 2,
        tasks: [
          {
            name: 'Assess treatment progress',
            order: 1,
            employees: 1,
            manpower: 0.5,
          },
          {
            name: 'Modify treatment if needed',
            order: 2,
            employees: 1,
            manpower: 0.75,
          },
        ],
      },
    ],
  },
};

export interface CreateOPDepartmentWorkflowRequest {
  patientId: string;
  opVisitId: string;
  departments: string[]; // Department names or IDs
  doctorName?: string;
  patientName?: string;
}

export interface CreateOPDepartmentWorkflowResponse {
  success: boolean;
  message?: string;
  data?: {
    processId: string;
    processName: string;
    stageCount: number;
    enrollmentId: string;
  };
  error?: string;
}

class OPDepartmentWorkflowService {
  /**
   * Create a dynamic workflow process based on selected departments
   * Each department becomes a stage with predefined substages and tasks
   */
  async createDepartmentWorkflow(
    request: CreateOPDepartmentWorkflowRequest
  ): Promise<CreateOPDepartmentWorkflowResponse> {
    try {
      // Validate inputs
      if (!request.patientId || !request.opVisitId || !request.departments || request.departments.length === 0) {
        return {
          success: false,
          error: 'Missing required fields: patientId, opVisitId, departments',
        };
      }

      // Verify patient exists
      const patient = await prisma.patient.findUnique({
        where: { id: request.patientId },
      });

      if (!patient) {
        return {
          success: false,
          error: 'Patient not found',
        };
      }

      // Create process named after patient and OP visit
      const processName = `OP Consultation - ${patient.firstName} ${patient.lastName}`;

      const process = await prisma.flowProcess.create({
        data: {
          name: processName,
          description: `Dynamic workflow for OP visit on ${new Date().toLocaleDateString()}. Departments: ${request.departments.join(', ')}`,
        },
      });

      // Sort departments by workflow order and create stages
      const sortedDepts = request.departments.sort((a, b) => {
        const orderA = DEPARTMENT_WORKFLOWS[a]?.stageOrder || 999;
        const orderB = DEPARTMENT_WORKFLOWS[b]?.stageOrder || 999;
        return orderA - orderB;
      });

      let stageOrder = 1;

      for (const deptName of sortedDepts) {
        const workflow = DEPARTMENT_WORKFLOWS[deptName];

        if (!workflow) {
          console.warn(`No workflow template for department: ${deptName}`);
          continue;
        }

        // Create stage for this department
        const stage = await prisma.flowStage.create({
          data: {
            processId: process.id,
            name: deptName,
            orderIndex: stageOrder++,
          },
        });

        // Create substages and tasks for this department
        for (const substageTemplate of workflow.substages) {
          const substage = await prisma.flowSubStage.create({
            data: {
              stageId: stage.id,
              name: substageTemplate.name,
              orderIndex: substageTemplate.order,
            },
          });

          // Create tasks for this substage
          for (const taskTemplate of substageTemplate.tasks) {
            await prisma.flowTask.create({
              data: {
                subStageId: substage.id,
                name: taskTemplate.name,
                orderIndex: taskTemplate.order,
                department: taskTemplate.department ? String(taskTemplate.department) : deptName,
                employees: taskTemplate.employees,
                items: taskTemplate.items,
                manpower: taskTemplate.manpower,
              },
            });
          }
        }
      }

      // Enroll patient in the created process
      const enrollment = await prisma.patientProcessFlow.create({
        data: {
          patientId: request.patientId,
          processId: process.id,
          status: 'active',
          currentStageId: process.id, // Will be updated to first stage ID
        },
      });

      // Get the first stage to set as current
      const firstStage = await prisma.flowStage.findFirst({
        where: { processId: process.id },
        orderBy: { orderIndex: 'asc' },
      });

      if (firstStage) {
        await prisma.patientProcessFlow.update({
          where: { id: enrollment.id },
          data: { currentStageId: firstStage.id },
        });
      }

      // Link to OP visit for tracking
      await prisma.oPVisit.update({
        where: { id: request.opVisitId },
        data: {
          // Add field if you want to track workflow in visits
          // workflowProcessId: process.id
        },
      });

      return {
        success: true,
        message: `Successfully created workflow with ${sortedDepts.length} department stages`,
        data: {
          processId: process.id,
          processName: process.name,
          stageCount: sortedDepts.length,
          enrollmentId: enrollment.id,
        },
      };
    } catch (error: any) {
      console.error('Error creating department workflow:', error);
      return {
        success: false,
        error: error.message || 'Failed to create department workflow',
      };
    }
  }

  /**
   * Get available departments that can be used for workflows
   */
  async getAvailableDepartments(): Promise<string[]> {
    return Object.keys(DEPARTMENT_WORKFLOWS).sort();
  }

  /**
   * Get workflow template for a specific department
   */
  getDepartmentWorkflowTemplate(departmentName: string): any {
    return DEPARTMENT_WORKFLOWS[departmentName] || null;
  }
}

export const opDepartmentWorkflowService = new OPDepartmentWorkflowService();
