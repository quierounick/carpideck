"use client";

import { useState, useEffect, useCallback } from "react";
import { useOptimistic } from "react";

interface Step {
  id: string;
  name: string;
  order: number;
  status: "PENDIENTE" | "EN_PROGRESO" | "COMPLETADO" | "BLOQUEADO";
  estimatedHours?: number;
  hoursWorked?: number;
  plannedDate?: Date;
  projectId: string;
  projectName: string;
}

interface KanbanState {
  steps: Step[];
  columns: string[];
  loading: boolean;
  error: string | null;
}

const DEFAULT_COLUMNS = ["PENDIENTE", "EN_PROGRESO", "COMPLETADO", "BLOQUEADO"];

export function usekanban(projectId: string) {
  const [state, setState] = useState<KanbanState>({
    steps: [],
    columns: DEFAULT_COLUMNS,
    loading: true,
    error: null,
  });

  // Optimistic state for drag and drop
  const [optimisticSteps, setOptimisticSteps] = useState<Step[]>([]);

  useEffect(() => {
    if (!projectId) return;

    const loadSteps = async () => {
      setState((prev) => ({ ...prev, loading: true }));

      try {
        const res = await fetch(`/api/projects/${projectId}`);
        if (!res.ok) throw new Error("Error cargando proyecto");

        const project = await res.json();
        setState({
          steps: project.workflowSteps || [],
          columns: DEFAULT_COLUMNS,
          loading: false,
          error: null,
        });
        setOptimisticSteps(project.workflowSteps || []);
      } catch (error) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: error instanceof Error ? error.message : "Error desconocido",
        }));
      }
    };

    loadSteps();
  }, [projectId]);

  const moveStep = useCallback(
    async (stepId: string, fromStatus: string, toStatus: string) => {
      const steps = optimisticSteps;
      const stepIndex = steps.findIndex((s) => s.id === stepId);

      if (stepIndex === -1) return;

      // Optimistic update
      const updatedSteps = [...steps];
      updatedSteps[stepIndex] = { ...updatedSteps[stepIndex], status: toStatus as Step["status"] };
      setOptimisticSteps(updatedSteps);

      try {
        await fetch(`/api/projects/workflow-steps/${stepId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: toStatus }),
        });
      } catch (error) {
        console.error("Error moviendo fase:", error);
        // Revert on error
        const currentSteps = state.steps;
        const currentStepIndex = currentSteps.findIndex((s) => s.id === stepId);
        if (currentStepIndex !== -1) {
          const revertedSteps = [...currentSteps];
          revertedSteps[currentStepIndex] = {
            ...revertedSteps[currentStepIndex],
            status: fromStatus as Step["status"],
          };
          setOptimisticSteps(revertedSteps);
        }
      }
    },
    [optimisticSteps, state.steps]
  );

  const addStep = useCallback(
    async (step: Omit<Step, "id">) => {
      const tempId = `temp-${Date.now()}`;
      const newStep = { ...step, id: tempId } as Step;

      // Optimistic update
      setOptimisticSteps((prev) => [...prev, newStep]);

      try {
        const res = await fetch(`/api/projects/${projectId}/workflow-steps`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(step),
        });
        const created = await res.json();
        setOptimisticSteps((prev) =>
          prev.map((s) => (s.id === tempId ? created : s))
        );
        return created;
      } catch (error) {
        console.error("Error creando fase:", error);
        // Revert
        setOptimisticSteps((prev) => prev.filter((s) => s.id !== tempId));
        throw error;
      }
    },
    [projectId]
  );

  const updateStep = useCallback(
    async (stepId: string, updates: Partial<Step>) => {
      const currentStep = optimisticSteps.find((s) => s.id === stepId);
      if (!currentStep) return;

      // Optimistic update
      const updatedSteps = optimisticSteps.map((s) =>
        s.id === stepId ? { ...s, ...updates } : s
      );
      setOptimisticSteps(updatedSteps);

      try {
        await fetch(`/api/projects/workflow-steps/${stepId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
        });
      } catch (error) {
        console.error("Error actualizando fase:", error);
        // Revert
        const prevSteps = state.steps;
        const prevStep = prevSteps.find((s) => s.id === stepId);
        if (prevStep) {
          setOptimisticSteps((prev) =>
            prev.map((s) => (s.id === stepId ? prevStep : s))
          );
        }
      }
    },
    [optimisticSteps, state.steps]
  );

  // Reiniciar estado
  const reset = useCallback(() => {
    setState({
      steps: [],
      columns: DEFAULT_COLUMNS,
      loading: true,
      error: null,
    });
    setOptimisticSteps([]);
  }, []);

  return {
    steps: optimisticSteps,
    columns: state.columns,
    loading: state.loading,
    error: state.error,
    moveStep,
    addStep,
    updateStep,
    reset,
  };
}

// Helper para agrupar pasos por columna
export function groupStepsByColumn(steps: Step[], columns: string[]): Record<string, Step[]> {
  const grouped: Record<string, Step[]> = {};
  columns.forEach((col) => {
    grouped[col] = steps.filter((s) => s.status === col).sort((a, b) => a.order - b.order);
  });
  return grouped;
}

// Helper para calcular progreso
export function calculateProgress(steps: Step[]): number {
  const estimated = steps.reduce((sum, s) => sum + (s.estimatedHours || 0), 0);
  const worked = steps.reduce((sum, s) => sum + (s.hoursWorked || 0), 0);
  return estimated > 0 ? Math.min(100, (worked / estimated) * 100) : 0;
}