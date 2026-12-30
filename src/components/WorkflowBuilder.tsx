import React, { useState, useRef, useEffect } from 'react';
import { 
  Plus, Trash2, Check, AlertCircle, GitBranch, ArrowRight, 
  Upload, CheckSquare, Settings, X, Edit, Play, ShieldAlert,
  ChevronRight, Circle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Workflow, WorkflowStage, WorkflowConnection, WorkflowCondition, 
  TaskStatus, Task, AppDocument, Ticket, TicketPriority 
} from '../types/task';
import { cn } from '../lib/utils';

interface WorkflowBuilderProps {
  workflows: Workflow[];
  setWorkflows: React.Dispatch<React.SetStateAction<Workflow[]>>;
  documents: AppDocument[];
  tasks: Task[];
}

const TASK_TYPES: Task['type'][] = ['Statutory', 'Internal', 'GST', 'Tax', 'Tally Entry', 'TDS', 'MCA/ROC', 'Payroll', 'Audit', 'Consulting'];
const STATUS_OPTIONS: TaskStatus[] = ['Pending', 'In Progress', 'Review', 'Completed'];

const SUGGESTED_WORKFLOW_TEMPLATES: Record<Task['type'], {
  stages: { name: string, status: TaskStatus, position: { x: number, y: number } }[];
  connections: { fromIndex: number, toIndex: number, conditions: any[] }[];
}> = {
  GST: {
    stages: [
      { name: 'Document Collection', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'ITC Reconciliation', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'GSTR Draft Review', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'Return Filed', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [{ id: 'cond-1', type: 'document_upload', docCategory: 'Digital', docNameKeyword: 'Purchase Register' }] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-2', type: 'ticket_resolved', ticketTitleKeyword: 'Reconcile' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  },
  Tax: {
    stages: [
      { name: 'Income Statements', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'ITR Computation', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'Partner Review', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'ITR Submitted', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [{ id: 'cond-1', type: 'document_upload', docCategory: 'Digital', docNameKeyword: '26AS' }] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-2', type: 'ticket_resolved', ticketTitleKeyword: 'Compute' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  },
  'Tally Entry': {
    stages: [
      { name: 'Voucher Collection', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'Data Entry', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'Ledger Audit', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'Books Closed', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [{ id: 'cond-1', type: 'document_upload', docCategory: 'Physical' }] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-2', type: 'ticket_resolved', ticketTitleKeyword: 'Tally' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  },
  Statutory: {
    stages: [
      { name: 'Audit Planning', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'Field Work', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'Audit Review', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'Report Signed', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [{ id: 'cond-1', type: 'document_upload', docCategory: 'Digital', docNameKeyword: 'Trial Balance' }] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-2', type: 'ticket_resolved', ticketTitleKeyword: 'Voucher' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  },
  Internal: {
    stages: [
      { name: 'Scope Define', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'Control Testing', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'Draft Report Review', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'Final Management Report', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-1', type: 'ticket_resolved', ticketTitleKeyword: 'Control' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  },
  TDS: {
    stages: [
      { name: 'Challan & Deduction Data', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'Conso File & PAN Validation', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'FVU Validation & Review', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'Quarterly Return Filed', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [{ id: 'cond-1', type: 'document_upload', docCategory: 'Digital', docNameKeyword: 'Challan' }] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-2', type: 'ticket_resolved', ticketTitleKeyword: 'PAN' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  },
  'MCA/ROC': {
    stages: [
      { name: 'Secretarial Audit & Resolutions', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'E-Form Draft & Attachments', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'Director Digital Signing', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'SRN Challan Filed', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [{ id: 'cond-1', type: 'document_upload', docCategory: 'Digital', docNameKeyword: 'Resolution' }] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-2', type: 'ticket_resolved', ticketTitleKeyword: 'Sign' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  },
  Payroll: {
    stages: [
      { name: 'Attendance & Pay Slips', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'PF / ESI & TDS Computations', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'Partner & Executive Review', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'Salaries Disbursed & Challans', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [{ id: 'cond-1', type: 'document_upload', docCategory: 'Digital' }] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-2', type: 'ticket_resolved', ticketTitleKeyword: 'Payroll' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  },
  Audit: {
    stages: [
      { name: 'Engagement Scoping & Letter', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'Audit Testing & Vouching', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'Draft Opinion & Review', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'Audit Report Issued', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [{ id: 'cond-1', type: 'document_upload', docCategory: 'Digital', docNameKeyword: 'Engagement' }] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-2', type: 'ticket_resolved', ticketTitleKeyword: 'Vouch' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  },
  Consulting: {
    stages: [
      { name: 'Client Mandate & Scoping', status: 'Pending', position: { x: 80, y: 150 } },
      { name: 'Advisory Analysis & Draft', status: 'In Progress', position: { x: 380, y: 150 } },
      { name: 'Partner Review', status: 'Review', position: { x: 680, y: 150 } },
      { name: 'Final Memorandum Delivered', status: 'Completed', position: { x: 980, y: 150 } }
    ],
    connections: [
      { fromIndex: 0, toIndex: 1, conditions: [] },
      { fromIndex: 1, toIndex: 2, conditions: [{ id: 'cond-1', type: 'ticket_resolved', ticketTitleKeyword: 'Review' }] },
      { fromIndex: 2, toIndex: 3, conditions: [{ id: 'cond-3', type: 'verification_completed' }] }
    ]
  }
};

const CARD_WIDTH = 220;
const CARD_HEIGHT = 100;

const getStatusColor = (status: TaskStatus) => {
  switch (status) {
    case 'Completed': return '#10b981'; // emerald-500
    case 'Review': return '#a855f7'; // purple-500
    case 'In Progress': return '#3b82f6'; // blue-500
    case 'Pending': return '#f59e0b'; // amber-500
    default: return '#cbd5e1';
  }
};

export default function WorkflowBuilder({ 
  workflows, 
  setWorkflows, 
  documents,
  tasks 
}: WorkflowBuilderProps) {
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [selectedConnection, setSelectedConnection] = useState<{ fromStageId: string; toStageId: string } | null>(null);
  
  // Creation States
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newWorkflowName, setNewWorkflowName] = useState('');
  const [newWorkflowTaskType, setNewWorkflowTaskType] = useState<Task['type']>('Statutory');
  const [autoGenerateTemplate, setAutoGenerateTemplate] = useState(true);

  // Node Dragging States
  const canvasRef = useRef<HTMLDivElement>(null);
  const [draggingNode, setDraggingNode] = useState<{ stageId: string; startX: number; startY: number; nodeX: number; nodeY: number } | null>(null);

  // Transition Editing / Creation mode
  const [isConnectingMode, setIsConnectingMode] = useState(false);
  const [connectionStartStageId, setConnectionStartStageId] = useState<string | null>(null);

  const currentWorkflow = workflows.find(w => w.id === selectedWorkflowId) || null;

  // Select first workflow by default
  useEffect(() => {
    if (!selectedWorkflowId && workflows.length > 0) {
      setSelectedWorkflowId(workflows[0].id);
    }
  }, [workflows, selectedWorkflowId]);

  // Handle Dragging
  const handleNodeMouseDown = (e: React.MouseEvent, stage: WorkflowStage) => {
    if (isConnectingMode) return; // Don't drag while connecting
    e.stopPropagation();
    setDraggingNode({
      stageId: stage.id,
      startX: e.clientX,
      startY: e.clientY,
      nodeX: stage.position.x,
      nodeY: stage.position.y
    });
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!draggingNode || !currentWorkflow) return;
    const deltaX = e.clientX - draggingNode.startX;
    const deltaY = e.clientY - draggingNode.startY;

    // Constrain to grid/bounds
    let nextX = Math.max(20, Math.min(1000, draggingNode.nodeX + deltaX));
    let nextY = Math.max(20, Math.min(600, draggingNode.nodeY + deltaY));

    // Simple grid snapping (10px)
    nextX = Math.round(nextX / 10) * 10;
    nextY = Math.round(nextY / 10) * 10;

    // Update state
    setWorkflows(prev => prev.map(w => {
      if (w.id !== currentWorkflow.id) return w;
      return {
        ...w,
        stages: w.stages.map(s => s.id === draggingNode.stageId ? { ...s, position: { x: nextX, y: nextY } } : s)
      };
    }));
  };

  const handleCanvasMouseUp = () => {
    setDraggingNode(null);
  };

  // Add a new stage
  const handleAddStage = () => {
    if (!currentWorkflow) return;
    const existingCount = currentWorkflow.stages.length;
    const nextStatus = STATUS_OPTIONS[Math.min(existingCount, STATUS_OPTIONS.length - 1)];
    const newStage: WorkflowStage = {
      id: `stage-${Date.now()}`,
      name: `Stage ${existingCount + 1}`,
      status: nextStatus,
      position: { x: 100 + (existingCount * 80) % 400, y: 150 + (existingCount * 40) % 200 }
    };

    setWorkflows(prev => prev.map(w => {
      if (w.id !== currentWorkflow.id) return w;
      return {
        ...w,
        stages: [...w.stages, newStage]
      };
    }));
    setSelectedStageId(newStage.id);
    setSelectedConnection(null);
  };

  // Delete a stage
  const handleDeleteStage = (stageId: string) => {
    if (!currentWorkflow) return;
    setWorkflows(prev => prev.map(w => {
      if (w.id !== currentWorkflow.id) return w;
      return {
        ...w,
        stages: w.stages.filter(s => s.id !== stageId),
        // Filter out connections involving this stage
        connections: w.connections.filter(c => c.fromStageId !== stageId && c.toStageId !== stageId)
      };
    }));
    if (selectedStageId === stageId) {
      setSelectedStageId(null);
    }
  };

  // Start Connection
  const handleStartConnection = (stageId: string) => {
    setIsConnectingMode(true);
    setConnectionStartStageId(stageId);
  };

  // Complete Connection
  const handleCompleteConnection = (targetStageId: string) => {
    if (!currentWorkflow || !connectionStartStageId) return;
    
    // Check if duplicate connection
    const exists = currentWorkflow.connections.some(
      c => c.fromStageId === connectionStartStageId && c.toStageId === targetStageId
    );

    if (connectionStartStageId !== targetStageId && !exists) {
      const newConnection: WorkflowConnection = {
        fromStageId: connectionStartStageId,
        toStageId: targetStageId,
        conditions: []
      };

      setWorkflows(prev => prev.map(w => {
        if (w.id !== currentWorkflow.id) return w;
        return {
          ...w,
          connections: [...w.connections, newConnection]
        };
      }));

      setSelectedConnection({ fromStageId: connectionStartStageId, toStageId: targetStageId });
      setSelectedStageId(null);
    }

    setIsConnectingMode(false);
    setConnectionStartStageId(null);
  };

  // Delete Connection
  const handleDeleteConnection = (fromId: string, toId: string) => {
    if (!currentWorkflow) return;
    setWorkflows(prev => prev.map(w => {
      if (w.id !== currentWorkflow.id) return w;
      return {
        ...w,
        connections: w.connections.filter(c => !(c.fromStageId === fromId && c.toStageId === toId))
      };
    }));
    if (selectedConnection?.fromStageId === fromId && selectedConnection?.toStageId === toId) {
      setSelectedConnection(null);
    }
  };

  // Update Stage settings
  const handleUpdateStage = (stageId: string, updates: Partial<WorkflowStage>) => {
    if (!currentWorkflow) return;
    setWorkflows(prev => prev.map(w => {
      if (w.id !== currentWorkflow.id) return w;
      return {
        ...w,
        stages: w.stages.map(s => s.id === stageId ? { ...s, ...updates } : s)
      };
    }));
  };

  // Add condition to selected connection
  const handleAddCondition = (type: 'document_upload' | 'ticket_resolved' | 'verification_completed') => {
    if (!currentWorkflow || !selectedConnection) return;

    let desc = 'Required Check';
    if (type === 'document_upload') desc = 'Upload digital document to Google Drive';
    else if (type === 'ticket_resolved') desc = 'Resolve associated sub-ticket';
    else if (type === 'verification_completed') desc = 'Complete task verification check';

    const newCond: WorkflowCondition = {
      id: `cond-${Date.now()}`,
      type,
      description: desc
    };

    setWorkflows(prev => prev.map(w => {
      if (w.id !== currentWorkflow.id) return w;
      return {
        ...w,
        connections: w.connections.map(c => {
          if (c.fromStageId === selectedConnection.fromStageId && c.toStageId === selectedConnection.toStageId) {
            return {
              ...c,
              conditions: [...c.conditions, newCond]
            };
          }
          return c;
        })
      };
    }));
  };

  // Update Condition details
  const handleUpdateCondition = (condId: string, updates: Partial<WorkflowCondition>) => {
    if (!currentWorkflow || !selectedConnection) return;
    setWorkflows(prev => prev.map(w => {
      if (w.id !== currentWorkflow.id) return w;
      return {
        ...w,
        connections: w.connections.map(c => {
          if (c.fromStageId === selectedConnection.fromStageId && c.toStageId === selectedConnection.toStageId) {
            return {
              ...c,
              conditions: c.conditions.map(cond => cond.id === condId ? { ...cond, ...updates } : cond)
            };
          }
          return c;
        })
      };
    }));
  };

  // Delete Condition
  const handleDeleteCondition = (condId: string) => {
    if (!currentWorkflow || !selectedConnection) return;
    setWorkflows(prev => prev.map(w => {
      if (w.id !== currentWorkflow.id) return w;
      return {
        ...w,
        connections: w.connections.map(c => {
          if (c.fromStageId === selectedConnection.fromStageId && c.toStageId === selectedConnection.toStageId) {
            return {
              ...c,
              conditions: c.conditions.filter(cond => cond.id !== condId)
            };
          }
          return c;
        })
      };
    }));
  };

  // Toggle Workflow active status
  const handleToggleActive = (workflowId: string, currentActive: boolean) => {
    const target = workflows.find(w => w.id === workflowId);
    if (!target) return;

    setWorkflows(prev => prev.map(w => {
      // If we are activating this, deactivate all others of the same task type
      if (!currentActive && w.associatedTaskType === target.associatedTaskType) {
        return { ...w, isActive: w.id === workflowId };
      }
      if (w.id === workflowId) {
        return { ...w, isActive: !currentActive };
      }
      return w;
    }));
  };

  // Create new workflow
  const handleCreateWorkflow = () => {
    if (!newWorkflowName.trim()) return;

    let stages: Workflow['stages'] = [];
    let connections: Workflow['connections'] = [];

    const template = SUGGESTED_WORKFLOW_TEMPLATES[newWorkflowTaskType];
    if (autoGenerateTemplate && template) {
      const stageIds = template.stages.map((_, idx) => `stage-${idx}-${Date.now()}`);
      stages = template.stages.map((s, idx) => ({
        id: stageIds[idx],
        name: s.name,
        status: s.status,
        position: { ...s.position }
      }));

      connections = template.connections.map((c, idx) => ({
        fromStageId: stageIds[c.fromIndex],
        toStageId: stageIds[c.toIndex],
        conditions: c.conditions.map((cond: any) => ({
          ...cond,
          id: `cond-${idx}-${Date.now()}`
        }))
      }));
    } else {
      stages = [
        { id: `stage-init-${Date.now()}`, name: 'Initiation', status: 'Pending', position: { x: 80, y: 150 } },
        { id: `stage-progress-${Date.now()}`, name: 'Field Work', status: 'In Progress', position: { x: 380, y: 150 } }
      ];
    }

    const newWorkflow: Workflow = {
      id: `workflow-${Date.now()}`,
      name: newWorkflowName,
      associatedTaskType: newWorkflowTaskType,
      stages,
      connections,
      isActive: false
    };

    setWorkflows(prev => [...prev, newWorkflow]);
    setSelectedWorkflowId(newWorkflow.id);
    setNewWorkflowName('');
    setIsCreateModalOpen(false);
  };

  // Delete workflow
  const handleDeleteWorkflow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this workflow?")) {
      setWorkflows(prev => prev.filter(w => w.id !== id));
      if (selectedWorkflowId === id) {
        setSelectedWorkflowId(null);
        setSelectedStageId(null);
        setSelectedConnection(null);
      }
    }
  };

  const getStageCenter = (stageId: string) => {
    const stage = currentWorkflow?.stages.find(s => s.id === stageId);
    if (!stage) return { x: 0, y: 0 };
    return {
      x: stage.position.x + CARD_WIDTH / 2,
      y: stage.position.y + CARD_HEIGHT / 2
    };
  };

  return (
    <div className="flex flex-col h-full bg-[#fafbfe]">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-6 border-b border-[#e2e8f0] bg-white">
        <div>
          <h1 className="text-2xl font-black text-[#1a3258] tracking-tight flex items-center gap-2">
            <GitBranch className="w-7 h-7 text-[#ffd133]" />
            Workflow Pipelines & Automation
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Build custom validation checks and transition conditions for specialized engagements.
          </p>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center gap-2 bg-[#185cac] hover:bg-[#124b8f] text-white px-4 py-2 rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition-all"
        >
          <Plus className="w-4 h-4" /> Create Workflow
        </button>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Side: Workflows List */}
        <div className="w-full lg:w-80 border-r border-[#e2e8f0] bg-white flex flex-col shrink-0">
          <div className="p-4 border-b border-[#e2e8f0]">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Active Pipelines</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {workflows.map((wf) => {
              const isSelected = wf.id === selectedWorkflowId;
              return (
                <div
                  key={wf.id}
                  onClick={() => {
                    setSelectedWorkflowId(wf.id);
                    setSelectedStageId(null);
                    setSelectedConnection(null);
                  }}
                  className={cn(
                    "p-4 rounded-xl border transition-all cursor-pointer group flex flex-col justify-between gap-3",
                    isSelected 
                      ? "border-[#185cac] bg-[#185cac]/5 shadow-sm" 
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  )}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm group-hover:text-[#185cac] transition-colors">{wf.name}</h3>
                      <span className="inline-block mt-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {wf.associatedTaskType}
                      </span>
                    </div>
                    <button
                      onClick={(e) => handleDeleteWorkflow(wf.id, e)}
                      className="text-slate-400 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="flex justify-between items-center border-t border-slate-100 pt-3 mt-1">
                    <span className="text-xs text-slate-500 font-medium">
                      {wf.stages.length} Stages • {wf.connections.length} Transitions
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleActive(wf.id, wf.isActive);
                      }}
                      className={cn(
                        "text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-lg transition-all",
                        wf.isActive 
                          ? "bg-emerald-100 text-emerald-700 border border-emerald-200" 
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200"
                      )}
                    >
                      {wf.isActive ? 'Active' : 'Draft'}
                    </button>
                  </div>
                </div>
              );
            })}
            {workflows.length === 0 && (
              <div className="text-center py-12">
                <GitBranch className="w-12 h-12 text-slate-300 mx-auto stroke-1" />
                <p className="text-sm text-slate-400 mt-2 font-medium">No custom workflows defined.</p>
                <p className="text-xs text-slate-400 mt-1">Click Create Workflow to begin.</p>
              </div>
            )}
          </div>
        </div>

        {/* Center: Canvas & Right Config Panel */}
        {currentWorkflow ? (
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
            
            {/* Canvas */}
            <div 
              className="flex-1 relative overflow-auto bg-[#f8fafc] h-full"
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              ref={canvasRef}
              style={{
                backgroundImage: 'radial-gradient(#e2e8f0 1.5px, transparent 1.5px)',
                backgroundSize: '20px 20px',
                minWidth: '900px',
                minHeight: '700px'
              }}
            >
              {/* Canvas controls */}
              <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
                <button
                  onClick={handleAddStage}
                  className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-[#185cac] px-3.5 py-2 rounded-xl text-xs font-bold border border-[#e2e8f0] shadow-sm transition-all"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Stage
                </button>
                <button
                  onClick={() => setIsConnectingMode(!isConnectingMode)}
                  className={cn(
                    "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border shadow-sm transition-all",
                    isConnectingMode
                      ? "bg-amber-500 border-amber-600 text-white"
                      : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200"
                  )}
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  {isConnectingMode ? "Connecting Mode Active" : "New Transition Path"}
                </button>
                {isConnectingMode && (
                  <span className="text-xs font-semibold bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-200 flex items-center gap-1.5 animate-pulse">
                    <Circle className="w-2.5 h-2.5 fill-amber-500 stroke-none" />
                    Click source stage card, then target stage card to link
                  </span>
                )}
              </div>

              {/* Draw connection lines */}
              <svg className="absolute inset-0 pointer-events-none w-full h-full" style={{ minWidth: '1000px', minHeight: '800px' }}>
                <style>
                  {`
                    @keyframes flow-selected {
                      to {
                        stroke-dashoffset: -20;
                      }
                    }
                    .flow-path-selected {
                      stroke-dasharray: 6, 6;
                      animation: flow-selected 1s linear infinite;
                    }
                  `}
                </style>
                <defs>
                  {currentWorkflow.connections.map((conn) => {
                    const fromNode = currentWorkflow.stages.find(s => s.id === conn.fromStageId);
                    const toNode = currentWorkflow.stages.find(s => s.id === conn.toStageId);
                    if (!fromNode || !toNode) return null;
                    const gradientId = `grad-${conn.fromStageId}-${conn.toStageId}`;
                    const startColor = getStatusColor(fromNode.status);
                    const endColor = getStatusColor(toNode.status);
                    return (
                      <linearGradient id={gradientId} key={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor={startColor} stopOpacity={0.7} />
                        <stop offset="100%" stopColor={endColor} stopOpacity={0.7} />
                      </linearGradient>
                    );
                  })}
                  {/* Selected gradient */}
                  <linearGradient id="grad-selected" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#185cac" />
                    <stop offset="100%" stopColor="#1e40af" />
                  </linearGradient>
                </defs>

                {currentWorkflow.connections.map((conn, index) => {
                  const fromNode = currentWorkflow.stages.find(s => s.id === conn.fromStageId);
                  const toNode = currentWorkflow.stages.find(s => s.id === conn.toStageId);
                  if (!fromNode || !toNode) return null;

                  const fromCenter = getStageCenter(fromNode.id);
                  const toCenter = getStageCenter(toNode.id);

                  // Calculate boundaries to connect from right edge to left edge
                  const startX = fromCenter.x + CARD_WIDTH / 2;
                  const startY = fromCenter.y;
                  const endX = toCenter.x - CARD_WIDTH / 2;
                  const endY = toCenter.y;

                  const isSelected = selectedConnection?.fromStageId === conn.fromStageId && 
                                     selectedConnection?.toStageId === conn.toStageId;

                  // Clamped controlOffset for smoother Bezier curves
                  const controlOffset = Math.max(100, Math.abs(endX - startX) / 2);
                  const pathD = `M ${startX} ${startY} C ${startX + controlOffset} ${startY}, ${endX - controlOffset} ${endY}, ${endX} ${endY}`;
                  const gradientId = `grad-${conn.fromStageId}-${conn.toStageId}`;

                  return (
                    <g key={index} className="pointer-events-auto">
                      {/* Invisible wider interactive line for easier click detection */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={15}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedConnection({ fromStageId: conn.fromStageId, toStageId: conn.toStageId });
                          setSelectedStageId(null);
                        }}
                      />
                      {/* Visible connection path */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke={isSelected ? "url(#grad-selected)" : `url(#${gradientId})`}
                        strokeWidth={isSelected ? 4 : 2}
                        className={cn(
                          "cursor-pointer transition-all duration-300 hover:stroke-width-[3px]",
                          isSelected ? "flow-path-selected" : "hover:stroke-opacity-100"
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedConnection({ fromStageId: conn.fromStageId, toStageId: conn.toStageId });
                          setSelectedStageId(null);
                        }}
                      />
                      {/* Interaction dot in the center of connection curve */}
                      <foreignObject
                        x={(startX + endX) / 2 - 14}
                        y={(startY + endY) / 2 - 14}
                        width="28"
                        height="28"
                      >
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedConnection({ fromStageId: conn.fromStageId, toStageId: conn.toStageId });
                            setSelectedStageId(null);
                          }}
                          className={cn(
                            "w-7 h-7 rounded-full shadow-md border flex items-center justify-center transition-all cursor-pointer",
                            isSelected 
                              ? "bg-[#185cac] border-[#185cac] text-white" 
                              : "bg-white border-slate-200 text-slate-500 hover:border-[#185cac] hover:text-[#185cac]"
                          )}
                          title="Click to edit conditions"
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                      </foreignObject>
                    </g>
                  );
                })}
              </svg>

              {/* Render Stage Cards */}
              {currentWorkflow.stages.map((stage) => {
                const isSelected = selectedStageId === stage.id;
                const isSource = connectionStartStageId === stage.id;
                
                return (
                  <div
                    key={stage.id}
                    className="absolute"
                    style={{
                      left: `${stage.position.x}px`,
                      top: `${stage.position.y}px`,
                      width: `${CARD_WIDTH}px`,
                      height: `${CARD_HEIGHT}px`,
                      zIndex: draggingNode?.stageId === stage.id ? 20 : 10
                    }}
                  >
                    <div
                      onMouseDown={(e) => handleNodeMouseDown(e, stage)}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isConnectingMode && connectionStartStageId && !isSource) {
                          handleCompleteConnection(stage.id);
                        } else {
                          setSelectedStageId(stage.id);
                          setSelectedConnection(null);
                        }
                      }}
                      className={cn(
                        "w-full h-full rounded-xl bg-white border p-3.5 flex flex-col justify-between shadow-sm cursor-grab active:cursor-grabbing hover:shadow-md transition-all group relative",
                        isSelected && "border-[#185cac] ring-2 ring-[#185cac]/10",
                        isSource && "border-amber-500 ring-2 ring-amber-500/10",
                        isConnectingMode && !isSource && "hover:border-emerald-500 hover:ring-2 hover:ring-emerald-500/10 cursor-pointer"
                      )}
                    >
                      {/* Drag Handle Top Bar */}
                      <div className="flex justify-between items-start">
                        <div className="flex-1 min-w-0 pr-2">
                          <h4 className="font-bold text-slate-800 text-sm truncate">{stage.name}</h4>
                          <span className={cn(
                            "inline-block text-[9px] font-extrabold px-1.5 py-0.5 rounded mt-1 uppercase tracking-wider",
                            stage.status === 'Completed' ? "bg-emerald-50 text-emerald-700" :
                            stage.status === 'Review' ? "bg-purple-50 text-purple-700" :
                            stage.status === 'In Progress' ? "bg-blue-50 text-blue-700" :
                            "bg-amber-50 text-amber-700"
                          )}>
                            {stage.status}
                          </span>
                        </div>
                        
                        {/* Quick action controls */}
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          {!isConnectingMode && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartConnection(stage.id);
                              }}
                              className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-[#185cac]"
                              title="Connect to other stage"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteStage(stage.id);
                            }}
                            className="p-1 hover:bg-red-50 rounded text-slate-400 hover:text-red-500"
                            title="Delete stage"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Connection node visuals for hover modes */}
                      {isConnectingMode && (
                        <div className="absolute inset-0 bg-transparent flex items-center justify-center">
                          {isSource ? (
                            <span className="text-[10px] font-bold bg-amber-500 text-white px-2 py-0.5 rounded shadow">
                              Source stage
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold bg-emerald-500 text-white px-2 py-0.5 rounded shadow scale-90 group-hover:scale-100 transition-transform">
                              Click to link
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Config Panel (Drawer) */}
            <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-[#e2e8f0] bg-white flex flex-col shrink-0 overflow-y-auto relative">
              <AnimatePresence mode="wait">
                {selectedStageId ? (() => {
                  const stage = currentWorkflow.stages.find(s => s.id === selectedStageId);
                  if (!stage) return null;

                  return (
                    <motion.div
                      key={`stage-${stage.id}`}
                      initial={{ opacity: 0, x: 15 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -15 }}
                      transition={{ duration: 0.15 }}
                      className="p-6 space-y-6 flex flex-col"
                    >
                      <div className="flex justify-between items-center">
                        <h3 className="font-extrabold text-[#1a3258] text-base flex items-center gap-1.5">
                          <Settings className="w-4 h-4 text-[#ffd133]" />
                          Stage Properties
                        </h3>
                        <button onClick={() => setSelectedStageId(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Stage Title</label>
                          <input
                            type="text"
                            value={stage.name}
                            onChange={(e) => handleUpdateStage(stage.id, { name: e.target.value })}
                            className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#185cac]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Standard Status Mapped</label>
                          <select
                            value={stage.status}
                            onChange={(e) => handleUpdateStage(stage.id, { status: e.target.value as TaskStatus })}
                            className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#185cac] bg-white"
                          >
                            {STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>{status}</option>
                            ))}
                          </select>
                          <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                            This defines how task actions map to this pipeline step.
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-5">
                        <button
                          onClick={() => handleDeleteStage(stage.id)}
                          className="w-full flex items-center justify-center gap-2 border border-red-200 hover:border-red-300 bg-red-50/50 hover:bg-red-50 text-red-600 py-2.5 rounded-xl text-xs font-bold transition-all"
                        >
                          <Trash2 className="w-4 h-4" /> Delete Stage Node
                        </button>
                      </div>
                    </motion.div>
                  );
                })() : selectedConnection ? (() => {
                  const conn = currentWorkflow.connections.find(
                    c => c.fromStageId === selectedConnection.fromStageId && c.toStageId === selectedConnection.toStageId
                  );
                  if (!conn) return null;

                  const fromStage = currentWorkflow.stages.find(s => s.id === conn.fromStageId);
                  const toStage = currentWorkflow.stages.find(s => s.id === conn.toStageId);

                  return (
                    <motion.div
                      key={`connection-${conn.fromStageId}-${conn.toStageId}`}
                      initial={{ opacity: 0, x: 15 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -15 }}
                      transition={{ duration: 0.15 }}
                      className="p-6 space-y-6 flex flex-col"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <h3 className="font-extrabold text-[#1a3258] text-base">Transition Path</h3>
                          <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">Rules & Validation</p>
                        </div>
                        <button onClick={() => setSelectedConnection(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {fromStage && toStage && (
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 flex items-center justify-center gap-2">
                          <span className="text-xs font-black text-slate-700 truncate max-w-[90px]">{fromStage.name}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="text-xs font-black text-slate-700 truncate max-w-[90px]">{toStage.name}</span>
                        </div>
                      )}

                      {/* Conditions Checklist */}
                      <div className="space-y-4">
                        <div className="flex justify-between items-center">
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Required Checklist Rules</label>
                        </div>

                        <div className="space-y-3">
                          {conn.conditions.map((cond) => (
                            <div key={cond.id} className="border border-slate-100 rounded-xl p-3.5 bg-white shadow-sm relative group/cond">
                              <div className="flex justify-between items-start">
                                <span className={cn(
                                  "inline-block text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded mb-2",
                                  cond.type === 'document_upload' ? "bg-emerald-50 text-emerald-700" :
                                  cond.type === 'ticket_resolved' ? "bg-blue-50 text-blue-700" :
                                  "bg-purple-50 text-purple-700"
                                )}>
                                  {cond.type === 'document_upload' ? 'Upload Sync' : 
                                   cond.type === 'ticket_resolved' ? 'Ticket Match' : 'Checker Review'}
                                </span>
                                <button
                                  onClick={() => handleDeleteCondition(cond.id)}
                                  className="text-slate-400 hover:text-red-500 p-0.5 opacity-0 group-hover/cond:opacity-100 transition-opacity"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Condition fields based on type */}
                              {cond.type === 'document_upload' && (
                                <div className="space-y-2 text-xs">
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-400">Doc Category</label>
                                    <select
                                      value={cond.docCategory || 'Other'}
                                      onChange={(e) => handleUpdateCondition(cond.id, { docCategory: e.target.value as any })}
                                      className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 mt-1 font-semibold bg-white"
                                    >
                                      <option value="GST">GST</option>
                                      <option value="Tax">Tax</option>
                                      <option value="Tally Entry">Tally Entry</option>
                                      <option value="Firm Document">Firm Document</option>
                                      <option value="Other">Other</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-400">Filename Keyword (Optional)</label>
                                    <input
                                      type="text"
                                      placeholder="e.g. Audit_Checklist"
                                      value={cond.docNameKeyword || ''}
                                      onChange={(e) => handleUpdateCondition(cond.id, { 
                                        docNameKeyword: e.target.value,
                                        description: `Upload a ${cond.docCategory || 'Digital'} document with name containing "${e.target.value}" and sync to Google Drive`
                                      })}
                                      className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 mt-1 font-semibold"
                                    />
                                  </div>
                                </div>
                              )}

                              {cond.type === 'ticket_resolved' && (
                                <div className="text-xs">
                                  <label className="text-[10px] font-bold text-slate-400">Sub-Ticket Title Keyword</label>
                                  <input
                                    type="text"
                                    placeholder="e.g. Initial compliance"
                                    value={cond.ticketTitleKeyword || ''}
                                    onChange={(e) => handleUpdateCondition(cond.id, { 
                                      ticketTitleKeyword: e.target.value,
                                      description: `Resolve sub-ticket with title containing "${e.target.value}"`
                                    })}
                                    className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 mt-1 font-semibold"
                                  />
                                </div>
                              )}

                              {cond.type === 'verification_completed' && (
                                <p className="text-xs text-slate-500 italic mt-1 font-semibold leading-relaxed">
                                  Automatically locks status transition until the task verification is completed.
                                </p>
                              )}
                            </div>
                          ))}

                          {conn.conditions.length === 0 && (
                            <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl">
                              <ShieldAlert className="w-7 h-7 text-amber-500/80 mx-auto stroke-1" />
                              <p className="text-xs text-slate-400 font-semibold mt-1">No conditions applied yet.</p>
                              <p className="text-[10px] text-slate-400">Transitions will occur automatically.</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Condition Actions */}
                      <div className="border-t border-slate-100 pt-4 space-y-2">
                        <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">Attach Constraint</span>
                        <div className="grid grid-cols-1 gap-2">
                          <button
                            onClick={() => handleAddCondition('document_upload')}
                            className="flex items-center justify-start gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left"
                          >
                            <Upload className="w-3.5 h-3.5 text-[#185cac] shrink-0" /> Requires Google Drive Sync File
                          </button>
                          <button
                            onClick={() => handleAddCondition('ticket_resolved')}
                            className="flex items-center justify-start gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left"
                          >
                            <CheckSquare className="w-3.5 h-3.5 text-blue-500 shrink-0" /> Requires Sub-Ticket Resolved
                          </button>
                          <button
                            onClick={() => handleAddCondition('verification_completed')}
                            className="flex items-center justify-start gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left"
                          >
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> Requires Verification Complete
                          </button>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-5">
                        <button
                          onClick={() => handleDeleteConnection(conn.fromStageId, conn.toStageId)}
                          className="w-full flex items-center justify-center gap-2 border border-red-200 hover:border-red-300 bg-red-50/50 hover:bg-red-50 text-red-600 py-2.5 rounded-xl text-xs font-bold transition-all"
                        >
                          <Trash2 className="w-4 h-4" /> Delete Transition Path
                        </button>
                      </div>
                    </motion.div>
                  );
                })() : (
                  <motion.div
                    key="none-selected"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="p-6 text-center text-slate-400 space-y-4 my-auto flex flex-col justify-center items-center h-full"
                  >
                    <GitBranch className="w-12 h-12 text-slate-200 mx-auto stroke-1" />
                    <div>
                      <h4 className="font-extrabold text-slate-500 text-xs uppercase tracking-wider">Properties Panel</h4>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        Select a stage card or click a transition circle in the canvas to define parameters and constraints.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center bg-slate-50 p-6">
            <div className="text-center max-w-md">
              <GitBranch className="w-16 h-16 text-slate-300 mx-auto stroke-1" />
              <h2 className="text-lg font-black text-[#1a3258] mt-4">Select or Create a Pipeline</h2>
              <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                Choose a workflow pipeline from the left panel to edit its canvas, or create a new one to automate specific task audits.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Creation Modal */}
      <AnimatePresence>
        {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 mx-4"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-black text-[#1a3258] flex items-center gap-2">
                  <GitBranch className="w-5 h-5 text-[#ffd133]" /> Create Custom Workflow
                </h3>
                <button
                  onClick={() => setIsCreateModalOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Workflow Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Statutory Audit Pipeline"
                    value={newWorkflowName}
                    onChange={(e) => setNewWorkflowName(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#185cac]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Associated Task Type</label>
                  <select
                    value={newWorkflowTaskType}
                    onChange={(e) => setNewWorkflowTaskType(e.target.value as Task['type'])}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#185cac] bg-white"
                  >
                    {TASK_TYPES.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-2 text-left">
                  <input
                    type="checkbox"
                    id="autoGenerateTemplate"
                    checked={autoGenerateTemplate}
                    onChange={(e) => setAutoGenerateTemplate(e.target.checked)}
                    className="w-4 h-4 rounded text-[#185cac] border-slate-300 focus:ring-[#185cac] cursor-pointer"
                  />
                  <label htmlFor="autoGenerateTemplate" className="text-xs font-semibold text-slate-700 select-none cursor-pointer">
                    Auto-generate suggested workflow template (recommended)
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-8">
                <button
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-500 font-bold hover:bg-slate-50 text-sm transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateWorkflow}
                  className="px-5 py-2 bg-[#185cac] text-white rounded-xl font-bold hover:bg-[#124b8f] text-sm transition-all shadow-md"
                >
                  Create
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
