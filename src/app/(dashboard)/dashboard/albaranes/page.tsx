"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus, Eye, Download } from "lucide-react";
import { toast } from "sonner";

interface DeliveryNote {
  id: string;
  number: string;
  date: string;
  status: string;
  client: { id: string; name: string; nif: string | null };
  project: { id: string; name: string };
}

interface Client { id: string; name: string; nif: string | null; }
interface Project { id: string; name: string; clientId: string; }

export default function AlbaranesPage() {
  const [deliveryNotes, setDeliveryNotes] = useState<DeliveryNote[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewDeliveryNote, setViewDeliveryNote] = useState<DeliveryNote | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({ number: "", date: new Date().toISOString().split("T")[0], projectId: "", clientId: "" });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [dnRes, cliRes, projRes] = await Promise.all([
        fetch("/api/delivery-notes?limit=20"),
        fetch("/api/clients?limit=200"),
        fetch("/api/projects?limit=200"),
      ]);
      const [dnData, cliData, projData] = await Promise.all([dnRes.json(), cliRes.json(), projRes.json()]);
      setDeliveryNotes(dnData.deliveryNotes || []);
      setClients(cliData.clients || []);
      setProjects(projData.projects || []);
    } catch (e) { toast.error("Error cargando albaranes"); }
    finally { setIsLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.projectId || !formData.clientId || !formData.number) {
      toast.error("Proyecto, Cliente y Número son obligatorios");
      return;
    }
    try {
      const res = await fetch("/api/delivery-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formData }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Error");
      toast.success(`Albarán creado`);
      setIsDialogOpen(false);
      fetchData();
    } catch (err: any) { toast.error(err.message); }
  };

  const getStatusBadge = (status: string) => (
    <Badge variant={status === "ENTREGADO" ? "default" : "outline"}>{status}</Badge>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Albaranes de salida</h1>
        <Button onClick={() => { setFormData({ number: "", date: new Date().toISOString().split("T")[0], projectId: "", clientId: "" }); setIsDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" /> Nuevo Albarán
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">Cargando...</div>
          ) : deliveryNotes.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No hay albaranes. <Button variant="link" onClick={() => setIsDialogOpen(true)}>Crea el primero</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nº</TableHead><TableHead>Fecha</TableHead><TableHead>Cliente</TableHead>
                  <TableHead>Proyecto</TableHead><TableHead>Estado</TableHead><TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deliveryNotes.map(dn => (
                  <TableRow key={dn.id}>
                    <TableCell className="font-mono">{dn.number}</TableCell>
                    <TableCell>{new Date(dn.date).toLocaleDateString()}</TableCell>
                    <TableCell>{dn.client.name}</TableCell>
                    <TableCell>{dn.project.name}</TableCell>
                    <TableCell>{getStatusBadge(dn.status)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => { setViewDeliveryNote(dn); setIsDialogOpen(true); }} title="Ver">
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" title="PDF"><Download className="w-4 h-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent aria-label="Crear albarán">
          <DialogHeader><DialogTitle>Nuevo Albarán</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <Label>Número <Input value={formData.number} onChange={e => setFormData({ ...formData, number: e.target.value })} /></Label>
            <Label>Cliente <Select value={formData.clientId} onValueChange={v => setFormData({ ...formData, clientId: v })}>
              <SelectTrigger><SelectValue placeholder="Cliente" /></SelectTrigger>
              <SelectContent>{clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select></Label>
            <Label>Proyecto <Select value={formData.projectId} onValueChange={v => setFormData({ ...formData, projectId: v })}>
              <SelectTrigger><SelectValue placeholder="Proyecto" /></SelectTrigger>
              <SelectContent>{projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select></Label>
            <Label>Fecha <Input type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} /></Label>
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button><Button type="submit">Crear</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewDeliveryNote} onOpenChange={open => !open && setViewDeliveryNote(null)}>
        <DialogContent aria-label="Ver albarán">
          <DialogHeader><DialogTitle>Albarán: {viewDeliveryNote?.number}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <p><strong>Cliente:</strong> {viewDeliveryNote?.client.name}</p>
            <p><strong>Proyecto:</strong> {viewDeliveryNote?.project.name}</p>
            <p><strong>Fecha:</strong> {viewDeliveryNote && new Date(viewDeliveryNote.date).toLocaleDateString()}</p>
            <p><strong>Estado:</strong> {viewDeliveryNote && getStatusBadge(viewDeliveryNote.status)}</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}