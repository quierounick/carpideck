"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus, Eye, Download, Search, Truck, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";

// Buscador unificado de albaranes: los de salida (clientes) y los de
// proveedor aparecen juntos aquí para encontrar uno concreto sin ir
// ficha a ficha. Los de proveedor entran solos al registrarlos en
// Proveedores (y su género ya suma en Stock automáticamente).
interface Note {
  id: string;
  kind: "salida" | "proveedor";
  number: string;
  date: string;
  status: string;
  partyName: string;
  partyLabel: string;
  projectName: string | null;
  supplierId?: string;
  stockAppliedAt?: string | null;
  total: number | null;
  paymentStatus?: string | null;
  paidAt?: string | null;
  lines?: { id: string; concept: string; quantity: number; unit: string; price: number | null }[];
}

interface Client { id: string; name: string; nif: string | null; }
interface Project { id: string; name: string; clientId: string; }

export default function AlbaranesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewNote, setViewNote] = useState<Note | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [meta, setMeta] = useState({ canSales: true, canSupplier: true, seeMoney: true, canCreateSales: false, canPay: false });
  const [filters, setFilters] = useState({ q: "", type: "todos", paymentStatus: "todos", from: "", to: "" });
  const [formData, setFormData] = useState({ number: "", date: new Date().toISOString().split("T")[0], projectId: "", clientId: "", concept: "Materiales según proyecto", quantity: "1" });

  const fetchNotes = useCallback(async (f = filters) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ scope: "all", limit: "200" });
      if (f.q.trim()) params.set("q", f.q.trim());
      if (f.type !== "todos") params.set("type", f.type);
      if (f.paymentStatus !== "todos") params.set("paymentStatus", f.paymentStatus);
      if (f.from) params.set("from", f.from);
      if (f.to) params.set("to", f.to);
      const res = await fetch(`/api/delivery-notes?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      setNotes(data.deliveryNotes || []);
      setMeta({
        canSales: !!data.canSales, canSupplier: !!data.canSupplier,
        seeMoney: !!data.seeMoney, canCreateSales: !!data.canCreateSales, canPay: !!data.canPay,
      });
    } catch (e: any) { toast.error(e.message || "Error cargando albaranes"); }
    finally { setIsLoading(false); }
  }, [filters]);

  useEffect(() => { fetchNotes(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Búsqueda al teclear (con pequeña pausa) y al cambiar filtros.
  useEffect(() => {
    const t = setTimeout(() => fetchNotes(filters), 350);
    return () => clearTimeout(t);
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    (async () => {
      try {
        const [cliRes, projRes] = await Promise.all([
          fetch("/api/clients?limit=200"), fetch("/api/projects?limit=200"),
        ]);
        const cliData = await cliRes.json().catch(() => ({}));
        const projData = await projRes.json().catch(() => ({}));
        setClients(cliData.clients || []);
        setProjects(projData.projects || []);
      } catch { /* sin clientes/proyectos el alta de salida queda deshabilitada */ }
    })();
  }, []);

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
        body: JSON.stringify({
          number: formData.number,
          date: formData.date,
          projectId: formData.projectId,
          clientId: formData.clientId,
          lines: [{ concept: formData.concept || "Materiales según proyecto", quantity: Number(formData.quantity) || 1, unit: "UD", price: 0 }],
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Error");
      toast.success("Albarán creado");
      setIsDialogOpen(false);
      fetchNotes();
    } catch (err: any) { toast.error(err.message); }
  };

  const generatePdf = async (dn: Note) => {
    try {
      const res = await fetch(`/api/pdf?type=delivery-note&id=${dn.id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error generando PDF");
      const byteCharacters = atob(data.base64);
      const byteArray = new Uint8Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) byteArray[i] = byteCharacters.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([byteArray], { type: "application/pdf" }));
      window.open(url, "_blank");
    } catch (err: any) {
      toast.error(err.message || "No se pudo generar el PDF");
    }
  };

  const togglePayment = async (dn: Note) => {
    if (!dn.supplierId || !dn.paymentStatus) return;
    const next = dn.paymentStatus === "PAGADO" ? "PENDIENTE" : "PAGADO";
    try {
      const res = await fetch(`/api/suppliers/${dn.supplierId}/delivery-notes/${dn.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      toast.success(next === "PAGADO" ? "Albarán marcado como pagado" : "Albarán marcado como pendiente");
      setViewNote((prev) => (prev?.id === dn.id ? { ...prev, paymentStatus: next, paidAt: data.paidAt } : prev));
      fetchNotes();
    } catch (err: any) { toast.error(err.message); }
  };

  const kindBadge = (dn: Note) =>
    dn.kind === "proveedor" ? (
      <Badge variant="outline" className="gap-1"><Truck className="w-3 h-3" /> Proveedor</Badge>
    ) : (
      <Badge variant="outline" className="gap-1"><PackageCheck className="w-3 h-3" /> Salida</Badge>
    );

  const paymentBadge = (dn: Note) =>
    dn.kind === "proveedor" && dn.paymentStatus ? (
      <Badge
        variant={dn.paymentStatus === "PAGADO" ? "default" : "outline"}
        className={dn.paymentStatus === "PAGADO" ? "bg-green-600" : "text-amber-700 border-amber-300 bg-amber-50"}
      >
        {dn.paymentStatus === "PAGADO" ? "Pagado" : "Pendiente de pago"}
      </Badge>
    ) : null;

  const pendingCount = notes.filter((n) => n.paymentStatus === "PENDIENTE").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Albaranes</h1>
          <p className="text-sm text-muted-foreground">
            Buscador de todos los albaranes: de salida y de proveedor.
            {meta.seeMoney && pendingCount > 0 && <> {pendingCount} de proveedor pendiente{pendingCount > 1 ? "s" : ""} de pago.</>}
          </p>
        </div>
        {meta.canCreateSales && (
          <Button onClick={() => { setFormData({ number: "", date: new Date().toISOString().split("T")[0], projectId: "", clientId: "", concept: "Materiales según proyecto", quantity: "1" }); setIsDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" /> Nuevo albarán de salida
          </Button>
        )}
      </div>

      {/* Filtros del buscador */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Buscar por número, cliente, proveedor, proyecto o material…"
                value={filters.q}
                onChange={(e) => setFilters({ ...filters, q: e.target.value })}
                aria-label="Buscar albarán"
              />
            </div>
            <Select value={filters.type} onValueChange={(v) => setFilters({ ...filters, type: v })}>
              <SelectTrigger className="w-[160px]" aria-label="Tipo de albarán"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="salida">De salida</SelectItem>
                <SelectItem value="proveedor">De proveedor</SelectItem>
              </SelectContent>
            </Select>
            {meta.seeMoney && (
              <Select value={filters.paymentStatus} onValueChange={(v) => setFilters({ ...filters, paymentStatus: v })}>
                <SelectTrigger className="w-[190px]" aria-label="Fase de pago"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Pago: todos</SelectItem>
                  <SelectItem value="PENDIENTE">Pendientes de pago</SelectItem>
                  <SelectItem value="PAGADO">Pagados</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Input type="date" className="w-[160px]" value={filters.from}
              onChange={(e) => setFilters({ ...filters, from: e.target.value })} aria-label="Desde" />
            <Input type="date" className="w-[160px]" value={filters.to}
              onChange={(e) => setFilters({ ...filters, to: e.target.value })} aria-label="Hasta" />
            {(filters.q || filters.type !== "todos" || filters.paymentStatus !== "todos" || filters.from || filters.to) && (
              <Button variant="ghost" onClick={() => setFilters({ q: "", type: "todos", paymentStatus: "todos", from: "", to: "" })}>
                Limpiar
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">Cargando...</div>
          ) : notes.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              Ningún albarán coincide. Los de proveedor aparecen aquí al registrarlos en{" "}
              <Link href="/dashboard/proveedores" className="underline">Proveedores</Link>.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo</TableHead><TableHead>Nº</TableHead><TableHead>Fecha</TableHead>
                  <TableHead>Cliente / Proveedor</TableHead><TableHead>Proyecto</TableHead>
                  <TableHead>Estado</TableHead>
                  {meta.seeMoney && <TableHead className="text-right">Total</TableHead>}
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {notes.map((dn) => (
                  <TableRow key={`${dn.kind}-${dn.id}`}>
                    <TableCell>{kindBadge(dn)}</TableCell>
                    <TableCell className="font-mono">{dn.number}</TableCell>
                    <TableCell>{new Date(dn.date).toLocaleDateString("es-ES")}</TableCell>
                    <TableCell>{dn.partyName}</TableCell>
                    <TableCell>{dn.projectName ?? "—"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={dn.status === "ENTREGADO" || dn.status === "VALIDADO" ? "default" : "outline"}>{dn.status}</Badge>
                        {paymentBadge(dn)}
                      </div>
                    </TableCell>
                    {meta.seeMoney && <TableCell className="text-right">{formatCurrency(dn.total)}</TableCell>}
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => setViewNote(dn)} title="Ver">
                        <Eye className="w-4 h-4" />
                      </Button>
                      {dn.kind === "salida" && (
                        <Button variant="ghost" size="icon" onClick={() => generatePdf(dn)} title="PDF">
                          <Download className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent aria-label="Crear albarán de salida">
          <DialogHeader><DialogTitle>Nuevo albarán de salida</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <Label>Número <Input value={formData.number} onChange={(e) => setFormData({ ...formData, number: e.target.value })} /></Label>
            <Label>Cliente <Select value={formData.clientId} onValueChange={(v) => setFormData({ ...formData, clientId: v })}>
              <SelectTrigger><SelectValue placeholder="Cliente" /></SelectTrigger>
              <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select></Label>
            <Label>Proyecto <Select value={formData.projectId} onValueChange={(v) => setFormData({ ...formData, projectId: v })}>
              <SelectTrigger><SelectValue placeholder="Proyecto" /></SelectTrigger>
              <SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select></Label>
            <Label>Fecha <Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} /></Label>
            <Label>Concepto <Input value={formData.concept} onChange={(e) => setFormData({ ...formData, concept: e.target.value })} /></Label>
            <Label>Cantidad <Input type="number" min="1" value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} /></Label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
              <Button type="submit">Crear</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewNote} onOpenChange={(open) => !open && setViewNote(null)}>
        <DialogContent aria-label="Ver albarán">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              Albarán {viewNote?.number} {viewNote && kindBadge(viewNote)}
            </DialogTitle>
          </DialogHeader>
          {viewNote && (
            <div className="space-y-2">
              <p><strong>{viewNote.partyLabel}:</strong> {viewNote.partyName}</p>
              {viewNote.projectName && <p><strong>Proyecto:</strong> {viewNote.projectName}</p>}
              <p><strong>Fecha:</strong> {new Date(viewNote.date).toLocaleDateString("es-ES")}</p>
              <p className="flex flex-wrap items-center gap-2">
                <strong>Estado:</strong>
                <Badge variant="outline">{viewNote.status}</Badge>
                {paymentBadge(viewNote)}
              </p>
              {viewNote.kind === "proveedor" && (
                <p className="text-sm text-muted-foreground">
                  {viewNote.stockAppliedAt
                    ? "Su género ya entró en Stock automáticamente."
                    : "Aún no aplicado a Stock."}
                </p>
              )}
              {meta.seeMoney && viewNote.total !== null && (
                <p><strong>Total:</strong> {formatCurrency(viewNote.total)}</p>
              )}
              {viewNote.lines && viewNote.lines.length > 0 && (
                <div className="pt-2">
                  <p className="font-medium mb-1">Líneas</p>
                  <ul className="text-sm space-y-1">
                    {viewNote.lines.map((line) => (
                      <li key={line.id} className="flex flex-wrap justify-between gap-2">
                        <span>{line.concept} — {line.quantity} {line.unit}</span>
                        {meta.seeMoney && line.price !== null && <span>{formatCurrency(line.quantity * line.price)}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                {viewNote.kind === "proveedor" && meta.canPay && viewNote.paymentStatus && (
                  <Button variant="outline" onClick={() => togglePayment(viewNote)}>
                    {viewNote.paymentStatus === "PAGADO" ? "Volver a pendiente" : "Marcar pagado"}
                  </Button>
                )}
                {viewNote.kind === "salida" && (
                  <Button variant="outline" onClick={() => generatePdf(viewNote)}>
                    <Download className="w-4 h-4 mr-2" /> PDF
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
