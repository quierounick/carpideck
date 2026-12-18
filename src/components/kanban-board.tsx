"use client";

import React, { useState, useMemo, useTransition, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Edit, Save, X, Clock, User } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export interface Step {
  id: string;
  name: string;
  order: number;
  status: "PENDIENTE" | "EN_PROGRESO" | "COMPLETADO" | "BLOQUEADO";
  estimatedHours?: number;
  hoursWorked?: number;
  plannedDate?: Date;
  projectId?: string;
  projectName?: string;
}

export interface ColumnConfig {
  id: string;
  title: string;
  status: Step["status"];
}

interface TableColumn {
  label: string;
  width: string | number;
  align?: "left" | "center" | "right";
}

interface KanbanBoardProps {
  columns: ColumnConfig[];
  steps: Step[];
  projectId: string;
  projectName?: string;
  onStepChange?: (stepId: string, newStatus: Step["status"], estimatedHours?: number, hoursWorked?: number) => void;
}

const STEP_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  PENDIENTE: { label: "Pendiente", color: "bg-gray-100 text-gray-700" },
  EN_PROGRESO: { label: "En progreso", color: "bg-blue-100 text-blue-700" },
  COMPLETADO: { label: "Completado", color: "bg-green-100 text-green-700" },
  BLOQUEADO: { label: "Bloqueado", color: "bg-red-100 text-red-700" },
};

export function KanbanBoard({ columns, steps, projectId, onStepChange }: KanbanBoardProps) {
  const [isPending, startTransition] = useTransition();
  const [editingStep, setEditingStep] = useState<Step | null>(null);
  const [editedStep, setEditedStep] = useState({ status: "PENDIENTE", estimatedHours: "", hoursWorked: "" });

  // Cargar datos del step al abrir diálogo
  React.useEffect(() => {
    if (editingStep) {
      setEditedStep({
        status: editingStep.status,
        estimatedHours: String(editingStep.estimatedHours || ""),
        hoursWorked: String(editingStep.hoursWorked || ""),
      });
    }
  }, [editingStep]);

  const stepsByStatus = React.useMemo(() => {
    const grouped: Record<string, Step[]> = {};
    columns.forEach((col) => {
      grouped[col.id] = steps
        .filter((s) => s.status === col.status)
        .sort((a, b) => a.order - b.order);
    });
    return grouped;
  }, [steps, columns]);

  const handleStatusChange = async (stepId: string, newStatus: Step["status"]) => {
    startTransition(async () => {
      try {
        await fetch(`/api/projects/workflow-steps/${stepId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });
        // Optimistic update local
        onStepChange?.(stepId, newStatus);
        setEditingStep(null);
      } catch (error) {
        console.error("Error actualizando estado:", error);
      }
    });
  };

  const handleHoursUpdate = async () => {
    if (!editingStep) return;
    const hours = parseFloat(editedStep.hoursWorked) || 0;
    if (hours <= 0) {
      toast({ title: "Error", description: "Las horas deben ser mayor a 0", variant: "destructive" });
      return;
    }
    startTransition(async () => {
      try {
        await fetch(`/api/projects/${projectId}/work-entries`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            stepId: editingStep.id,
            hours: parseFloat(editedStep.hoursWorked) || 0,
            type: "TALLER",
          }),
        });
        // Actualizar estado local inmediatamente
        onStepChange?.(editingStep.id, editedStep.status as Step["status"], parseFloat(editedStep.estimatedHours) || 0, parseFloat(editedStep.hoursWorked) || 0);
        setEditingStep(null);
      } catch (error) {
        console.error("Error registrando horas:", error);
      }
    });
  };

  const getTotalHours = () => {
    return steps.reduce((sum, s) => sum + (s.hoursWorked || 0), 0);
  };

  const getEstimatedHours = () => {
    return steps.reduce((sum, s) => sum + (s.estimatedHours || 0), 0);
  };

  const progress = getEstimatedHours() > 0 ? (getTotalHours() / getEstimatedHours()) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Resumen del proyecto */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-muted rounded-lg">
        <div>
          <div className="text-sm text-muted-foreground">Horas estimadas</div>
          <div className="font-medium">{getEstimatedHours()}h</div>
        </div>
        <div>
          <div className="text-sm text-muted-foreground">Horas trabajadas</div>
          <div className="font-medium">{getTotalHours()}h</div>
        </div>
        <div>
          <div className="text-sm text-muted-foreground">Progreso</div>
          <div className="flex items-center gap-2">
            <Progress value={progress} className="w-24 h-2" />
            <span className="text-sm font-medium">{Math.round(progress)}%</span>
          </div>
        </div>
      </div>

      {/* Kanban Columns */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {columns.map((column) => (
          <div key={column.id} className="space-y-3">
            <h3 className="font-medium text-center">{column.title}</h3>
            <div className="space-y-2">
              {stepsByStatus[column.id]?.length ? (
                stepsByStatus[column.id].map((step) => (
                  <StepCard
                    key={step.id}
                    step={step}
                    onEdit={() => setEditingStep(step)}
                    statusConfig={STEP_STATUS_CONFIG}
                  />
                ))
              ) : (
                <div className="text-xs text-muted-foreground text-center py-4">
                  Sin fases
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Dialog de edición */}
      <Dialog open={!!editingStep} onOpenChange={() => setEditingStep(null)}>
        <DialogContent aria-label="Editar fase del proyecto">
          <DialogHeader>
            <DialogTitle>{editingStep?.name}</DialogTitle>
          </DialogHeader>
          {editingStep && (
            <div className="space-y-4">
              <div>
                <Label>Estado</Label>
                <Select
                  value={editedStep.status}
                  onValueChange={(v) => setEditedStep({ ...editedStep, status: v as Step["status"] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STEP_STATUS_CONFIG).map(([value, config]) => (
                      <SelectItem key={value} value={value}>
                        {config.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Horas estimadas</Label>
                <Input
                  type="number"
                  value={editedStep.estimatedHours}
                  onChange={(e) => setEditedStep({ ...editedStep, estimatedHours: e.target.value })}
                  placeholder="0"
                />
              </div>

              <div>
                <Label>Horas trabajadas</Label>
                <Input
                  type="number"
                  value={editedStep.hoursWorked}
                  onChange={(e) => setEditedStep({ ...editedStep, hoursWorked: e.target.value })}
                  placeholder="0"
                />
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setEditingStep(null)}>
                  Cancelar
                </Button>
                <Button size="sm" variant="outline" onClick={handleHoursUpdate} disabled={isPending}>
                  <Clock className="w-4 h-4 mr-2" /> Guardar horas
                </Button>
                <Button size="sm" onClick={async () => {
                  if (editingStep) {
                    await fetch(`/api/projects/workflow-steps/${editingStep.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        status: editedStep.status,
                        estimatedHours: parseFloat(editedStep.estimatedHours) || 0,
                        hoursWorked: parseFloat(editedStep.hoursWorked) || 0,
                      }),
                    });
                    onStepChange?.(editingStep.id, editedStep.status as Step["status"], parseFloat(editedStep.estimatedHours) || 0, parseFloat(editedStep.hoursWorked) || 0);
                    setEditingStep(null);
                  }
                }} disabled={isPending}>
                  <Save className="w-4 h-4 mr-2" />
                  Guardar estado
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StepCard({
  step,
  onEdit,
  statusConfig,
}: {
  step: Step;
  onEdit: () => void;
  statusConfig: Record<string, { label: string; color: string }>;
}) {
  const [isPending, startTransition] = useTransition();

  const handleAddHours = async () => {
    startTransition(async () => {
      const hoursInput = prompt("Horas trabajadas:", String(step.hoursWorked || 0));
      if (hoursInput === null) return;
      const hours = parseFloat(hoursInput) || 0;
      if (hours <= 0) {
        toast({ title: "Error", description: "Las horas deben ser mayor a 0", variant: "destructive" });
        return;
      }

      try {
        await fetch(`/api/projects/${step.projectId}/work-entries`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: step.projectId,
            stepId: step.id,
            hours,
            type: "TALLER",
          }),
        });
      } catch (error) {
        console.error("Error registrando horas:", error);
      }
    });
  };

  return (
    <Card className="hover:shadow-md transition-shadow cursor-pointer" onClick={onEdit}>
      <CardContent className="p-3">
        <div className="flex justify-between items-start mb-2">
          <h4 className="text-sm font-medium">{step.name}</h4>
          <Badge className={statusConfig[step.status].color} size="sm">
            {statusConfig[step.status].label}
          </Badge>
        </div>
        <div className="text-xs text-muted-foreground space-y-1">
          {step.estimatedHours && (
            <div>
              <Clock className="w-3 h-3 inline mr-1" />
              Estimado: {step.estimatedHours}h
            </div>
          )}
          {step.hoursWorked && (
            <div>
              <User className="w-3 h-3 inline mr-1" />
              Trabajado: {step.hoursWorked}h
            </div>
          )}
        </div>
        <div className="mt-2 flex gap-1">
          <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); onEdit(); }}>
            <Edit className="w-3 h-3" />
          </Button>
          <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); handleAddHours(); }}>
            + Horas
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// Estado inicial para use-kanban hook
const initialState: Record<string, Step[]> = {
  PENDIENTE: [],
  EN_PROGRESO: [],
  COMPLETADO: [],
  BLOQUEADO: [],
};