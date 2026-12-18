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
import { formatCurrency, formatNumber } from "@/lib/utils";
import { Plus, Search, Upload, Eye, Package, AlertTriangle, Check, X, Loader2, Image as ImageIcon, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";

interface Material {
  id: string;
  name: string;
  sku: string;
  type: string;
  unit: string;
  stock: number;
  minStock: number;
  // Solo viene si el login puede ver cifras; el taller ve cantidades.
  costPrice?: number;
}

interface StockMovement {
  id: string;
  type: string;
  quantity: number;
  reference?: string | null;
  date: string;
  material: { name: string; unit: string };
}

interface ParsedLine {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  reference?: string;
  confidence: number;
}

interface OCRResult {
  text: string;
  confidence: number;
  lines: ParsedLine[];
}

function StockPage() {
  const searchParams = useSearchParams();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loadingStock, setLoadingStock] = useState(true);
  const canSeeCosts = materials.some((m) => m.costPrice !== undefined && m.costPrice !== null);

  const loadStock = async () => {
    try {
      const [matRes, movRes] = await Promise.all([
        fetch("/api/materials?limit=200"),
        fetch("/api/stock/movements?limit=15"),
      ]);
      const matData = await matRes.json();
      setMaterials((matData.materials || []).map((m: any) => ({ ...m, stock: m.stock ?? 0 })));
      if (movRes.ok) {
        const movData = await movRes.json();
        setMovements(movData.movements || []);
      }
    } catch (e) {
      console.error("Error cargando stock:", e);
    } finally {
      setLoadingStock(false);
    }
  };

  useEffect(() => { loadStock(); }, []);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [showReceiveDialog, setShowReceiveDialog] = useState(false);
  const [receivingMaterial, setReceivingMaterial] = useState<Material | null>(null);
  const [receiveQty, setReceiveQty] = useState("");
  const [receiveCost, setReceiveCost] = useState("");
  const [receiveNote, setReceiveNote] = useState("");

  // Open dialog if ?new=true
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setShowReceiveDialog(true);
    }
  }, [searchParams]);

  // OCR states
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<OCRResult | null>(null);
  const [showOcrValidation, setShowOcrValidation] = useState(false);
  const [selectedLines, setSelectedLines] = useState<Set<number>>(new Set());

  const filteredMaterials = materials.filter((m) => {
    const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase()) || m.sku.toLowerCase().includes(search.toLowerCase());
    const matchesType = filterType === "all" || m.type === filterType;
    return matchesSearch && matchesType;
  });

  const handleReceive = async () => {
    if (!receivingMaterial || !receiveQty) return;
    const qty = Number(receiveQty);
    try {
      const res = await fetch("/api/stock/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId: receivingMaterial.id,
          quantity: qty,
          type: "ENTRADA",
          reference: receiveNote || null,
          costPrice: Number(receiveCost) || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo registrar la entrada");
      toast({
        title: "Entrada registrada",
        description: `${qty} ${receivingMaterial.unit} de ${receivingMaterial.name} añadidos. Nuevo stock: ${data.stock}.`,
        variant: "success",
      });
      setShowReceiveDialog(false);
      setReceivingMaterial(null);
      setReceiveQty("");
      setReceiveCost("");
      setReceiveNote("");
      loadStock();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const handleOcrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrFile(file);
    setOcrProcessing(true);
    setOcrResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/ocr", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Error en OCR");
      }

      setOcrResult(data);
      setOcrProcessing(false);

      if (data.lines && data.lines.length > 0) {
        // Seleccionar todas por defecto
        setSelectedLines(new Set(data.lines.map((_l: any, i: number) => i)));
        setShowOcrValidation(true);
      } else {
        toast({
          title: "OCR completado",
          description: "No se detectaron líneas válidas en el documento",
          variant: "default",
        });
      }
    } catch (error) {
      setOcrProcessing(false);
      toast({
        title: "Error en OCR",
        description: error instanceof Error ? error.message : "No se pudo procesar el archivo",
        variant: "destructive",
      });
    }
  };

  const toggleLineSelection = (index: number) => {
    setSelectedLines(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleConfirmOcrLines = async () => {
    const linesToAdd = ocrResult?.lines.filter((_, i) => selectedLines.has(i)) || [];
    if (linesToAdd.length === 0) return;

    // Cada línea que casa con un material entra a stock con su movimiento.
    let addedCount = 0;
    for (const line of linesToAdd) {
      const material = materials.find(m =>
        m.name.toLowerCase().includes(line.description.toLowerCase().substring(0, 20)) ||
        (line.reference && m.sku.toLowerCase().includes(line.reference.toLowerCase()))
      );
      if (!material) continue;
      const res = await fetch("/api/stock/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId: material.id,
          quantity: line.quantity,
          type: "ENTRADA",
          reference: line.reference || "Albarán OCR",
          costPrice: line.unitPrice || undefined,
        }),
      });
      if (res.ok) addedCount++;
    }

    toast({
      title: "Entradas confirmadas",
      description: `${addedCount} líneas de albarán procesadas y stock actualizado`,
      variant: "success",
    });

    setShowOcrValidation(false);
    setOcrResult(null);
    setSelectedLines(new Set());
    setOcrFile(null);
    loadStock();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">Stock y almacén</h1>
          <p className="text-muted-foreground">Control de materiales, avisos de mínimo y recepción de albaranes (con OCR)</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={showReceiveDialog} onOpenChange={setShowReceiveDialog}>
            <DialogTrigger asChild>
              <Button>
                <Package className="h-4 w-4 mr-2" /> Registrar entrada manual
              </Button>
            </DialogTrigger>
            <DialogContent aria-label="Registrar entrada de material">
              <DialogHeader>
                <DialogTitle>Registrar entrada de material</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div>
                  <Label>Material</Label>
                  <Select value={receivingMaterial?.id || ""} onValueChange={(v) => setReceivingMaterial(materials.find(m => m.id === v) || null)}>
                    <SelectTrigger><SelectValue placeholder="Seleccionar material" /></SelectTrigger>
                    <SelectContent>
                      {materials.map(m => <SelectItem key={m.id} value={m.id}>{m.name} ({m.sku})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Cantidad</Label>
                    <Input type="number" value={receiveQty} onChange={(e) => setReceiveQty(e.target.value)} placeholder="10" />
                  </div>
                  <div>
                    <Label>Coste unitario (€)</Label>
                    <Input type="number" step="0.01" value={receiveCost} onChange={(e) => setReceiveCost(e.target.value)} placeholder={receivingMaterial?.costPrice?.toString() || "0.00"} />
                  </div>
                </div>
                <div>
                  <Label>Nº albarán / nota</Label>
                  <Input value={receiveNote} onChange={(e) => setReceiveNote(e.target.value)} placeholder="ALB-2024-00123" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowReceiveDialog(false)}>Cancelar</Button>
                <Button onClick={handleReceive} disabled={!receivingMaterial || !receiveQty}>Confirmar entrada</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Diálogo validación OCR */}
      <Dialog open={showOcrValidation} onOpenChange={setShowOcrValidation}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto" aria-label="Validar líneas de albarán OCR">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap gap-3 items-center justify-between">
              Validar líneas de albarán (OCR)
              <span className="text-sm font-normal text-muted-foreground">
                Confianza media: {ocrResult?.confidence}% · {ocrResult?.lines.length || 0} líneas detectadas
              </span>
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            {ocrResult?.lines.map((line, idx) => (
              <Card key={idx} className={cn(selectedLines.has(idx) ? "ring-2 ring-walnut" : "")}>
                <CardContent className="pt-4">
                  <div className="flex items-start gap-4">
                    <label className="flex items-center justify-center h-10 w-10 mt-0.5">
                      <input
                        type="checkbox"
                        checked={selectedLines.has(idx)}
                        onChange={() => toggleLineSelection(idx)}
                        className="h-4 w-4 rounded border-walnut text-walnut focus:ring-walnut"
                      />
                    </label>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-medium">{line.description}</span>
                        {line.reference && (
                          <span className="px-2 py-0.5 text-xs bg-muted rounded font-mono">{line.reference}</span>
                        )}
                        <span className="ml-auto text-xs text-muted-foreground">
                          Confianza: {Math.round(line.confidence * 100)}%
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                        <div>
                          <Label className="text-xs text-muted-foreground">Cantidad</Label>
                          <Input value={line.quantity} onChange={e => { const nl = [...(ocrResult?.lines || [])]; nl[idx] = {...line, quantity: Number(e.target.value) || 0}; setOcrResult(prev => prev ? {...prev, lines: nl} : null); }} className="h-8" />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Unidad</Label>
                          <Input value={line.unit} onChange={e => { const nl = [...(ocrResult?.lines || [])]; nl[idx] = {...line, unit: e.target.value}; setOcrResult(prev => prev ? {...prev, lines: nl} : null); }} className="h-8" />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">P. Unit. (€)</Label>
                          <Input type="number" step="0.01" value={line.unitPrice} onChange={e => { const nl = [...(ocrResult?.lines || [])]; nl[idx] = {...line, unitPrice: Number(e.target.value) || 0, total: (Number(e.target.value) || 0) * line.quantity}; setOcrResult(prev => prev ? {...prev, lines: nl} : null); }} className="h-8" />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Total (€)</Label>
                          <Input value={formatCurrency(line.total)} readOnly className="h-8 bg-muted" />
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowOcrValidation(false)}>Cancelar</Button>
            <Button onClick={handleConfirmOcrLines} disabled={selectedLines.size === 0 || ocrProcessing}>
              {ocrProcessing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Confirmar {selectedLines.size} línea{selectedLines.size !== 1 ? "s" : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Filtros */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre o SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Tipo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="TABLERO">Tableros</SelectItem>
                <SelectItem value="HERRAJE">Herrajes</SelectItem>
                <SelectItem value="ACABADO">Acabados</SelectItem>
                <SelectItem value="CONSUMIBLE">Consumibles</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tabla de stock */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Materiales en stock</CardTitle>
          <Label className="flex items-center gap-2 cursor-pointer" htmlFor="ocr-file-input">
            <Upload className="h-4 w-4" /> Subir albarán (OCR)
          </Label>
        </CardHeader>
        <CardContent>
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={handleOcrUpload}
            className="sr-only"
            id="ocr-file-input"
            disabled={ocrProcessing}
          />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Material</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead className="text-right">Mínimo</TableHead>
                {canSeeCosts && <TableHead className="text-right">Coste medio</TableHead>}
                {canSeeCosts && <TableHead className="text-right">Valor stock</TableHead>}
                <TableHead>Estado</TableHead>
                <TableHead>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMaterials.map((material) => {
                const isLow = material.stock <= material.minStock;
                const stockValue = material.stock * (material.costPrice || 0);
                return (
                  <TableRow key={material.id} className={cn(isLow && "bg-destructive/5")}>
                    <TableCell className="font-medium">{material.name}</TableCell>
                    <TableCell className="text-muted-foreground font-mono text-sm">{material.sku}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(material.stock)} {material.unit}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(material.minStock)}</TableCell>
                    {canSeeCosts && (
                      <TableCell className="text-right tabular-nums">{material.costPrice !== undefined ? `${formatCurrency(material.costPrice)}/${material.unit}` : "—"}</TableCell>
                    )}
                    {canSeeCosts && (
                      <TableCell className="text-right tabular-nums font-medium">{formatCurrency(stockValue)}</TableCell>
                    )}
                    <TableCell>
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-destructive/10 text-destructive">
                          <AlertTriangle className="h-3 w-3" /> Stock bajo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-green-100 text-green-800">
                          OK
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" onClick={() => { setReceivingMaterial(material); setShowReceiveDialog(true); }}>
                        <Package className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {loadingStock && <p className="text-muted-foreground">Cargando stock...</p>}

      {/* Movimientos recientes: entradas de albarán y salidas de corte */}
      {movements.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Movimientos recientes</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Material</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Cantidad</TableHead>
                  <TableHead>Referencia</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((mov) => (
                  <TableRow key={mov.id}>
                    <TableCell>{new Date(mov.date).toLocaleDateString("es-ES")}</TableCell>
                    <TableCell>{mov.material.name}</TableCell>
                    <TableCell>{mov.type}</TableCell>
                    <TableCell className={`text-right tabular-nums ${mov.quantity >= 0 ? "text-green-700" : "text-red-700"}`}>
                      {mov.quantity > 0 ? "+" : ""}{formatNumber(mov.quantity)} {mov.material.unit}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{mov.reference || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Resumen */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-4"><Package className="h-8 w-8 text-walnut" /><div><p className="text-sm text-muted-foreground">Total materiales</p><p className="text-2xl font-bold">{materials.length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-4"><AlertTriangle className="h-8 w-8 text-destructive" /><div><p className="text-sm text-muted-foreground">Bajo mínimo</p><p className="text-2xl font-bold text-destructive">{materials.filter(m => m.stock <= m.minStock).length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-4"><Package className="h-8 w-8 text-oak" /><div><p className="text-sm text-muted-foreground">Unidades totales</p><p className="text-2xl font-bold">{formatNumber(materials.reduce((s, m) => s + m.stock, 0))}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-4"><Package className="h-8 w-8 text-amber" /><div><p className="text-sm text-muted-foreground">Valor stock</p><p className="text-2xl font-bold">{canSeeCosts ? formatCurrency(materials.reduce((s, m) => s + m.stock * (m.costPrice || 0), 0)) : "—"}</p></div></div></CardContent></Card>
      </div>
    </div>
  );
}
export default StockPage;