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
import { Plus, ChevronLeft, ChevronRight, Eye, Download, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { formatInvoiceNumber } from "@/lib/utils";

interface Invoice {
  id: string;
  number: string;
  series: string;
  date: string;
  base: number;
  vat: number;
  total: number;
  status: string;
  client: { id: string; name: string; nif: string | null };
  project: { id: string; name: string };
  lines?: { id: string; concept: string; quantity: number; price: number; vat: number }[];
}

interface Client { id: string; name: string; nif: string | null; }
interface Project { id: string; name: string; clientId: string; }

export default function FacturacionPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | "EMITIDA" | "COBRADA" | "PARCIAL" | "ANULADA">("all");
  const [isLoading, setIsLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;
  const [createDialog, setCreateDialog] = useState(false);
  const [editInvoice, setEditInvoice] = useState<Invoice | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [formData, setFormData] = useState({
    projectId: "", clientId: "", series: "A", date: new Date().toISOString().split("T")[0],
    lines: [{ concept: "", quantity: 1, price: 0, vat: 21 }] as { concept: string; quantity: number; price: number; vat: number }[],
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [invRes, cliRes, projRes] = await Promise.all([
        fetch(`/api/invoices?limit=${limit}&page=${page}${statusFilter !== "all" ? `&status=${statusFilter}` : ""}`),
        fetch("/api/clients?limit=200"), fetch("/api/projects?limit=200"),
      ]);
      const [invData, cliData, projData] = await Promise.all([invRes.json(), cliRes.json(), projRes.json()]);
      setInvoices(invData.invoices || []); setTotal(invData.total || 0);
      setClients(cliData.clients || []); setProjects(projData.projects || []);
    } catch (e) { toast({ title: "Error", description: "Error cargando datos", variant: "destructive" }); }
    finally { setIsLoading(false); }
  };

  useEffect(() => { fetchData(); }, [page, statusFilter]);

  const resetForm = () => setFormData({ projectId: "", clientId: "", series: "A", date: new Date().toISOString().split("T")[0], lines: [{ concept: "", quantity: 1, price: 0, vat: 21 }] });

  const openCreateDialog = () => { resetForm(); setCreateDialog(true); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.projectId || !formData.clientId) { toast({ title: "Error", description: "Proyecto y Cliente son obligatorios", variant: "destructive" }); return; }
    const linesWithContent = formData.lines.filter(l => l.concept.trim() && l.quantity > 0);
    if (linesWithContent.length === 0) { toast({ title: "Error", description: "Añade al menos una línea", variant: "destructive" }); return; }
    setIsSaving(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formData, lines: linesWithContent.map(l => ({ concept: l.concept, quantity: Number(l.quantity), price: Number(l.price), vat: Number(l.vat) })) }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Error creando factura");
      toast({ title: "Éxito", description: `Factura ${formatInvoiceNumber(result.invoice?.series, result.invoice?.number || "")} creada`, variant: "success" });
      setCreateDialog(false); resetForm();
      if (result.invoice) { setInvoices(prev => [result.invoice, ...prev]); setTotal(t => t + 1); }
    } catch (err: any) { toast({ title: "Error", description: err.message, variant: "destructive" }); }
    finally { setIsSaving(false); }
  };

  // Las facturas no se eliminan: se anulan conservando número y registro.
  const handleDelete = async (id: string) => {
    if (!confirm("¿Anular esta factura? Quedará registrada como ANULADA y su número no se reutilizará.")) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/invoices/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Error anulando");
      toast({ title: "Éxito", description: "Factura anulada", variant: "success" });
      setInvoices(prev => prev.map(i => i.id === id ? { ...i, status: "ANULADA" } : i));
    } catch (e: any) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
    finally { setIsDeleting(false); }
  };

  const generateInvoicePdf = async (invoiceId: string) => {
    try {
      const res = await fetch(`/api/pdf?type=invoice&id=${invoiceId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error generando PDF");

      const byteCharacters = atob(data.base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    } catch (error) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "No se pudo generar PDF", variant: "destructive" });
    }
  };

  const getStatusBadge = (status: string) => (
    <Badge variant={status === "EMITIDA" ? "default" : status === "COBRADA" ? "secondary" : "outline"}>{status}</Badge>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div><h1 className="text-3xl font-bold">Facturación</h1><p className="text-muted-foreground">Facturas emitidas, albaranes, Verifactu</p></div>
        <Button onClick={openCreateDialog}><Plus className="w-4 h-4 mr-2" /> Nueva Factura</Button>
      </div>

      <Card><CardContent className="p-4">
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v as any); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="EMITIDA">Emitida</SelectItem>
            <SelectItem value="COBRADA">Cobrada</SelectItem>
            <SelectItem value="PARCIAL">Parcial</SelectItem>
            <SelectItem value="ANULADA">Anulada</SelectItem>
          </SelectContent>
        </Select>
      </CardContent></Card>

      <Card><CardContent className="p-0">
        {isLoading ? <div className="p-8 text-center">Cargando...</div> : invoices.length === 0 ?
          <div className="p-8 text-center text-muted-foreground">No hay facturas. <Button variant="link" onClick={openCreateDialog}>Crea la primera</Button></div> :
          <div className="overflow-x-auto">
            <Table><TableHeader><TableRow>
              <TableHead>Nº</TableHead><TableHead>Fecha</TableHead><TableHead>Cliente</TableHead>
              <TableHead>Proyecto</TableHead><TableHead className="text-right">Total</TableHead>
              <TableHead>Estado</TableHead><TableHead className="text-right">Acciones</TableHead>
            </TableRow></TableHeader>
            <TableBody>{invoices.map(inv => (
              <TableRow key={inv.id}>
                <TableCell className="font-mono">{formatInvoiceNumber(inv.series, inv.number)}</TableCell>
                <TableCell>{new Date(inv.date).toLocaleDateString()}</TableCell>
                <TableCell>{inv.client.name}</TableCell>
                <TableCell>{inv.project.name}</TableCell>
                <TableCell className="text-right">€{inv.total.toFixed(2)}</TableCell>
                <TableCell>{getStatusBadge(inv.status)}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => setEditInvoice(inv)} title="Ver"><Eye className="w-4 h-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(inv.id)} title="Borrar" disabled={isDeleting}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}</TableBody></Table>
          </div>
        }
        {total > limit && <div className="flex justify-between p-4"><span>Mostrando {Math.min(page*limit, total)} de {total}</span><div><Button variant="outline" onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1}><ChevronLeft className="w-4 h-4" /></Button> <Button variant="outline" onClick={() => setPage(p => p+1)} disabled={page*limit >= total}><ChevronRight className="w-4 h-4" /></Button></div></div>}
      </CardContent></Card>

      {/* Dialog Crear Factura */}
      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" aria-label="Crear nueva factura">
          <DialogHeader><DialogTitle>Nueva Factura</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Proyecto *</Label>
                <Select value={formData.projectId || undefined} onValueChange={v => setFormData(prev => ({ ...prev, projectId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar proyecto" /></SelectTrigger>
                  <SelectContent>{projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Cliente *</Label>
                <Select value={formData.clientId || undefined} onValueChange={v => setFormData(prev => ({ ...prev, clientId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar cliente" /></SelectTrigger>
                  <SelectContent>{clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Serie</Label>
                <Select value={formData.series} onValueChange={v => setFormData(prev => ({ ...prev, series: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A">A - Estándar</SelectItem>
                    <SelectItem value="B">B - Rectificativa</SelectItem>
                    <SelectItem value="PROF">PROF - Proforma</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Fecha *</Label>
                <Input type="date" value={formData.date} onChange={e => setFormData(prev => ({ ...prev, date: e.target.value }))} />
              </div>
            </div>

            <div className="border-t pt-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium">Líneas de factura</h4>
                <Button type="button" variant="outline" size="sm" onClick={() => setFormData(prev => ({ ...prev, lines: [...prev.lines, { concept: "", quantity: 1, price: 0, vat: 21 }] }))}>
                  <Plus className="w-4 h-4 mr-1" /> Añadir línea
                </Button>
              </div>

              {formData.lines.map((line, index) => (
                <div key={index} className="grid grid-cols-[1fr_80px_100px_100px_40px] gap-2 items-center mb-2">
                  <Input placeholder="Concepto" value={line.concept} onChange={e => setFormData(prev => ({ ...prev, lines: prev.lines.map((l, i) => i === index ? { ...l, concept: e.target.value } : l) }))} />
                  <Input type="number" step="0.01" value={line.quantity} onChange={e => setFormData(prev => ({ ...prev, lines: prev.lines.map((l, i) => i === index ? { ...l, quantity: parseFloat(e.target.value) || 0 } : l) }))} />
                  <Input type="number" step="0.01" value={line.price} onChange={e => setFormData(prev => ({ ...prev, lines: prev.lines.map((l, i) => i === index ? { ...l, price: parseFloat(e.target.value) || 0 } : l) }))} />
                  <Select value={String(line.vat)} onValueChange={v => setFormData(prev => ({ ...prev, lines: prev.lines.map((l, i) => i === index ? { ...l, vat: Number(v) } : l) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="21">21%</SelectItem>
                      <SelectItem value="10">10%</SelectItem>
                      <SelectItem value="4">4%</SelectItem>
                      <SelectItem value="0">0%</SelectItem>
                    </SelectContent>
                  </Select>
                  {formData.lines.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setFormData(prev => ({ ...prev, lines: prev.lines.filter((_, i) => i !== index) }))}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}

              <div className="flex justify-end mt-4">
                <div className="w-64 space-y-1 text-right">
                  <div className="flex justify-between text-sm"><span>Base:</span><span>{formData.lines.reduce((s, l) => s + l.quantity * l.price, 0).toFixed(2)} €</span></div>
                  <div className="flex justify-between text-sm"><span>IVA:</span><span>{formData.lines.reduce((s, l) => s + l.quantity * l.price * l.vat / 100, 0).toFixed(2)} €</span></div>
                  <div className="flex justify-between text-lg font-bold border-t pt-1"><span>Total:</span><span>{formData.lines.reduce((s, l) => s + l.quantity * l.price * (1 + l.vat / 100), 0).toFixed(2)} €</span></div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={() => setCreateDialog(false)}>Cancelar</Button>
              <Button type="submit" disabled={isSaving}>{isSaving ? "Creando..." : "Crear Factura"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Ver Factura */}
      <Dialog open={!!editInvoice} onOpenChange={open => !open && setEditInvoice(null)}>
        <DialogContent className="max-w-2xl" aria-label="Ver detalle de factura">
          <DialogHeader><DialogTitle>Factura: {editInvoice ? formatInvoiceNumber(editInvoice.series, editInvoice.number) : ""}</DialogTitle></DialogHeader>
          <div className="space-y-4 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Cliente</Label><p className="font-medium">{editInvoice?.client.name}</p></div>
              <div><Label>Proyecto</Label><p className="font-medium">{editInvoice?.project.name}</p></div>
              <div><Label>Fecha</Label><p>{editInvoice && new Date(editInvoice.date).toLocaleDateString()}</p></div>
              <div><Label>Estado</Label>{editInvoice && getStatusBadge(editInvoice.status)}</div>
            </div>

            <div>
              <h5 className="font-medium mb-2">Líneas</h5>
              {editInvoice?.lines && editInvoice.lines.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Concepto</TableHead><TableHead className="text-center">Cant.</TableHead><TableHead className="text-right">P. Unit.</TableHead><TableHead className="text-center">IVA</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {editInvoice.lines.map(line => (
                      <TableRow key={line.id}>
                        <TableCell>{line.concept}</TableCell>
                        <TableCell className="text-center">{line.quantity}</TableCell>
                        <TableCell className="text-right">{line.price.toFixed(2)} €</TableCell>
                        <TableCell className="text-center">{line.vat}%</TableCell>
                        <TableCell className="text-right">{(line.quantity * line.price).toFixed(2)} €</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-sm text-muted-foreground">Sin líneas disponibles</p>
              )}
            </div>

            <div className="flex justify-end gap-6 border-t pt-4 text-right">
              <div>
                <p className="text-sm">Base: <span className="font-medium">{editInvoice?.base.toFixed(2)} €</span></p>
                <p className="text-sm">IVA: <span className="font-medium">{editInvoice?.vat.toFixed(2)} €</span></p>
                <p className="text-lg font-bold">Total: {editInvoice?.total.toFixed(2)} €</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button variant="outline" onClick={() => setEditInvoice(null)}>Cerrar</Button>
              <Button variant="outline" onClick={() => editInvoice && generateInvoicePdf(editInvoice.id)}>
                <Download className="w-4 h-4 mr-1" /> Descargar PDF
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}