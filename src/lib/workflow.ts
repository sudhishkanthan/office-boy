import type { Task, TaskStatus, Workflow, AppDocument, WorkflowCondition } from '../types/task';

export const statusProgress = (status: TaskStatus) =>
  ({Pending:0,'In Progress':25,Review:75,Completed:100})[status];

export interface TransitionValidationResult {
  allowed: boolean;
  unmetConditions: string[];
}

/**
 * Validates whether a task can transition to a new status based on defined custom workflows.
 */
export function validateWorkflowTransition(
  task: Task,
  newStatus: TaskStatus,
  workflows: Workflow[],
  documents: AppDocument[]
): TransitionValidationResult {
  // 1. Find active workflow associated with this task's type
  const activeWorkflow = workflows.find(w => w.associatedTaskType === task.type && w.isActive);
  if (!activeWorkflow) {
    return { allowed: true, unmetConditions: [] };
  }

  // 2. Map current task status to workflow stages
  const currentStage = activeWorkflow.stages.find(s => s.status === task.status);
  const targetStage = activeWorkflow.stages.find(s => s.status === newStatus);

  if (!currentStage || !targetStage) {
    return { allowed:false, unmetConditions:['The active workflow does not include this status.'] };
  }

  // If they are moving to the same status, allow it
  if (currentStage.id === targetStage.id) {
    return { allowed: true, unmetConditions: [] };
  }

  // 3. Find connection between these stages
  // Note: Check direct connection. If jumping stages, we validate that direct connection exists.
  const connection = activeWorkflow.connections.find(
    c => c.fromStageId === currentStage.id && c.toStageId === targetStage.id
  );

  // If there is no defined transition connection, we can alert that stages must follow the workflow sequence
  if (!connection) {
    // If target stage is before current stage (e.g., moving back from Review to In Progress), allow it without restrictions
    const currentIdx = activeWorkflow.stages.findIndex(s => s.id === currentStage.id);
    const targetIdx = activeWorkflow.stages.findIndex(s => s.id === targetStage.id);
    if (targetIdx < currentIdx) {
      return { allowed: true, unmetConditions: [] };
    }

    return { 
      allowed: false, 
      unmetConditions: [`No direct transition path defined from "${currentStage.name}" to "${targetStage.name}". Please follow the sequential workflow.`]
    };
  }

  // 4. Evaluate connection conditions
  const unmetConditions: string[] = [];

  for (const condition of connection.conditions) {
    if (condition.type === 'document_upload') {
      const matchingDocs = documents.filter(doc => {
        // Must be linked to this task
        if (doc.linkedTaskId !== task.id) return false;
        // Check category
        if (condition.docCategory && doc.category !== condition.docCategory) return false;
        // Check file name keyword
        if (condition.docNameKeyword && !doc.name.toLowerCase().includes(condition.docNameKeyword.toLowerCase())) return false;
        // Check Google Drive sync
        return doc.googleDriveSyncStatus === 'synced';
      });

      if (matchingDocs.length === 0) {
        let reqDesc = `Upload a ${condition.docCategory || 'Digital'} document`;
        if (condition.docNameKeyword) reqDesc += ` with name containing "${condition.docNameKeyword}"`;
        reqDesc += ` and sync it to Google Drive.`;
        unmetConditions.push(reqDesc);
      }
    }

    else if (condition.type === 'ticket_resolved') {
      const taskTickets = task.tickets || [];
      const matchingTickets = taskTickets.filter(t => {
        if (condition.ticketTitleKeyword && !t.title.toLowerCase().includes(condition.ticketTitleKeyword.toLowerCase())) return false;
        return t.status === 'Resolved';
      });

      const totalMatchingTickets = taskTickets.filter(t => 
        !condition.ticketTitleKeyword || t.title.toLowerCase().includes(condition.ticketTitleKeyword.toLowerCase())
      );

      if (matchingTickets.length === 0 || matchingTickets.length < totalMatchingTickets.length) {
        let reqDesc = `Resolve the issue`;
        if (condition.ticketTitleKeyword) reqDesc += ` containing "${condition.ticketTitleKeyword}"`;
        reqDesc += `.`;
        unmetConditions.push(reqDesc);
      }
    }

    else if (condition.type === 'verification_completed') {
      if (task.verificationStatus !== 'Completed') {
        unmetConditions.push(`Task verification must be marked as Completed.`);
      }
    }
  }

  return {
    allowed: unmetConditions.length === 0,
    unmetConditions
  };
}
