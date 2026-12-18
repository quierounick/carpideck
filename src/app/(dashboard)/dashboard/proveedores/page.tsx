"use client";

import { useSession } from "next-auth/react";
import React, { useEffect, useState, useMemo, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Edit, Trash2, Search, FileText, Truck, Upload, Eye, Download, ChevronDown, ChevronUp } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Supplier {
  id: string;
  name: string;
  nif?: string;
  contact?: string;
  deliveryDays: number;
  email?: string;
  phone?: string;
  address?: string;
  _count: { purchaseOrders: number; deliveryNotes: number };
  purchaseOrders?: any[];
  deliveryNotes?: any[];
}

export default function ProveedoresPage() {
  const { data: session } = useSession();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [newSupplier, setNewSupplier] = useState({
    name: "", nif: "", contact: "", deliveryDays: "7", email: "", phone: "", address: ""
  });
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();
  const [viewSupplier, setViewSupplier] = useState<Supplier | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [uploadDialog, setUploadDialog] = useState<{ open: boolean; supplierId: string }>({ open: false, supplierId: "" });
  const [viewDeliveryNote, setViewDeliveryNote] = useState<any>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadNumber, setUploadNumber] = useState("");
  const [uploadDate, setUploadDate] = useState(new Date().toISOString().split("T")[0]);
  const [uploadPO, setUploadPO] = useState("");
  const [uploadProject, setUploadProject] = useState("");
  const [ocrResult, setOcrResult] = useState<{ text: string; confidence: number } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  // Alta manual de albarán (llegada de género -> entra a stock)
  const [manualDialog, setManualDialog] = useState<{ open: boolean; supplierId: string }>({ open: false, supplierId: "" });
  const [manualNumber, setManualNumber] = useState("");
  const [manualDate, setManualDate] = useState(new Date().toISOString().split("T")[0]);
  const [manualLines, setManualLines] = useState<{ materialId: string; description: string; quantity: string; costPrice: string }[]>([
    { materialId: "", description: "", quantity: "1", costPrice: "" },
  ]);
  const [materials, setMaterials] = useState<{ id: string; name: string; sku: string }[]>([]);
  const [isSavingManual, setIsSavingManual] = useState(false);
  const canPay = ((session?.user as any)?.permissions || []).includes("purchasing:pay");
  const canSeeCosts = ((session?.user as any)?.permissions || []).includes("analytics:view");

  // Recargar proveedor completo al abrir detalle
  useEffect(() => {
    if (viewSupplier?.id) {
      fetch(`/api/suppliers/${viewSupplier.id}`)
        .then(r => r.json())
        .then(data => {
          setViewSupplier(data);
          // Actualizar también en la lista principal para que los datos expandidos sean correctos
          setSuppliers(prev => prev.map(s => s.id === data.id ? { ...s, ...data } : s));
        })
        .catch(console.error);
    }
  }, [viewSupplier?.id]);

  useEffect(() => {
    if (!session?.user) return;
    const loadSuppliers = async () => {
      try {
        const params = new URLSearchParams();
        if (search) params.set("search", search);
        const res = await fetch(`/api/suppliers?${params}`);
        const data = await res.json();
        setSuppliers(data.suppliers || []);
      } catch (error) {
        console.error("Error cargando proveedores:", error);
      } finally {
        setIsLoaded(true);
      }
    };
    loadSuppliers();
  }, [session, search]);

  const handleCreateSupplier = async () => {
    startTransition(async () => {
      try {
        const res = await fetch("/api/suppliers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...newSupplier,
            deliveryDays: parseInt(newSupplier.deliveryDays) || 7,
          }),
        });
        if (res.ok) {
          const supplier = await res.json();
          setSuppliers([supplier, ...suppliers]);
          setShowDialog(false);
          setNewSupplier({ name: "", nif: "", contact: "", deliveryDays: "7", email: "", phone: "", address: "" });
        } else {
          const error = await res.json();
          alert("Error: " + (error.error || "Error creando proveedor"));
        }
      } catch (error) {
        console.error("Error creando proveedor:", error);
        alert("Error de conexión");
      }
    });
  };

  const handleUpdateSupplier = async () => {
    if (!editingSupplier) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/suppliers/${editingSupplier.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...editingSupplier,
            deliveryDays: parseInt(editingSupplier.deliveryDays.toString()) || 7,
          }),
        });
        if (res.ok) {
          const supplier = await res.json();
          setSuppliers(suppliers.map(s => s.id === supplier.id ? supplier : s));
          setEditingSupplier(null);
        } else {
          const error = await res.json();
          alert("Error: " + (error.error || "Error actualizando proveedor"));
        }
      } catch (error) {
        console.error("Error actualizando proveedor:", error);
        alert("Error de conexión");
      }
    });
  };

  const handleDeleteSupplier = async (id: string) => {
    if (!confirm("¿Eliminar este proveedor?")) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/suppliers/${id}`, { method: "DELETE" });
        if (res.ok) {
          setSuppliers(suppliers.filter(s => s.id !== id));
        } else {
          const error = await res.json();
          alert("Error: " + (error.error || "Error eliminando proveedor"));
        }
      } catch (error) {
        console.error("Error eliminando proveedor:", error);
        alert("Error de conexión");
      }
    });
  };

  const toggleRow = (id: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleUploadDeliveryNote = async () => {
    if (!uploadFile || !uploadNumber) {
      alert("Archivo y número son obligatorios");
      return;
    }
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("number", uploadNumber);
      formData.append("date", uploadDate);
      if (uploadPO) formData.append("purchaseOrderId", uploadPO);
      if (uploadProject) formData.append("projectId", uploadProject);

      const res = await fetch(`/api/suppliers/${uploadDialog.supplierId}/delivery-notes`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setOcrResult({ text: data.ocrText || "", confidence: data.ocrConfidence || 0 });
        setUploadDialog({ open: false, supplierId: "" });
        setUploadFile(null);
        setUploadNumber("");
        setUploadPO("");
        setUploadProject("");
        setIsUploading(false);
        // Recargar proveedor y actualizar lista principal
        const res2 = await fetch(`/api/suppliers/${uploadDialog.supplierId}`);
        const updated = await res2.json();
        setViewSupplier(updated);
        // Actualizar contador y albaranes en la tabla principal
        setSuppliers(suppliers.map(s => 
          s.id === updated.id 
            ? { ...s, _count: updated._count, deliveryNotes: updated.deliveryNotes } 
            : s
        ));
      } else {
        alert("Error: " + (data.error || "Error subiendo albarán"));
        setIsUploading(false);
      }
    } catch (error) {
      console.error("Error subiendo albarán:", error);
      alert("Error de conexión: " + (error instanceof Error ? error.message : "unknown"));
      setIsUploading(false);
    }
  };

  const filteredSuppliers = useMemo(() => suppliers, [suppliers]);

  const refreshSupplier = async (supplierId: string) => {
    const res = await fetch(`/api/suppliers/${supplierId}`);
    if (!res.ok) return;
    const updated = await res.json();
    setViewSupplier((prev) => (prev?.id === supplierId ? updated : prev));
    setSuppliers((prev) => prev.map((sup) => (sup.id === updated.id ? { ...sup, _count: updated._count, deliveryNotes: updated.deliveryNotes } : sup)));
  };

  // Fase de pago del albarán: pendiente <-> pagado (solo gerente)
  const togglePayment = async (supplierId: string, dn: any) => {
    const next = dn.paymentStatus === "PAGADO" ? "PENDIENTE" : "PAGADO";
    try {
      const res = await fetch(`/api/suppliers/${supplierId}/delivery-notes/${dn.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo cambiar la fase de pago");
      setViewDeliveryNote((prev: any) => (prev?.id === dn.id ? { ...prev, paymentStatus: next, paidAt: data.paidAt } : prev));
      await refreshSupplier(supplierId);
    } catch (e: any) {
      alert("Error: " + e.message);
    }
  };

  const paymentBadge = (dn: any) =>
    dn.paymentStatus ? (
      <Badge variant={dn.paymentStatus === "PAGADO" ? "default" : "outline"} className={dn.paymentStatus === "PAGADO" ? "bg-green-600" : "text-amber-700 border-amber-300 bg-amber-50"}>
        {dn.paymentStatus === "PAGADO" ? "Pagado" : "Pendiente de pago"}
      </Badge>
    ) : null;

  const openManualDialog = async (supplierId: string) => {
    setManualDialog({ open: true, supplierId });
    setManualNumber("");
    setManualLines([{ materialId: "", description: "", quantity: "1", costPrice: "" }]);
    try {
      const res = await fetch("/api/materials?limit=200");
      const data = await res.json();
      setMaterials(data.materials || []);
    } catch { /* el alta sigue funcionando con descripción libre */ }
  };

  const handleManualDeliveryNote = async () => {
    if (!manualNumber || manualLines.some((l) => !l.description.trim() && !l.materialId)) {
      alert("Número y descripción/material en cada línea son obligatorios");
      return;
    }
    setIsSavingManual(true);
    try {
      const res = await fetch(`/api/suppliers/${manualDialog.supplierId}/delivery-notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          number: manualNumber,
          date: manualDate,
          lines: manualLines.map((l) => ({
            materialId: l.materialId || null,
            supplierDescription: l.description.trim() || materials.find((m) => m.id === l.materialId)?.name || "",
            quantity: Number(l.quantity) || 0,
            costPrice: Number(l.costPrice) || 0,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo registrar el albarán");
      alert(`Albarán ${data.number} registrado como pendiente de pago y género sumado al stock.`);
      setManualDialog({ open: false, supplierId: "" });
      await refreshSupplier(manualDialog.supplierId);
    } catch (e: any) {
      alert("Error: " + e.message);
    } finally {
      setIsSavingManual(false);
    }
  };

  if (!session?.user) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Proveedores</h1>
        <Card><CardContent className="flex items-center justify-center h-64"><p className="text-muted-foreground">Redirigiendo al login...</p></CardContent></Card>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Proveedores</h1>
        <Card><CardContent className="flex items-center justify-center h-64"><p className="text-muted-foreground">Cargando...</p></CardContent></Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h1 className="text-3xl font-bold">Proveedores</h1>
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogTrigger asChild>
            <Button><PlusCircle className="w-4 h-4 mr-2" /> Nuevo proveedor</Button>
          </DialogTrigger>
          <DialogContent aria-label="Crear proveedor">
            <DialogHeader><DialogTitle>Crear proveedor</DialogTitle></DialogHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label htmlFor="name">Nombre *</Label>
                <Input id="name" value={newSupplier.name} onChange={e => setNewSupplier({...newSupplier, name: e.target.value})} placeholder="Maderas García SL" />
              </div>
              <div>
                <Label htmlFor="nif">NIF/CIF</Label>
                <Input id="nif" value={newSupplier.nif} onChange={e => setNewSupplier({...newSupplier, nif: e.target.value})} placeholder="B12345678" />
              </div>
              <div>
                <Label htmlFor="contact">Persona contacto</Label>
                <Input id="contact" value={newSupplier.contact} onChange={e => setNewSupplier({...newSupplier, contact: e.target.value})} placeholder="Juan García" />
              </div>
              <div>
                <Label htmlFor="deliveryDays">Días entrega</Label>
                <Input id="deliveryDays" type="number" value={newSupplier.deliveryDays} onChange={e => setNewSupplier({...newSupplier, deliveryDays: e.target.value})} placeholder="7" />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={newSupplier.email} onChange={e => setNewSupplier({...newSupplier, email: e.target.value})} placeholder="proveedor@email.com" />
              </div>
              <div>
                <Label htmlFor="phone">Teléfono</Label>
                <Input id="phone" value={newSupplier.phone} onChange={e => setNewSupplier({...newSupplier, phone: e.target.value})} placeholder="+34 9XX XXX XXX" />
              </div>
              <div className="col-span-2">
                <Label htmlFor="address">Dirección</Label>
                <Input id="address" value={newSupplier.address} onChange={e => setNewSupplier({...newSupplier, address: e.target.value})} placeholder="Calle Industrial 5, Polígono Norte" />
              </div>
              <div className="col-span-2 flex justify-end">
                <Button onClick={handleCreateSupplier} disabled={isPending || !newSupplier.name}>Crear proveedor</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input placeholder="Buscar por nombre, NIF, email..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Proveedor</TableHead>
                <TableHead>Contacto</TableHead>
                <TableHead>NIF</TableHead>
                <TableHead className="text-center">Días entr.</TableHead>
                <TableHead className="text-center">Pedidos</TableHead>
                <TableHead className="text-center">Albaranes</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSuppliers.map(supplier => {
                const isExpanded = expandedRows.has(supplier.id);
                return (
                  <React.Fragment key={supplier.id}>
                    <TableRow
                      onClick={() => toggleRow(supplier.id)}
                      className="cursor-pointer hover:bg-muted/50 transition-colors"
                    >
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {supplier._count.deliveryNotes > 0 && (
                            <Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); toggleRow(supplier.id); }} className="p-0 h-6 w-6">
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </Button>
                          )}
                          {supplier.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {supplier.contact && <div>{supplier.contact}</div>}
                          {supplier.email && <div className="text-muted-foreground">{supplier.email}</div>}
                          {supplier.phone && <div className="text-muted-foreground">{supplier.phone}</div>}
                        </div>
                      </TableCell>
                      <TableCell>{supplier.nif || <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="text-center">{supplier.deliveryDays}</TableCell>
                      <TableCell className="text-center"><Badge variant="outline">{supplier._count.purchaseOrders}</Badge></TableCell>
                      <TableCell className="text-center"><Badge variant="outline">{supplier._count.deliveryNotes}</Badge></TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); setEditingSupplier(supplier); }} title="Editar"><Edit className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); setViewSupplier(supplier); }} title="Ver detalle"><FileText className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); handleDeleteSupplier(supplier.id); }} title="Eliminar" className="text-red-600 hover:text-red-700"><Trash2 className="w-4 h-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                    {isExpanded && supplier._count.deliveryNotes > 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="p-0">
                          <div className="bg-muted/30 p-4 border-t">
                            <h5 className="font-medium mb-3 flex items-center gap-2"><FileText className="w-4 h-4" /> Albaranes recientes</h5>
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Nº</TableHead>
                                  <TableHead>Fecha</TableHead>
                                  <TableHead>Estado</TableHead>
                                  <TableHead>Pago</TableHead>
                                  <TableHead className="text-right">Total</TableHead>
                                  <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {supplier.deliveryNotes?.slice(0, 10).map(dn => (
                                  <TableRow key={dn.id}>
                                    <TableCell className="font-mono text-sm">{dn.number}</TableCell>
                                    <TableCell>{new Date(dn.date).toLocaleDateString()}</TableCell>
                                    <TableCell><Badge variant="outline" className="text-xs">{dn.status}</Badge></TableCell>
                                    <TableCell>{paymentBadge(dn)}</TableCell>
                                    <TableCell className="text-right">{dn.total !== undefined && dn.total !== null ? `€${dn.total.toFixed(2)}` : "—"}</TableCell>
                                    <TableCell className="text-right">
                                      <Button variant="ghost" size="icon" title="Ver albarán" onClick={() => setViewDeliveryNote({ ...dn, supplierId: supplier.id })}>
                                        <Eye className="w-4 h-4" />
                                      </Button>
                                      {canPay && dn.paymentStatus && (
                                        <Button variant="outline" size="sm" onClick={() => togglePayment(supplier.id, dn)}>
                                          {dn.paymentStatus === "PAGADO" ? "Volver a pendiente" : "Marcar pagado"}
                                        </Button>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                            {supplier._count.deliveryNotes > 10 && (
                              <p className="text-xs text-muted-foreground mt-2 text-right">
                                Mostrando 10 de {supplier._count.deliveryNotes} albaranes. Click en "Ver detalle" para ver todos.
                              </p>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })}
              {filteredSuppliers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No hay proveedores. Crea uno nuevo.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!editingSupplier} onOpenChange={open => !open && setEditingSupplier(null)}>
        <DialogContent aria-label="Editar proveedor">
          <DialogHeader><DialogTitle>Editar proveedor</DialogTitle></DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="col-span-2"><Label htmlFor="editName">Nombre *</Label><Input id="editName" value={editingSupplier?.name || ""} onChange={e => setEditingSupplier({...editingSupplier!, name: e.target.value})} /></div>
            <div><Label htmlFor="editNif">NIF/CIF</Label><Input id="editNif" value={editingSupplier?.nif || ""} onChange={e => setEditingSupplier({...editingSupplier!, nif: e.target.value})} /></div>
            <div><Label htmlFor="editContact">Persona contacto</Label><Input id="editContact" value={editingSupplier?.contact || ""} onChange={e => setEditingSupplier({...editingSupplier!, contact: e.target.value})} /></div>
            <div><Label htmlFor="editDeliveryDays">Días entrega</Label><Input id="editDeliveryDays" type="number" value={editingSupplier?.deliveryDays || 7} onChange={e => setEditingSupplier({...editingSupplier!, deliveryDays: parseInt(e.target.value) || 7})} /></div>
            <div><Label htmlFor="editEmail">Email</Label><Input id="editEmail" type="email" value={editingSupplier?.email || ""} onChange={e => setEditingSupplier({...editingSupplier!, email: e.target.value})} /></div>
            <div><Label htmlFor="editPhone">Teléfono</Label><Input id="editPhone" value={editingSupplier?.phone || ""} onChange={e => setEditingSupplier({...editingSupplier!, phone: e.target.value})} /></div>
            <div className="col-span-2"><Label htmlFor="editAddress">Dirección</Label><Input id="editAddress" value={editingSupplier?.address || ""} onChange={e => setEditingSupplier({...editingSupplier!, address: e.target.value})} /></div>
            <div className="col-span-2 flex justify-end gap-2"><Button variant="outline" onClick={() => setEditingSupplier(null)}>Cancelar</Button><Button onClick={handleUpdateSupplier} disabled={isPending}>Guardar</Button></div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewSupplier} onOpenChange={open => !open && setViewSupplier(null)}>
        <DialogContent className="max-h-[80vh] overflow-y-auto" aria-label="Detalle de proveedor">
          <DialogHeader><DialogTitle className="flex flex-wrap gap-3 items-center justify-between"><span>{viewSupplier?.name}</span><Badge variant="outline">{viewSupplier?._count.purchaseOrders} pedidos / {viewSupplier?._count.deliveryNotes} albaranes</Badge></DialogTitle></DialogHeader>
          {viewSupplier && (
            <div className="space-y-6">
              <div className="flex justify-end gap-2 mb-4">
                <Button variant="outline" onClick={() => openManualDialog(viewSupplier.id)}>
                  <PlusCircle className="w-4 h-4 mr-2" /> Registrar llegada
                </Button>
                <Button variant="outline" onClick={() => setUploadDialog({ open: true, supplierId: viewSupplier.id })}>
                  <Upload className="w-4 h-4 mr-2" /> Subir albarán
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div><span className="font-medium">NIF:</span> {viewSupplier.nif || "—"}</div>
                <div><span className="font-medium">Contacto:</span> {viewSupplier.contact || "—"}</div>
                <div><span className="font-medium">Días entrega:</span> {viewSupplier.deliveryDays}</div>
                <div><span className="font-medium">Email:</span> {viewSupplier.email || "—"}</div>
                <div className="col-span-2"><span className="font-medium">Teléfono:</span> {viewSupplier.phone || "—"}</div>
                <div className="col-span-2"><span className="font-medium">Dirección:</span> {viewSupplier.address || "—"}</div>
              </div>
              {viewSupplier.purchaseOrders && viewSupplier.purchaseOrders.length > 0 && (
                <div><h4 className="font-medium mb-2 flex items-center gap-2"><Truck className="w-4 h-4" /> Pedidos recientes</h4>
                  <Table><TableHeader><TableRow><TableHead>Nº</TableHead><TableHead>Fecha</TableHead><TableHead>Estado</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader><TableBody>
                    {viewSupplier.purchaseOrders.slice(0, 5).map(po => (<TableRow key={po.id}><TableCell>{po.number}</TableCell><TableCell>{new Date(po.date).toLocaleDateString()}</TableCell><TableCell><Badge variant="outline">{po.status}</Badge></TableCell><TableCell className="text-right">{po.total !== undefined && po.total !== null ? `€${po.total.toFixed(2)}` : "—"}</TableCell></TableRow>))}
                  </TableBody></Table>
                </div>
              )}
              {viewSupplier.deliveryNotes && viewSupplier.deliveryNotes.length > 0 && (
                <div><h4 className="font-medium mb-2 flex items-center gap-2"><FileText className="w-4 h-4" /> Albaranes recientes</h4>
                  <Table><TableHeader><TableRow><TableHead>Nº</TableHead><TableHead>Fecha</TableHead><TableHead>Estado</TableHead><TableHead>Pago</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Acciones</TableHead></TableRow></TableHeader><TableBody>
                    {viewSupplier.deliveryNotes.slice(0, 10).map(dn => (
                      <TableRow key={dn.id}>
                        <TableCell>{dn.number}</TableCell>
                        <TableCell>{new Date(dn.date).toLocaleDateString()}</TableCell>
                        <TableCell><Badge variant="outline">{dn.status}</Badge></TableCell>
                        <TableCell>{paymentBadge(dn)}</TableCell>
                        <TableCell className="text-right">{dn.total !== undefined && dn.total !== null ? `€${dn.total.toFixed(2)}` : "—"}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" title="Ver albarán" onClick={() => setViewDeliveryNote({ ...dn, supplierId: viewSupplier.id })}><Eye className="w-4 h-4" /></Button>
                          {canPay && dn.paymentStatus && (
                            <Button variant="outline" size="sm" onClick={() => togglePayment(viewSupplier.id, dn)}>
                              {dn.paymentStatus === "PAGADO" ? "Volver a pendiente" : "Marcar pagado"}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody></Table>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Subir Albarán con OCR */}
      <Dialog open={uploadDialog.open} onOpenChange={open => !open && setUploadDialog({ open: false, supplierId: "" })}>
        <DialogContent aria-label="Subir albarán de proveedor">
          <DialogHeader>
            <DialogTitle>Subir albarán de proveedor</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="dnFile">Archivo (PDF/Imagen) *</Label>
              <Input
                id="dnFile"
                type="file"
                accept=".pdf,image/*"
                onChange={e => setUploadFile(e.target.files?.[0] || null)}
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="dnNumber">Nº albarán *</Label>
                <Input id="dnNumber" value={uploadNumber} onChange={e => setUploadNumber(e.target.value)} placeholder="ALB-2024-001" />
              </div>
              <div>
                <Label htmlFor="dnDate">Fecha *</Label>
                <Input id="dnDate" type="date" value={uploadDate} onChange={e => setUploadDate(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="dnPO">Pedido de compra (opcional)</Label>
                <Select value={uploadPO || "none"} onValueChange={v => setUploadPO(v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar pedido" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Sin pedido —</SelectItem>
                    {viewSupplier?.purchaseOrders?.map(po => (
                      <SelectItem key={po.id} value={po.id}>{po.number}{po.total !== undefined && po.total !== null ? ` - €${po.total.toFixed(2)}` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="dnProject">Proyecto (opcional)</Label>
                <Input id="dnProject" value={uploadProject} onChange={e => setUploadProject(e.target.value)} placeholder="ID proyecto" />
              </div>
            </div>

            {ocrResult && (
              <div className="p-4 bg-muted rounded-lg border">
                <h5 className="font-medium mb-2">Resultado OCR (Confianza: {ocrResult.confidence.toFixed(1)}%)</h5>
                <pre className="text-xs whitespace-pre-wrap max-h-40 overflow-auto bg-background p-2 rounded">{ocrResult.text}</pre>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setUploadDialog({ open: false, supplierId: "" })}>Cancelar</Button>
              <Button onClick={handleUploadDeliveryNote} disabled={isUploading || !uploadFile || !uploadNumber}>
                {isUploading ? "Procesando..." : "Subir y procesar OCR"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Registrar llegada de género (alta manual de albarán) */}
      <Dialog open={manualDialog.open} onOpenChange={open => !open && setManualDialog({ open: false, supplierId: "" })}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto" aria-label="Registrar llegada de género">
          <DialogHeader>
            <DialogTitle>Registrar llegada de género</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              El albarán queda en fase <strong>pendiente de pago</strong> y las cantidades
              se suman al stock automáticamente. Si un material no existe, se crea en el catálogo.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="manualNumber">Nº albarán *</Label>
                <Input id="manualNumber" value={manualNumber} onChange={e => setManualNumber(e.target.value)} placeholder="ALB-PROV-2026-001" />
              </div>
              <div>
                <Label htmlFor="manualDate">Fecha</Label>
                <Input id="manualDate" type="date" value={manualDate} onChange={e => setManualDate(e.target.value)} />
              </div>
            </div>
            {manualLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4">
                  <Label className="text-xs">Material existente</Label>
                  <Select value={line.materialId || "none"} onValueChange={v => setManualLines(manualLines.map((l, i) => i === idx ? { ...l, materialId: v === "none" ? "" : v } : l))}>
                    <SelectTrigger><SelectValue placeholder="— Nuevo / descripción —" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Nuevo / descripción —</SelectItem>
                      {materials.map(m => <SelectItem key={m.id} value={m.id}>{m.name} ({m.sku})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-4">
                  <Label className="text-xs">Descripción en el albarán</Label>
                  <Input value={line.description} onChange={e => setManualLines(manualLines.map((l, i) => i === idx ? { ...l, description: e.target.value } : l))} placeholder="Tablero melamina blanco 19mm" />
                </div>
                <div className="col-span-2">
                  <Label className="text-xs">Cantidad</Label>
                  <Input type="number" min="0" step="any" value={line.quantity} onChange={e => setManualLines(manualLines.map((l, i) => i === idx ? { ...l, quantity: e.target.value } : l))} />
                </div>
                {canSeeCosts && (
                  <div className="col-span-2">
                    <Label className="text-xs">Coste ud. (€)</Label>
                    <Input type="number" min="0" step="0.01" value={line.costPrice} onChange={e => setManualLines(manualLines.map((l, i) => i === idx ? { ...l, costPrice: e.target.value } : l))} />
                  </div>
                )}
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setManualLines([...manualLines, { materialId: "", description: "", quantity: "1", costPrice: "" }])}>
              <PlusCircle className="w-4 h-4 mr-2" /> Añadir línea
            </Button>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setManualDialog({ open: false, supplierId: "" })}>Cancelar</Button>
              <Button onClick={handleManualDeliveryNote} disabled={isSavingManual || !manualNumber}>
                {isSavingManual ? "Registrando..." : "Registrar y sumar a stock"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Ver Albarán */}
      <Dialog open={!!viewDeliveryNote} onOpenChange={open => !open && setViewDeliveryNote(null)}>
        <DialogContent aria-label="Ver albarán">
          <DialogHeader>
            <DialogTitle>Albarán: {viewDeliveryNote?.number || "—"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Proveedor</Label>
                <p className="font-medium">{viewDeliveryNote?.supplier?.name || "—"}</p>
              </div>
              <div>
                <Label>Fecha</Label>
                <p>{viewDeliveryNote?.date ? new Date(viewDeliveryNote.date).toLocaleDateString() : "—"}</p>
              </div>
              <div>
                <Label>Estado</Label>
                <p><Badge variant="outline">{viewDeliveryNote?.status}</Badge></p>
              </div>
              {viewDeliveryNote?.paymentStatus && (
                <div>
                  <Label>Pago</Label>
                  <p className="flex items-center gap-2">
                    {paymentBadge(viewDeliveryNote)}
                    {viewDeliveryNote.paidAt && <span className="text-xs text-muted-foreground">{new Date(viewDeliveryNote.paidAt).toLocaleDateString()}</span>}
                  </p>
                </div>
              )}
              <div>
                <Label>Total</Label>
                <p className="font-bold">€{viewDeliveryNote?.total?.toFixed(2) || "0.00"}</p>
              </div>
            </div>

            {viewDeliveryNote?.ocrText && (
              <div className="p-4 bg-muted rounded-lg border">
                <h5 className="font-medium mb-2 flex items-center gap-2">
                  <FileText className="w-4 h-4" /> Texto OCR (Confianza: {viewDeliveryNote.ocrConfidence?.toFixed(1)}%)
                </h5>
                <pre className="text-xs whitespace-pre-wrap max-h-60 overflow-auto bg-background p-2 rounded">{viewDeliveryNote.ocrText}</pre>
              </div>
            )}

            {viewDeliveryNote?.lines?.length > 0 && (
              <div>
                <h5 className="font-medium mb-2 flex items-center gap-2">
                  <FileText className="w-4 h-4" /> Líneas ({viewDeliveryNote.lines.length})
                </h5>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Descripción</TableHead>
                      <TableHead className="text-center">Cant.</TableHead>
                      <TableHead className="text-center">Und.</TableHead>
                      <TableHead className="text-right">P. Unit.</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {viewDeliveryNote.lines.map((line: any, idx: number) => (
                      <TableRow key={line.id || idx}>
                        <TableCell>{line.supplierDescription || line.description || "—"}</TableCell>
                        <TableCell className="text-center">{line.quantity}</TableCell>
                        <TableCell className="text-center">{line.unit || "UD"}</TableCell>
                        <TableCell className="text-right">€{line.costPrice?.toFixed(2) || "0.00"}</TableCell>
                        <TableCell className="text-right">€{(line.quantity * (line.costPrice || 0)).toFixed(2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="flex justify-end gap-2">
              {canPay && viewDeliveryNote?.paymentStatus && viewDeliveryNote?.supplierId && (
                <Button variant="outline" onClick={() => togglePayment(viewDeliveryNote.supplierId, viewDeliveryNote)}>
                  {viewDeliveryNote.paymentStatus === "PAGADO" ? "Volver a pendiente" : "Marcar pagado"}
                </Button>
              )}
              <Button variant="outline" onClick={() => setViewDeliveryNote(null)}>Cerrar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}