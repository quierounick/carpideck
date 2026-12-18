"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDate, formatInvoiceNumber } from "@/lib/utils";
import { Plus, Search, Edit, Trash2, Eye, Send, Check, X, Loader2, FileText, ArrowLeft, ChevronDown, ChevronUp, Receipt, Copy, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";

type QuoteStatus = "BORRADOR" | "ENVIADO" | "ACEPTADO" | "RECHAZADO";

interface Client {
  id: string;
  name: string;
  nif?: string;
  email?: string | null;
}

interface Material {
  id: string;
  name: string;
  sku: string;
  costPrice: number;
}

interface QuoteLine {
  id?: string;
  type: string;
  description: string;
  materialId?: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  unitCost: number;
  width?: number | null;
  height?: number | null;
  sortOrder: number;
}

interface Quote {
  id: string;
  number: string;
  client: Client;
  date: string;
  validUntil?: string;
  conditions?: string;
  vatRate: number;
  total: number;
  status: QuoteStatus;
  _count?: { lines: number };
  lines?: QuoteLine[];
}

const STATUS_LABELS: Record<QuoteStatus, string> = {
  BORRADOR: "Borrador",
  ENVIADO: "Enviado",
  ACEPTADO: "Aceptado",
  RECHAZADO: "Rechazado",
};

const STATUS_COLORS: Record<QuoteStatus, string> = {
  BORRADOR: "bg-gray-100 text-gray-700",
  ENVIADO: "bg-blue-100 text-blue-700",
  ACEPTADO: "bg-green-100 text-green-700",
  RECHAZADO: "bg-red-100 text-red-700",
};

const LINE_TYPES = [
  { value: "PARTIDA", label: "Partida" },
  { value: "MATERIAL", label: "Material" },
  { value: "MANO_OBRA", label: "Mano de obra" },
  { value: "MEDICION", label: "Medición" },
];

const UNITS = ["UD", "M2", "ML", "KG", "HORA"];

function PresupuestosPage() {
  const searchParams = useSearchParams();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<QuoteStatus | "all">("all");

  // Dialog estados
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // Envío por correo (plantilla de empresa; el envío real llegará más adelante)
  const [emailQuote, setEmailQuote] = useState<Quote | null>(null);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    clientId: "",
    date: new Date().toISOString().split("T")[0],
    validUntil: "",
    conditions: "",
    vatRate: 21,
    lines: [] as QuoteLine[],
  });

  // Open dialog if ?new=true
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      openCreateDialog();
    }
  }, [searchParams]);

  // Fetch initial data
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [quotesRes, clientsRes, materialsRes, configRes] = await Promise.all([
        fetch("/api/quotes"),
        fetch("/api/clients"),
        fetch("/api/materials"),
        fetch("/api/config"),
      ]);
      if (configRes.ok) {
        const configData = await configRes.json();
        if (configData.organization?.name) setCompanyName(configData.organization.name);
      }

      const quotesData = await quotesRes.json();
      const clientsData = await clientsRes.json();
      const materialsData = await materialsRes.json();

      if (quotesData.quotes) setQuotes(quotesData.quotes);
      if (clientsData.clients) setClients(clientsData.clients);
      if (materialsData.materials) setMaterials(materialsData.materials);
    } catch (error) {
      toast({ title: "Error", description: "No se pudieron cargar los datos", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const filteredQuotes = quotes.filter((q) => {
    const matchesSearch = q.number.toLowerCase().includes(search.toLowerCase()) ||
      q.client.name.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = filterStatus === "all" || q.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const resetForm = () => {
    setFormData({
      clientId: "",
      date: new Date().toISOString().split("T")[0],
      validUntil: "",
      conditions: "",
      vatRate: 21,
      lines: [],
    });
    setEditingQuote(null);
  };

  const openCreateDialog = async () => {
    // Refrescar clientes antes de abrir
    try {
      const res = await fetch("/api/clients?limit=200");
      if (res.ok) {
        const data = await res.json();
        setClients(data.clients || data);
      }
    } catch {}
    
    resetForm();
    // Añadir primera línea vacía
    setFormData((prev) => ({
      ...prev,
      lines: [{ type: "PARTIDA", description: "", quantity: 1, unit: "UD", unitPrice: 0, unitCost: 0, sortOrder: 0 }],
    }));
    setIsDialogOpen(true);
  };

  const openEditDialog = async (quote: Quote) => {
    // Refrescar clientes
    try {
      const res = await fetch("/api/clients?limit=200");
      if (res.ok) {
        const data = await res.json();
        setClients(data.clients || data);
      }
    } catch {}
    
    setEditingQuote(quote);
    setFormData({
      clientId: quote.client.id,
      date: quote.date.split("T")[0],
      validUntil: quote.validUntil?.split("T")[0] || "",
      conditions: quote.conditions || "",
      vatRate: quote.vatRate,
      lines: [],
    });
    // Cargar líneas del presupuesto
    fetch(`/api/quotes/${quote.id}`)
      .then((r) => r.json())
      .then((data) => {
        setFormData((prev) => ({
          ...prev,
          lines: data.lines.map((l: any, idx: number) => ({
            id: l.id,
            type: l.type,
            description: l.description,
            materialId: l.materialId || undefined,
            quantity: l.quantity,
            unit: l.unit,
            unitPrice: l.unitPrice,
            unitCost: l.unitCost,
            width: l.width,
            height: l.height,
            sortOrder: idx,
          })),
        }));
      });
    setIsDialogOpen(true);
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    resetForm();
  };

  const updateLine = (index: number, field: keyof QuoteLine, value: any) => {
    setFormData((prev) => ({
      ...prev,
      lines: prev.lines.map((l, i) => (i === index ? { ...l, [field]: value } : l)),
    }));
  };

  const addLine = () => {
    setFormData((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        { type: "PARTIDA", description: "", quantity: 1, unit: "UD", unitPrice: 0, unitCost: 0, sortOrder: prev.lines.length },
      ],
    }));
  };

  const removeLine = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      lines: prev.lines.filter((_, i) => i !== index).map((l, i) => ({ ...l, sortOrder: i })),
    }));
  };

  const getLineTotal = (line: QuoteLine) => line.quantity * line.unitPrice;

  const getSubtotal = () => formData.lines.reduce((sum, l) => sum + getLineTotal(l), 0);
  const getVat = () => getSubtotal() * (formData.vatRate / 100);
  const getTotal = () => getSubtotal() + getVat();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.clientId || formData.lines.length === 0) {
      toast({ title: "Error", description: "Cliente y al menos una línea son obligatorios", variant: "destructive" });
      return;
    }
    // Filtrar líneas con contenido real (descripción o cantidad > 0)
    const linesWithContent = formData.lines.filter(l => l.description.trim() || l.quantity > 0);
    if (linesWithContent.length === 0) {
      toast({ title: "Error", description: "Añade al menos una línea con descripción y cantidad", variant: "destructive" });
      return;
    }
    if (linesWithContent.some((l) => !l.description.trim() || l.quantity <= 0 || l.unitPrice < 0)) {
      toast({ title: "Error", description: "Todas las líneas deben tener descripción, cantidad > 0 y precio ≥ 0", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        clientId: formData.clientId,
        date: formData.date,
        validUntil: formData.validUntil || null,
        conditions: formData.conditions,
        vatRate: formData.vatRate,
        lines: formData.lines
          .filter(l => l.description.trim() || l.quantity > 0)
          .map((l) => ({
          type: l.type,
          description: l.description,
          materialId: l.materialId,
          quantity: l.quantity,
          unit: l.unit,
          unitPrice: l.unitPrice,
          unitCost: l.unitCost,
          width: l.width,
          height: l.height,
        })),
      };

      const url = editingQuote ? `/api/quotes/${editingQuote.id}` : "/api/quotes";
      const method = editingQuote ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Error al guardar");

      toast({ title: "Éxito", description: editingQuote ? "Presupuesto actualizado" : "Presupuesto creado", variant: "success" });
      closeDialog();
      loadData();
    } catch (error) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "No se pudo guardar", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  // Plantilla de correo de la empresa para enviar el presupuesto.
  // De momento se abre en el cliente de correo del usuario (mailto) o se
  // copia el texto; el envío directo desde Carpideck llegará más adelante.
  const openEmailDialog = (quote: Quote) => {
    const company = companyName || "nuestro taller";
    const validUntil = quote.validUntil
      ? `\nLa oferta es válida hasta el ${formatDate(quote.validUntil)}.`
      : "";
    const conditions = quote.conditions ? `\n\nCondiciones: ${quote.conditions}` : "";
    setEmailSubject(`Presupuesto ${quote.number} — ${company}`);
    setEmailBody(
      `Hola ${quote.client.name}:\n\n` +
      `Te enviamos el presupuesto ${quote.number} por un importe total de ${formatCurrency(quote.total)} (IVA incluido).${validUntil}${conditions}\n\n` +
      `Si te encaja, respóndenos a este correo y nos ponemos manos a la obra. ` +
      `Y si quieres ajustar alguna partida, lo vemos sin compromiso.\n\n` +
      `Un saludo,\n${company}`
    );
    setEmailQuote(quote);
  };

  const copyEmailText = async () => {
    try {
      await navigator.clipboard.writeText(`Asunto: ${emailSubject}\n\n${emailBody}`);
      toast({ title: "Copiado", description: "Asunto y texto copiados al portapapeles", variant: "success" });
    } catch {
      toast({ title: "Error", description: "No se pudo copiar", variant: "destructive" });
    }
  };

  const markAsSent = async () => {
    if (!emailQuote) return;
    await changeStatus(emailQuote, "ENVIADO");
    setEmailQuote(null);
  };

  const changeStatus = async (quote: Quote, newStatus: QuoteStatus) => {
    if (!confirm(`¿Cambiar estado de "${quote.number}" a ${STATUS_LABELS[newStatus]}?`)) return;

    try {
      const res = await fetch(`/api/quotes/${quote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) throw new Error("Error al cambiar estado");

      toast({ title: "Estado actualizado", description: `Ahora en ${STATUS_LABELS[newStatus]}`, variant: "success" });
      loadData();
    } catch (error) {
      toast({ title: "Error", description: "No se pudo cambiar el estado", variant: "destructive" });
    }
  };

  const generatePdf = async (quoteId: string, type: "quote" | "delivery-note" | "invoice" | "cut-plan") => {
    try {
      const res = await fetch(`/api/pdf?type=${type}&id=${quoteId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error generando PDF");

      // Abrir PDF en nueva pestaña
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

  const deleteQuote = async (quote: Quote) => {
    if (!confirm(`¿Eliminar presupuesto "${quote.number}"?`)) return;
    if (quote.status !== "BORRADOR") {
      toast({ title: "No permitido", description: "Solo se pueden eliminar borradores", variant: "destructive" });
      return;
    }

    try {
      const res = await fetch(`/api/quotes/${quote.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error al eliminar");

      toast({ title: "Eliminado", description: "Presupuesto borrado", variant: "success" });
      loadData();
    } catch (error) {
      toast({ title: "Error", description: "No se pudo eliminar", variant: "destructive" });
    }
  };

  const convertToInvoice = async (quote: Quote) => {
    if (!confirm(`¿Convertir presupuesto "${quote.number}" en factura?`)) return;

    try {
      // Llamar API para convertir
      const res = await fetch(`/api/quotes/${quote.id}/convert-to-invoice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          series: "A",
          lines: quote.lines?.map(l => ({
            quoteLineId: l.id,
            concept: l.description,
            quantity: l.quantity,
            price: l.unitPrice,
            vat: 21,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al convertir");

      toast({ title: "Factura creada", description: `Factura ${formatInvoiceNumber(data.invoice?.series, data.invoice?.number || "")} generada`, variant: "success" });
      loadData();
      // Navegar a facturación
      window.location.href = "/dashboard/facturacion";
    } catch (error) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "No se pudo convertir", variant: "destructive" });
    }
  };

  // Cliente select options
  const clientOptions = clients.map((c) => (
    <SelectItem key={c.id} value={c.id}>{c.name} {c.nif ? `(${c.nif})` : ""}</SelectItem>
  ));

  // Material select options
  const materialOptions = materials.map((m) => (
    <SelectItem key={m.id} value={m.id}>{m.name} ({m.sku}) - Coste: {formatCurrency(m.costPrice)}</SelectItem>
  ));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">Presupuestos</h1>
          <p className="text-muted-foreground">Gestión de ofertas y su ciclo de vida</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog}>
              <Plus className="h-4 w-4 mr-2" /> Nuevo presupuesto
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" aria-label="Gestión de presupuesto">
            <DialogHeader>
              <DialogTitle>{editingQuote ? "Editar presupuesto" : "Nuevo presupuesto"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="grid gap-4 py-4">
                {/* Cliente y fechas */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:grid-cols-4">
                  <div>
                    <Label>Cliente *</Label>
                    <Select value={formData.clientId} onValueChange={(v) => setFormData({ ...formData, clientId: v })}>
                      <SelectTrigger><SelectValue placeholder="Seleccionar cliente" /></SelectTrigger>
                      <SelectContent>{clientOptions}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Fecha *</Label>
                    <Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} />
                  </div>
                  <div>
                    <Label>Válido hasta</Label>
                    <Input type="date" value={formData.validUntil} onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })} />
                  </div>
                  <div>
                    <Label>IVA (%)</Label>
                    <Select value={formData.vatRate.toString()} onValueChange={(v) => setFormData({ ...formData, vatRate: parseInt(v) })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="4">4%</SelectItem>
                        <SelectItem value="10">10%</SelectItem>
                        <SelectItem value="21">21%</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Condiciones</Label>
                  <Input value={formData.conditions} onChange={(e) => setFormData({ ...formData, conditions: e.target.value })} placeholder="Condiciones de pago, entrega, etc." />
                </div>

                {/* Líneas */}
                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <Label className="mb-0">Líneas del presupuesto</Label>
                    <Button type="button" variant="outline" size="sm" onClick={addLine}>
                      <Plus className="h-4 w-4 mr-1" /> Añadir línea
                    </Button>
                  </div>
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {formData.lines.map((line, idx) => (
                      <Card key={idx} className="p-3">
                        <div className="grid grid-cols-12 gap-2 items-end">
                          <div className="col-span-12 md:col-span-2">
                            <Label className="text-xs">Tipo</Label>
                            <Select value={line.type} onValueChange={(v) => updateLine(idx, "type", v)}>
                              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {LINE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="col-span-12 md:col-span-3">
                            <Label className="text-xs">Descripción *</Label>
                            <Input
                              value={line.description}
                              onChange={(e) => updateLine(idx, "description", e.target.value)}
                              placeholder="Descripción de la partida"
                            />
                          </div>
                          <div className="col-span-12 md:col-span-2">
                            <Label className="text-xs">Material (opcional)</Label>
                            <Select value={line.materialId || ""} onValueChange={(v) => updateLine(idx, "materialId", v || undefined)}>
                              <SelectTrigger className="h-8"><SelectValue placeholder="Sin material" /></SelectTrigger>
                              <SelectContent>{materialOptions}</SelectContent>
                            </Select>
                          </div>
                          <div className="col-span-12 md:col-span-1">
                            <Label className="text-xs">Cant. *</Label>
                            <Input
                              type="number" step="0.01" min="0.01"
                              value={line.quantity}
                              onChange={(e) => updateLine(idx, "quantity", parseFloat(e.target.value) || 0)}
                            />
                          </div>
                          <div className="col-span-12 md:col-span-1">
                            <Label className="text-xs">Und.</Label>
                            <Select value={line.unit} onValueChange={(v) => updateLine(idx, "unit", v)}>
                              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="col-span-12 md:col-span-2">
                            <Label className="text-xs">P. Unit. (€) *</Label>
                            <Input
                              type="number" step="0.01" min="0"
                              value={line.unitPrice}
                              onChange={(e) => updateLine(idx, "unitPrice", parseFloat(e.target.value) || 0)}
                            />
                          </div>
                          <div className="col-span-12 md:col-span-1">
                            <Label className="text-xs">Total</Label>
                            <Input value={formatCurrency(getLineTotal(line))} readOnly className="bg-muted" />
                          </div>
                          <div className="col-span-12 md:col-span-1">
                            <Button type="button" variant="ghost" size="icon" onClick={() => removeLine(idx)} className="text-destructive hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>

                {/* Totales */}
                <div className="border-t pt-4">
                  <div className="grid grid-cols-3 gap-4 md:grid-cols-4 md:col-start-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">Subtotal</Label>
                      <Input value={formatCurrency(getSubtotal())} readOnly className="bg-muted font-medium" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">IVA ({formData.vatRate}%)</Label>
                      <Input value={formatCurrency(getVat())} readOnly className="bg-muted font-medium" />
                    </div>
                    <div className="md:col-span-2">
                      <Label className="text-xs text-muted-foreground">TOTAL</Label>
                      <Input value={formatCurrency(getTotal())} readOnly className="bg-muted font-bold text-lg" />
                    </div>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeDialog}>Cancelar</Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  {editingQuote ? "Actualizar" : "Crear"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por número o cliente..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as QuoteStatus | "all")}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="Estado" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="BORRADOR">Borrador</SelectItem>
                <SelectItem value="ENVIADO">Enviado</SelectItem>
                <SelectItem value="ACEPTADO">Aceptado</SelectItem>
                <SelectItem value="RECHAZADO">Rechazado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tabla */}
      <Card>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-walnut" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Líneas</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredQuotes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                      Sin presupuestos registrados
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredQuotes.map((q) => {
                    const subtotal = q.total / (1 + q.vatRate / 100);
                    return (
                      <TableRow key={q.id}>
                        <TableCell className="font-medium">{q.number}</TableCell>
                        <TableCell>{q.client.name}</TableCell>
                        <TableCell>{formatDate(q.date)}</TableCell>
                        <TableCell>{q._count?.lines || q.lines?.length || 0}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatCurrency(subtotal)}</TableCell>
                        <TableCell className="text-right tabular-nums font-medium">{formatCurrency(q.total)}</TableCell>
                        <TableCell>
                          <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_COLORS[q.status])}>
                            {STATUS_LABELS[q.status]}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => openEditDialog(q)} title="Editar">
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => generatePdf(q.id, "quote")} title="PDF">
                              <FileText className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => openEmailDialog(q)} title="Enviar por correo">
                              <Send className="h-4 w-4" />
                            </Button>
                            {q.status === "ENVIADO" && (
                              <>
                                <Button variant="ghost" size="icon" onClick={() => changeStatus(q, "ACEPTADO")} title="Aceptar" className="text-green-600 hover:text-green-600">
                                  <Check className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => changeStatus(q, "RECHAZADO")} title="Rechazar" className="text-red-600 hover:text-red-600">
                                  <X className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            {(q.status === "ACEPTADO" || q.status === "ENVIADO") && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => convertToInvoice(q)}
                                title="Facturar"
                                className="text-blue-600 hover:text-blue-600"
                              >
                                <Receipt className="h-4 w-4" />
                              </Button>
                            )}
                            {q.status === "RECHAZADO" && (
                              <Button variant="ghost" size="icon" onClick={() => changeStatus(q, "BORRADOR")} title="Volver a borrador">
                                <ArrowLeft className="h-4 w-4" />
                              </Button>
                            )}
                            {q.status === "BORRADOR" && (
                              <Button variant="ghost" size="icon" onClick={() => deleteQuote(q)} title="Eliminar" className="text-destructive hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Enviar presupuesto por correo (plantilla de empresa) */}
      <Dialog open={!!emailQuote} onOpenChange={(open) => !open && setEmailQuote(null)}>
        <DialogContent className="max-w-lg" aria-label="Enviar presupuesto por correo">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" /> Enviar presupuesto {emailQuote?.number}
            </DialogTitle>
          </DialogHeader>
          {emailQuote && (
            <div className="space-y-4">
              <div>
                <Label>Para</Label>
                {emailQuote.client.email ? (
                  <Input value={`${emailQuote.client.name} <${emailQuote.client.email}>`} readOnly className="bg-muted" />
                ) : (
                  <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded p-3">
                    {emailQuote.client.name} no tiene correo registrado. Añádelo en Clientes
                    para poder enviarle el presupuesto, o copia el texto y pásaselo por otro canal.
                  </p>
                )}
              </div>
              <div>
                <Label>Asunto</Label>
                <Input value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} />
              </div>
              <div>
                <Label>Mensaje</Label>
                <Textarea value={emailBody} onChange={(e) => setEmailBody(e.target.value)} rows={10} />
              </div>
              <p className="text-xs text-muted-foreground">
                Se abrirá tu programa de correo con el mensaje preparado; adjunta el PDF del
                presupuesto antes de enviarlo. El envío directo desde Carpideck llegará más adelante.
              </p>
              <DialogFooter className="flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={copyEmailText}>
                  <Copy className="h-4 w-4 mr-2" /> Copiar texto
                </Button>
                <Button type="button" variant="outline" onClick={() => generatePdf(emailQuote.id, "quote")}>
                  <FileText className="h-4 w-4 mr-2" /> PDF
                </Button>
                {emailQuote.client.email && (
                  <Button type="button" asChild>
                    <a href={`mailto:${emailQuote.client.email}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`}>
                      <Send className="h-4 w-4 mr-2" /> Abrir en mi correo
                    </a>
                  </Button>
                )}
                {emailQuote.status === "BORRADOR" && (
                  <Button type="button" variant="secondary" onClick={markAsSent}>
                    Marcar como enviado
                  </Button>
                )}
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Resumen */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-4"><FileText className="h-8 w-8 text-walnut" /><div><p className="text-sm text-muted-foreground">Total</p><p className="text-2xl font-bold">{quotes.length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-4"><FileText className="h-8 w-8 text-blue-600" /><div><p className="text-sm text-muted-foreground">Borradores</p><p className="text-2xl font-bold text-blue-600">{quotes.filter(q => q.status === "BORRADOR").length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-4"><FileText className="h-8 w-8 text-green-600" /><div><p className="text-sm text-muted-foreground">Aceptados</p><p className="text-2xl font-bold text-green-600">{quotes.filter(q => q.status === "ACEPTADO").length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-4"><FileText className="h-8 w-8 text-amber-600" /><div><p className="text-sm text-muted-foreground">Valor total</p><p className="text-2xl font-bold">{formatCurrency(quotes.reduce((s, q) => s + q.total, 0))}</p></div></div></CardContent></Card>
      </div>
    </div>
  );
}

export default PresupuestosPage;