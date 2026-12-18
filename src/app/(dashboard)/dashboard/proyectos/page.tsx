"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState, useMemo, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ColumnConfig, KanbanBoard } from "@/components/kanban-board";
import { PlusCircle, FileText, Settings, Trash2, RotateCcw, Eye } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { useSearchParams } from "next/navigation";

interface ProjectWithSteps {
  id: string;
  name: string;
  client: { name: string };
  budgetBase?: number;
  realCost?: number;
  status: "ACTIVO" | "COMPLETADO" | "FACTURADO" | "CANCELADO";
  startDate?: Date;
  dueDate?: Date;
  deletedAt?: string | null;
  workflowSteps: Array<{
    id: string;
    name: string;
    order: number;
    status: "PENDIENTE" | "EN_PROGRESO" | "COMPLETADO" | "BLOQUEADO";
    estimatedHours?: number;
    hoursWorked?: number;
    plannedDate?: Date;
    projectId?: string;
    projectName?: string;
  }>;
  cutPlans: Array<{
    id: string;
    name: string;
    efficiency: number;
    sheetsCount: number;
    totalCost: number | null;
    createdAt: string;
  }>;
  _count: { workEntries: number; cutPlans: number };
}

const columns: ColumnConfig[] = [
  { id: "PENDIENTE", title: "Pendientes", status: "PENDIENTE" },
  { id: "EN_PROGRESO", title: "En progreso", status: "EN_PROGRESO" },
  { id: "COMPLETADO", title: "Completado", status: "COMPLETADO" },
  { id: "BLOQUEADO", title: "Bloqueado", status: "BLOQUEADO" },
];

export default function ProyectosPage() {
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const [projects, setProjects] = useState<ProjectWithSteps[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [newProject, setNewProject] = useState({ name: "", clientId: "", budgetBase: "" });
  const [isPending, startTransition] = useTransition();
  const [clients, setClients] = useState<Array<{ id: string; name: string }>>([]);
  const [showTrash, setShowTrash] = useState(false);
  const [deletedProjects, setDeletedProjects] = useState<ProjectWithSteps[]>([]);
  const [loadingTrash, setLoadingTrash] = useState(false);

  // Open dialog if ?new=true
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setShowDialog(true);
    }
  }, [searchParams]);

  // Cargar clientes para el selector
  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/clients")
      .then((r) => r.json())
      .then((data) => setClients(Array.isArray(data?.clients) ? data.clients : Array.isArray(data) ? data : []))
      .catch(console.error);
  }, [session]);

  const handleStepChange = (stepId: string, newStatus: "PENDIENTE" | "EN_PROGRESO" | "COMPLETADO" | "BLOQUEADO", estimatedHours?: number, hoursWorked?: number) => {
    setProjects((prev) =>
      prev.map((project) => ({
        ...project,
        workflowSteps: project.workflowSteps.map((step) =>
          step.id === stepId
            ? { ...step, status: newStatus, estimatedHours: estimatedHours ?? step.estimatedHours, hoursWorked: hoursWorked ?? step.hoursWorked }
            : step
        ),
      }))
    );
  };

  // Cargar proyectos
  useEffect(() => {
    if (!session?.user) return;

    const loadProjects = async () => {
      try {
        const res = await fetch(`/api/projects`);
        const data = await res.json();
        setProjects(Array.isArray(data) ? data : data.projects || []);
      } catch (error) {
        console.error("Error cargando proyectos:", error);
      } finally {
        setIsLoaded(true);
      }
    };
    loadProjects();
  }, [session]);

  const loadTrash = async () => {
    setLoadingTrash(true);
    try {
      const res = await fetch(`/api/projects?includeDeleted=true`);
      const data = await res.json();
      const allProjects = Array.isArray(data) ? data : data.projects || [];
      const deleted = allProjects.filter((p: ProjectWithSteps) => p.deletedAt);
      setDeletedProjects(deleted);
    } catch (error) {
      console.error("Error cargando papelera:", error);
    } finally {
      setLoadingTrash(false);
    }
  };

  const handleCreateProject = async () => {
    // Refrescar clientes antes de crear
    try {
      const res = await fetch("/api/clients?limit=200");
      if (res.ok) {
        const data = await res.json();
        setClients(Array.isArray(data?.clients) ? data.clients : Array.isArray(data) ? data : []);
      }
    } catch {}
    
    startTransition(async () => {
      try {
        const res = await fetch("/api/projects/clone-template", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newProject),
        });
        if (res.ok) {
          const project: ProjectWithSteps = await res.json();
          setProjects([project, ...projects]);
          setShowDialog(false);
          setNewProject({ name: "", clientId: "", budgetBase: "" });
        } else {
          const error = await res.json();
          alert("Error: " + (error.error || "Error creando proyecto"));
        }
      } catch (error) {
        console.error("Error creando proyecto:", error);
        alert("Error de conexión");
      }
    });
  };

  const canDeleteProjects = ((session?.user as any)?.permissions || []).includes("projects:delete");

  const handleDeleteProject = async (project: ProjectWithSteps) => {
    if (!confirm(`¿Eliminar el proyecto "${project.name}"? Desaparecerá de las listas; el histórico enlazado (facturas, albaranes, horas) se conserva.`)) return;

    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Error al eliminar");

      setProjects(prev => prev.filter(p => p.id !== project.id));
    } catch (error: any) {
      console.error("Error eliminando proyecto:", error);
      alert(error.message || "No se pudo eliminar el proyecto");
    }
  };

  const handleRestoreProject = async (project: ProjectWithSteps) => {
    if (!confirm(`¿Restaurar el proyecto "${project.name}"?`)) return;

    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Error al restaurar");

      setDeletedProjects(prev => prev.filter(p => p.id !== project.id));
      setProjects(prev => [data, ...prev]);
      alert("Proyecto restaurado correctamente");
    } catch (error: any) {
      console.error("Error restaurando proyecto:", error);
      alert(error.message || "No se pudo restaurar el proyecto");
    }
  };

  // Agrupar fases por estado
  const stepsByStatus = useMemo(() => {
    const grouped: Record<string, ProjectWithSteps["workflowSteps"][0][]> = {
      PENDIENTE: [],
      EN_PROGRESO: [],
      COMPLETADO: [],
      BLOQUEADO: [],
    };

    projects.forEach((project) => {
      project.workflowSteps.forEach((step) => {
        const existing = grouped[step.status].find((s) => s.order < step.order);
        if (!existing) {
          grouped[step.status].push({ ...step, projectId: project.id, projectName: project.name });
        }
      });
    });

    return grouped;
  }, [projects]);

  if (!session?.user) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Proyectos Kanban</h1>
        <Card>
          <CardContent className="flex items-center justify-center h-64">
            <p className="text-muted-foreground">Redirigiendo al login...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Proyectos Kanban</h1>
        <Card>
          <CardContent className="flex items-center justify-center h-64">
            <p className="text-muted-foreground">Cargando...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h1 className="text-3xl font-bold">Proyectos Kanban</h1>
        <div className="flex items-center gap-2">
          {canDeleteProjects && (
            <Button
              variant={showTrash ? "default" : "outline"}
              onClick={() => {
                setShowTrash(!showTrash);
                if (!showTrash) loadTrash();
              }}
              className="gap-1"
            >
              <Trash2 className="h-4 w-4" />
              {showTrash ? "Ver proyectos" : "Papelera"}
              {showTrash && deletedProjects.length > 0 && (
                <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-xs">
                  {deletedProjects.length}
                </span>
              )}
            </Button>
          )}
        </div>
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogTrigger asChild>
            <Button>
              <PlusCircle className="w-4 h-4 mr-2" />
              Nuevo proyecto
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Crear nuevo proyecto</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Nombre del proyecto</Label>
                <Input
                  id="name"
                  value={newProject.name}
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  placeholder="Cocina modular..."
                />
              </div>
              <div>
                <Label htmlFor="clientId">Cliente</Label>
                <Select value={newProject.clientId} onValueChange={(v) => setNewProject({ ...newProject, clientId: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar cliente" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="budgetBase">Presupuesto base (€)</Label>
                <Input
                  id="budgetBase"
                  type="number"
                  value={newProject.budgetBase}
                  onChange={(e) => setNewProject({ ...newProject, budgetBase: e.target.value })}
                />
              </div>
              <Button onClick={handleCreateProject} disabled={isPending || !newProject.name}>
                Crear proyecto
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {showTrash && (
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-800">
              <Trash2 className="h-5 w-5" /> Papelera de proyectos
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingTrash ? (
              <div className="p-8 text-center">Cargando papelera...</div>
            ) : deletedProjects.length === 0 ? (
              <div className="p-8 text-center text-amber-600">
                <Trash2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>La papelera está vacía</p>
              </div>
            ) : (
              <div className="space-y-4">
                {deletedProjects.map((project) => (
                  <Card key={project.id} className="border-amber-200">
                    <CardContent className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-amber-900 truncate">{project.name}</h4>
                          <div className="flex flex-wrap gap-3 text-sm text-amber-700 mt-1">
                            <span>Cliente: {project.client.name}</span>
                            {project.dueDate && (
                              <span>Entrega: {new Date(project.dueDate).toLocaleDateString()}</span>
                            )}
                            <span className="bg-amber-100 px-2 py-0.5 rounded text-xs">
                              Eliminado: {new Date(project.deletedAt!).toLocaleDateString("es-ES")}
                            </span>
                          </div>
                        </div>
                        <Button
                          variant="default"
                          className="bg-green-600 hover:bg-green-700"
                          onClick={() => handleRestoreProject(project)}
                          disabled={loadingTrash}
                        >
                          <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!showTrash && (
        <div className="grid gap-6">
          {projects.map((project) => (
          <Card key={project.id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap gap-3 items-center justify-between">
                <span>{project.name}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{project.status}</Badge>
                  {canDeleteProjects && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteProject(project)}
                      className="text-destructive hover:text-destructive"
                      title="Eliminar proyecto"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm text-muted-foreground mb-4">
                Cliente: {project.client.name}
                {project.dueDate && (
                  <span className="ml-4">
                    Entrega: {new Date(project.dueDate).toLocaleDateString()}
                  </span>
                )}
              </div>

              {project.cutPlans && project.cutPlans.length > 0 && (
                <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium text-green-800 flex items-center gap-1">
                      <FileText className="h-4 w-4" /> Planes de corte ({project._count?.cutPlans || project.cutPlans.length})
                    </h4>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                    {project.cutPlans.map((cp) => (
                      <div key={cp.id} className="p-2 bg-white border rounded">
                        <p className="font-medium text-green-700 truncate">{cp.name}</p>
                        <p className="text-muted-foreground">Ef: {cp.efficiency}% · {cp.sheetsCount} tableros</p>
                        {cp.totalCost !== null && cp.totalCost !== undefined && (
                          <p className="text-muted-foreground">{formatCurrency(cp.totalCost)}</p>
                        )}
                        <p className="text-muted-foreground">{new Date(cp.createdAt).toLocaleDateString("es-ES")}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <KanbanBoard
                columns={columns}
                steps={project.workflowSteps}
                projectId={project.id}
                onStepChange={handleStepChange}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    )}
  </div>
  );
}