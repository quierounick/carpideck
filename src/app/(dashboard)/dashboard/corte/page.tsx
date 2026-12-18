"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { optimizeCutting, Piece, StockSheet, CutPlanResult } from "@/services/nesting";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { Plus, Minus, RotateCcw, Download, Eye, Settings, History, Save, FileText, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";

interface Material {
  id: string;
  name: string;
  sku?: string;
  width?: number;
  height?: number;
  // Solo viene si el login puede ver cifras; el taller no lo recibe.
  costPrice?: number;
  thickness?: number;
}

interface Project {
  id: string;
  name: string;
  client?: { name: string };
}

interface CutPlanSummary {
  id: string;
  name: string;
  status: string;
  efficiency: number;
  sheetsCount: number;
  totalCost: number | null;
  stockConsumedAt?: string | null;
  createdAt: string;
  projectId?: string;
  project?: { name: string };
}

function CuttingPage() {
  const searchParams = useSearchParams();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [cutPlans, setCutPlans] = useState<CutPlanSummary[]>([]);
  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [showHistory, setShowHistory] = useState(false);

  const [pieces, setPieces] = useState<Piece[]>([
    { id: "1", name: "Lateral", width: 800, height: 600, quantity: 2, materialId: "", allowRotation: true, grainDirection: true },
    { id: "2", name: "Balda", width: 800, height: 400, quantity: 3, materialId: "", allowRotation: true, grainDirection: false },
    { id: "3", name: "Puerta", width: 630, height: 780, quantity: 1, materialId: "", allowRotation: false, grainDirection: true },
    { id: "4", name: "Frente cajón", width: 630, height: 300, quantity: 1, materialId: "", allowRotation: true, grainDirection: false },
  ]);

  const [stockSheets, setStockSheets] = useState<StockSheet[]>([]);
  const [kerf, setKerf] = useState(3);
  const [trimming, setTrimming] = useState(0);
  const [result, setResult] = useState<CutPlanResult | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [selectedSheet, setSelectedSheet] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  // Sin acceso a cifras los materiales vienen sin coste: no se pinta importe.
  const canSeeCosts = materials.some(m => m.costPrice !== undefined && m.costPrice !== null);
  const [saveName, setSaveName] = useState("");

  // Scroll to optimize button if ?new=true
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      const btn = document.getElementById("optimize-btn");
      if (btn) {
        btn.scrollIntoView({ behavior: "smooth", block: "center" });
        btn.focus();
      }
    }
  }, [searchParams]);

  useEffect(() => {
    loadMaterials();
    loadProjects();
    loadHistory();
  }, []);

  const loadMaterials = async () => {
    try {
      const res = await fetch("/api/materials");
      const data = await res.json();
      const mats = data.materials || [];
      setMaterials(mats);
      if (mats.length > 0) {
        setPieces(pieces.map(p => p.materialId ? p : { ...p, materialId: mats[0].id }));
        setStockSheets(ss => ss.length === 0 ? [{ id: `stock-${Date.now()}`, materialId: mats[0].id, width: mats[0].width || 2440, height: mats[0].height || 1220, cost: mats[0].costPrice || 0, quantity: 10 }] : ss);
      }
    } catch (e) {
      console.error("Error cargando materiales:", e);
    } finally {
      setLoadingMaterials(false);
    }
  };

  const loadProjects = async () => {
    try {
      const res = await fetch("/api/projects?limit=50");
      const data = await res.json();
      setProjects(data.projects || []);
    } catch (e) {
      console.error("Error cargando proyectos:", e);
    }
  };

  const loadHistory = async () => {
    try {
      const res = await fetch("/api/cutting?limit=20");
      const data = await res.json();
      setCutPlans(data.cutPlans || []);
    } catch (e) {
      console.error("Error cargando historial:", e);
    }
  };

  // Cargar un plan guardado del historial: piezas, tableros y resultado.
  const loadCutPlan = async (id: string) => {
    try {
      const res = await fetch(`/api/cutting/${id}`);
      const plan = await res.json();
      if (!res.ok) throw new Error(plan.error || "No se pudo cargar el plan");

      const sheets = (plan.sheets || []).map((sheet: any, idx: number) => {
        const pieces = (sheet.pieces || []).map((piece: any) => ({
          id: piece.id,
          name: piece.partName,
          width: piece.width,
          height: piece.height,
          quantity: 1,
          materialId: sheet.materialId,
          allowRotation: true,
          grainDirection: piece.grainDirection,
          x: piece.x,
          y: piece.y,
          rotated: piece.rotation,
          sheetIndex: idx,
        }));
        return {
          index: idx,
          materialId: sheet.materialId,
          width: sheet.width,
          height: sheet.height,
          cost: sheet.cost || 0,
          pieces,
          usedArea: pieces.reduce((sum: number, pc: any) => sum + pc.width * pc.height, 0),
          wasteArea: 0,
          cuts: [],
          freeRects: [],
        };
      });

      // Piezas a cortar agrupadas por nombre/material/medidas
      const grouped = new Map<string, Piece>();
      for (const sheet of sheets) {
        for (const piece of sheet.pieces) {
          const key = `${piece.name}|${piece.materialId}|${piece.width}x${piece.height}`;
          const existing = grouped.get(key);
          if (existing) existing.quantity += 1;
          else grouped.set(key, { id: key, name: piece.name, width: piece.width, height: piece.height, quantity: 1, materialId: piece.materialId, allowRotation: true, grainDirection: piece.grainDirection });
        }
      }
      if (grouped.size > 0) setPieces(Array.from(grouped.values()));

      const offcuts = (plan.sheets || []).flatMap((sheet: any, idx: number) =>
        (sheet.offcuts || []).map((o: any) => ({
          width: o.width, height: o.height, x: 0, y: 0,
          sheetIndex: idx, materialId: sheet.materialId, area: o.width * o.height,
        }))
      );

      setResult({
        sheets,
        efficiency: plan.efficiency,
        totalSheetsUsed: plan.sheetsCount || sheets.length,
        totalCost: plan.totalCost || 0,
        offcuts,
        unplacedPieces: [],
      });
      setSelectedSheet(0);
      setKerf(plan.kerf ?? 3);
      setTrimming(plan.trimming ?? 0);
      if (plan.projectId) setSelectedProjectId(plan.projectId);
      setSaveName(plan.name || "");
      toast({ title: "Plan cargado", description: plan.name, variant: "success" });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message || "No se pudo cargar el plan" });
    }
  };

  // Aprobar un plan del historial: descuenta los tableros del stock.
  const approveCutPlan = async (cp: CutPlanSummary) => {
    if (!confirm(`¿Aprobar "${cp.name}"? Los tableros se descontarán del stock.`)) return;
    try {
      const res = await fetch(`/api/cutting/${cp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "APROBADO" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo aprobar");
      toast({
        title: "Plan aprobado",
        description: data.stockConsumed ? "Tableros descontados del stock" : "Ya estaba descontado del stock",
        variant: "success",
      });
      loadHistory();
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const addPiece = () => {
    const newId = String(Date.now());
    const matId = materials[0]?.id || "";
    setPieces([...pieces, { id: newId, name: `Pieza ${pieces.length + 1}`, width: 400, height: 300, quantity: 1, materialId: matId, allowRotation: true, grainDirection: false }]);
  };

  const removePiece = (id: string) => {
    setPieces(pieces.filter((p) => p.id !== id));
  };

  const updatePiece = (id: string, field: keyof Piece, value: any) => {
    setPieces(pieces.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  };

  const addStockSheet = () => {
    const newId = `stock-${Date.now()}`;
    const matId = materials[0]?.id || "";
    const mat = materials.find(m => m.id === matId);
    setStockSheets([...stockSheets, { id: newId, materialId: matId, width: mat?.width || 2440, height: mat?.height || 1220, cost: mat?.costPrice || 45, quantity: 1 }]);
  };

  const handleOptimize = async () => {
    if (pieces.some(p => !p.materialId)) {
      toast({ variant: "destructive", title: "Error", description: "Todas las piezas deben tener material asignado" });
      return;
    }
    setOptimizing(true);
    try {
      const res = optimizeCutting(pieces, stockSheets, kerf, trimming);
      setResult(res);
      setSelectedSheet(0);
      toast({ title: "Optimización completada", description: `Eficiencia: ${res.efficiency}% · ${res.totalSheetsUsed} tableros`, variant: "success" });
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo optimizar el corte" });
    } finally {
      setOptimizing(false);
    }
  };

  const handleSave = async () => {
    if (!result) return;
    if (!selectedProjectId) {
      toast({ variant: "destructive", title: "Error", description: "Selecciona un proyecto para guardar" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/cutting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProjectId,
          name: saveName || `Despiece ${new Date().toLocaleDateString("es-ES")}`,
          pieces: pieces.map(p => ({
            id: p.id,
            name: p.name,
            width: p.width,
            height: p.height,
            quantity: p.quantity,
            materialId: p.materialId,
            allowRotation: p.allowRotation,
            grainDirection: p.grainDirection,
          })),
          stockSheets: stockSheets.map(s => ({
            id: s.id,
            materialId: s.materialId,
            width: s.width,
            height: s.height,
            cost: s.cost,
            quantity: s.quantity,
          })),
          kerf,
          trimming,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast({ title: "Guardado", description: "Plan de corte guardado en el proyecto", variant: "success" });
        setSelectedProjectId("");
        setSaveName("");
        loadHistory();
      } else {
        toast({ variant: "destructive", title: "Error", description: data.error || "No se pudo guardar" });
      }
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: "Error de conexión" });
    } finally {
      setSaving(false);
    }
  };

  const exportPDF = async () => {
    if (!result) return;
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF("landscape", "mm", "a4");
      doc.setFont("helvetica");
      doc.setFontSize(18);
      doc.text("Plan de Corte - Carpideck", 14, 20);
      doc.setFontSize(10);
      doc.text(`Generado: ${new Date().toLocaleDateString("es-ES")} ${new Date().toLocaleTimeString("es-ES")}`, 14, 27);
      doc.text(`Eficiencia global: ${result.efficiency}% | Tableros: ${result.totalSheetsUsed}${canSeeCosts ? ` | Coste: ${formatCurrency(result.totalCost)}` : ""}`, 14, 33);

      let yPos = 42;
      const pageWidth = 297 - 28;
      
      for (let i = 0; i < result.sheets.length; i++) {
        const sheet = result.sheets[i];
        const mat = materials.find(m => m.id === sheet.materialId);
        
        if (yPos > 180) {
          doc.addPage();
          yPos = 20;
        }
        
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text(`Tablero ${i + 1}: ${mat?.name || sheet.materialId} (${sheet.width}×${sheet.height} mm)`, 14, yPos);
        yPos += 6;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(`Piezas: ${sheet.pieces.length} | Eficiencia: ${(sheet.usedArea / (sheet.width * sheet.height) * 100).toFixed(1)}%${canSeeCosts ? ` | Coste: ${formatCurrency(sheet.cost)}` : ""}`, 14, yPos);
        yPos += 10;

        const scale = Math.min(pageWidth / sheet.width, 120 / sheet.height);
        const boardW = sheet.width * scale;
        const boardH = sheet.height * scale;
        const startX = 14;
        
        doc.setDrawColor(100, 50, 20);
        doc.setLineWidth(0.5);
        doc.rect(startX, yPos, boardW, boardH);
        
        const colorMap = new Map<string, {r:number,g:number,b:number}>();
        const colors = [
          {r:66,g:153,b:225}, {r:52,g:199,b:89}, {r:168,g:85,b:247}, {r:249,g:115,b:22},
          {r:236,g:72,b:153}, {r:6,g:182,b:212}, {r:99,g:102,b:241}, {r:239,g:68,b:68},
        ];
        let ci = 0;
        
        for (const piece of sheet.pieces) {
          const pieceName = (piece as any).partName || (piece as any).part_name || "PIEZA";
          if (!colorMap.has(pieceName)) {
            colorMap.set(pieceName, colors[ci % colors.length]);
            ci++;
          }
        }
        
        for (const piece of sheet.pieces) {
          const pw = (piece.rotated ? piece.height : piece.width) * scale;
          const ph = (piece.rotated ? piece.width : piece.height) * scale;
          const px = piece.x * scale;
          const py = piece.y * scale;
          const pieceName = (piece as any).partName || (piece as any).part_name || "PIEZA";
          const color = colorMap.get(pieceName) || {r:100,g:100,b:100};
          
          doc.setFillColor(color.r, color.g, color.b);
          doc.setDrawColor(100, 50, 20);
          doc.setLineWidth(0.3);
          doc.rect(startX + px, yPos + py, pw, ph, "FD");
          
          if (pw > 15 && ph > 8) {
            doc.setFontSize(6);
            doc.setTextColor(255, 255, 255);
            const pieceName = (piece as any).partName || (piece as any).part_name || "PIEZA";
            doc.text(`${pieceName}`, startX + px + 2, yPos + py + ph/2);
                        doc.text(`${piece.width}×${piece.height}${piece.rotated ? " (R)" : ""}`, startX + px + 2, yPos + py + ph/2 + 3);
          }
        }
        
        doc.setTextColor(0, 0, 0);
        
        yPos += boardH + 5;
        doc.setFontSize(8);
        let lx = 14;
        for (const [name, color] of colorMap.entries()) {
          doc.setFillColor(color.r, color.g, color.b);
          doc.rect(lx, yPos, 4, 4, "F");
          doc.setFont("helvetica", "normal");
          doc.text(String(name || "Sin nombre"), lx + 5, yPos + 3);
                    lx += 25 + doc.getTextWidth(String(name || "Sin nombre"));
          if (lx > pageWidth) { lx = 14; yPos += 5; }
        }
        yPos += 10;
      }
      
      if (result.offcuts.length > 0) {
        if (yPos > 160) { doc.addPage(); yPos = 20; }
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text(`Retales aprovechables (${result.offcuts.length})`, 14, yPos);
        yPos += 6;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        for (const o of result.offcuts.slice(0, 20)) {
          const mat = materials.find(m => m.id === o.materialId);
          doc.text(`${formatNumber(o.width)}×${formatNumber(o.height)} mm (${formatNumber(o.area/10000)} dm²) - ${String(mat?.name || o.materialId || "Material")}`, 14, yPos);
          yPos += 4;
        }
      }
      
      doc.save(`plan-corte-${Date.now()}.pdf`);
      toast({ title: "PDF generado", description: "Plan de corte descargado", variant: "success" });
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Error", description: "No se pudo generar PDF" });
    }
  };

  const currentSheet = result?.sheets[selectedSheet];
  const firstMaterial = materials[0];

  if (loadingMaterials) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Corte 2D / Nesting</h1>
        <Card><CardContent className="flex items-center justify-center h-64"><p className="text-muted-foreground">Cargando materiales...</p></CardContent></Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">Corte 2D / Nesting</h1>
          <p className="text-muted-foreground">Optimiza el despiece de tableros y reduce mermas</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => { setShowHistory(!showHistory); loadHistory(); }}>
            <History className="h-4 w-4 mr-2" /> {showHistory ? "Ocultar" : "Historial"}
          </Button>
          <Button id="optimize-btn" onClick={handleOptimize} disabled={optimizing} loading={optimizing} size="lg">
                      <Settings className="h-4 w-4 mr-2" /> Optimizar corte
                    </Button>
        </div>
      </div>

      {showHistory && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex flex-wrap gap-3 items-center justify-between">
              Historial de planes de corte
              <Button variant="ghost" size="icon" onClick={() => loadHistory()}><RefreshCw className="h-4 w-4" /></Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {cutPlans.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No hay planes de corte guardados</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nombre</TableHead>
                      <TableHead>Proyecto</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-center">Eficiencia</TableHead>
                      <TableHead className="text-center">Tableros</TableHead>
                      {cutPlans.some(cp => cp.totalCost !== null && cp.totalCost !== undefined) && (
                        <TableHead className="text-right">Coste</TableHead>
                      )}
                      <TableHead>Fecha</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cutPlans.map(cp => (
                      <TableRow key={cp.id}>
                        <TableCell className="font-medium">{cp.name}</TableCell>
                        <TableCell>{cp.project?.name || "—"}</TableCell>
                        <TableCell>{cp.status}{cp.stockConsumedAt ? " · stock descontado" : ""}</TableCell>
                        <TableCell className="text-center"><span className="text-green-600 font-medium">{cp.efficiency}%</span></TableCell>
                        <TableCell className="text-center">{cp.sheetsCount}</TableCell>
                        {cutPlans.some(c => c.totalCost !== null && c.totalCost !== undefined) && (
                          <TableCell className="text-right">{formatCurrency(cp.totalCost)}</TableCell>
                        )}
                        <TableCell>{new Date(cp.createdAt).toLocaleDateString("es-ES")}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => loadCutPlan(cp.id)} title="Cargar plan"><Eye className="h-4 w-4" /></Button>
                          {!cp.stockConsumedAt && (
                            <Button variant="outline" size="sm" onClick={() => approveCutPlan(cp)} title="Aprobar y descontar tableros del stock">Aprobar</Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Piezas a cortar</CardTitle>
            <Button variant="outline" size="sm" onClick={addPiece}>
              <Plus className="h-4 w-4 mr-1" /> Añadir
            </Button>
          </CardHeader>
          <CardContent className="space-y-4 max-h-[600px] overflow-y-auto">
            {pieces.map((piece, index) => (
              <div key={piece.id} className="grid gap-3 p-4 bg-muted/50 rounded-lg" style={{ gridTemplateColumns: "1fr 80px 80px 80px 100px 100px 50px 50px auto" }}>
                <Input placeholder="Nombre" value={piece.name} onChange={(e) => updatePiece(piece.id, "name", e.target.value)} />
                <Input type="number" placeholder="Ancho" value={piece.width} onChange={(e) => updatePiece(piece.id, "width", Number(e.target.value))} min="1" />
                <Input type="number" placeholder="Alto" value={piece.height} onChange={(e) => updatePiece(piece.id, "height", Number(e.target.value))} min="1" />
                <Input type="number" placeholder="Cant." value={piece.quantity} onChange={(e) => updatePiece(piece.id, "quantity", Number(e.target.value))} min="1" />
                <Select value={piece.materialId} onValueChange={(v) => updatePiece(piece.id, "materialId", v)}>
                  <SelectTrigger><SelectValue placeholder="Material" /></SelectTrigger>
                  <SelectContent>
                    {materials.map((m) => <SelectItem key={m.id} value={m.id}>{m.name} ({m.sku || m.width}×{m.height})</SelectItem>)}
                  </SelectContent>
                </Select>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={piece.allowRotation} onChange={(e) => updatePiece(piece.id, "allowRotation", e.target.checked)} className="h-4 w-4" />
                  <RotateCcw className="h-4 w-4" />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={piece.grainDirection} onChange={(e) => updatePiece(piece.id, "grainDirection", e.target.checked)} className="h-4 w-4" />
                  Veta
                </label>
                <Button variant="ghost" size="icon" onClick={() => removePiece(piece.id)} className="text-destructive">
                  <Minus className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tableros disponibles</CardTitle>
            <Button variant="outline" size="sm" onClick={addStockSheet}>
              <Plus className="h-4 w-4 mr-1" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {stockSheets.map((sheet, idx) => (
              <div key={sheet.id} className="p-3 bg-muted/50 rounded-lg space-y-2">
                <Select value={sheet.materialId} onValueChange={(v) => setStockSheets(stockSheets.map((s, i) => i === idx ? { ...s, materialId: v } : s))}>
                  <SelectTrigger><SelectValue placeholder="Material" /></SelectTrigger>
                  <SelectContent>
                    {materials.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div><Label className="text-xs">Ancho (mm)</Label><Input type="number" value={sheet.width} onChange={(e) => setStockSheets(stockSheets.map((s, i) => i === idx ? { ...s, width: Number(e.target.value) } : s))} /></div>
                  <div><Label className="text-xs">Alto (mm)</Label><Input type="number" value={sheet.height} onChange={(e) => setStockSheets(stockSheets.map((s, i) => i === idx ? { ...s, height: Number(e.target.value) } : s))} /></div>
                  {canSeeCosts && (
                    <div><Label className="text-xs">Coste (€)</Label><Input type="number" step="0.01" value={sheet.cost} onChange={(e) => setStockSheets(stockSheets.map((s, i) => i === idx ? { ...s, cost: Number(e.target.value) } : s))} /></div>
                  )}
                  <div><Label className="text-xs">Unidades</Label><Input type="number" value={sheet.quantity} onChange={(e) => setStockSheets(stockSheets.map((s, i) => i === idx ? { ...s, quantity: Number(e.target.value) } : s))} /></div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Parámetros de corte</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div><Label>Ancho de sierra (kerf) mm</Label><Input type="number" value={kerf} onChange={(e) => setKerf(Number(e.target.value))} min="0" max="10" /></div>
          <div><Label>Refilado bordes mm</Label><Input type="number" value={trimming} onChange={(e) => setTrimming(Number(e.target.value))} min="0" max="50" /></div>
          <div><Label>Guardar en proyecto</Label>
                      <Select value={selectedProjectId || "none"} onValueChange={v => setSelectedProjectId(v === "none" ? "" : v)}>
                        <SelectTrigger><SelectValue placeholder="Seleccionar proyecto" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">— Sin proyecto (no se guarda) —</SelectItem>
                          {projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name} {p.client && `(${p.client.name})`}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
          <div className="md:col-span-2">
            <Label>Nombre del plan (si se guarda)</Label>
            <Input value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="Ej: Cocina cliente Pérez - Despiece tableros" />
          </div>
          {selectedProjectId && result && (
            <div className="md:col-span-3">
              <Button onClick={handleSave} disabled={saving} loading={saving} className="w-full">
                <Save className="h-4 w-4 mr-2" /> Guardar plan en proyecto
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Resultado: {result.efficiency}% eficiencia · {result.totalSheetsUsed} tableros{canSeeCosts ? ` · ${formatCurrency(result.totalCost)}` : ""}</CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={exportPDF}>
                <Download className="h-4 w-4 mr-1" /> PDF
              </Button>
              <Button variant="outline" onClick={() => setShowPreview(true)}>
                <Eye className="h-4 w-4 mr-1" /> Vista previa
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {result.sheets.length > 1 && (
              <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
                {result.sheets.map((_, idx) => (
                  <Button key={idx} variant={selectedSheet === idx ? "default" : "outline"} size="sm" onClick={() => setSelectedSheet(idx)}>
                    Tablero {idx + 1} ({result.sheets[idx].pieces.length} pzas)
                  </Button>
                ))}
              </div>
            )}

            {currentSheet && (
              <div className="relative">
                <CuttingPreview sheet={currentSheet} kerf={kerf} onSheetChange={setSelectedSheet} totalSheets={result.sheets.length} showCost={canSeeCosts} />
              </div>
            )}

            {result.offcuts.length > 0 && (
              <div className="mt-6">
                <h4 className="font-medium mb-3">Retales generados ({result.offcuts.length})</h4>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {result.offcuts.map((offcut, idx) => (
                    <div key={idx} className="p-3 bg-amber-50 border rounded-lg text-sm">
                      <p className="font-medium">{formatNumber(offcut.width)} × {formatNumber(offcut.height)} mm</p>
                      <p className="text-muted-foreground">{formatNumber(offcut.area / 10000)} dm² · Tablero {offcut.sheetIndex + 1}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0" aria-label="Vista previa del despiece">
          <DialogHeader className="border-b p-4">
            <DialogTitle>Vista previa del despiece - Tablero {selectedSheet + 1} de {result?.sheets.length || 0}</DialogTitle>
          </DialogHeader>
          {currentSheet && (
            <div className="p-4 overflow-auto" style={{ maxHeight: "70vh" }}>
              <CuttingPreview sheet={currentSheet} kerf={kerf} large={true} showCost={canSeeCosts} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface CuttingPreviewProps {
  sheet: any;
  kerf: number;
  large?: boolean;
  onSheetChange?: (idx: number) => void;
  totalSheets?: number;
  showCost?: boolean;
}

function CuttingPreview({ sheet, kerf, large = false, showCost = true }: CuttingPreviewProps) {
  const scale = large ? 0.4 : 0.25;
  const boardWidth = sheet.width * scale;
  const boardHeight = sheet.height * scale;

  const colorMap = new Map<string, string>();
  const colors = [
    "bg-blue-500", "bg-green-500", "bg-purple-500", "bg-orange-500",
    "bg-pink-500", "bg-cyan-500", "bg-indigo-500", "bg-red-500",
  ];
  let colorIndex = 0;

  const getColor = (name: string) => {
    if (!colorMap.has(name)) {
      colorMap.set(name, colors[colorIndex % colors.length]);
      colorIndex++;
    }
    return colorMap.get(name)!;
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative border-2 border-walnut bg-cream" style={{ width: boardWidth, height: boardHeight }}>
        <div className="absolute inset-0 border border-walnut/20" style={{ borderWidth: "2px" }} />
        {sheet.pieces.map((piece: any, idx: number) => {
          const pieceWidth = (piece.rotated ? piece.height : piece.width) * scale;
          const pieceHeight = (piece.rotated ? piece.width : piece.height) * scale;
          const pieceX = piece.x * scale;
          const pieceY = piece.y * scale;
          return (
            <div
              key={piece.id || `${piece.partName}-${idx}`}
              className={cn(
                "absolute border-2 border-walnut/50 flex items-center justify-center text-white text-xs font-medium overflow-hidden",
                getColor(piece.partName)
              )}
              style={{ left: pieceX, top: pieceY, width: pieceWidth, height: pieceHeight }}
              title={`${piece.partName} ${piece.width}×${piece.height}${piece.rotated ? " (rot)" : ""}`}
            >
              {pieceWidth > 40 && pieceHeight > 20 && (
                <>
                  <span>{piece.partName}</span>
                  <br />
                  <span className="opacity-80">{piece.width}×{piece.height}</span>
                </>
              )}
            </div>
          );
        })}
        {sheet.pieces.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">Sin piezas colocadas</div>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2 text-sm">
        {Array.from(colorMap.entries()).map(([name, color]) => (
          <span key={name} className="flex items-center gap-1 px-2 py-1 rounded bg-gray-100">
            <span className={`h-3 w-3 rounded ${color}`} /> {name}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-4 text-center text-sm w-full max-w-md">
        <div className="p-2 bg-muted rounded"><p className="text-muted-foreground">Dimensiones</p><p className="font-medium">{sheet.width} × {sheet.height} mm</p></div>
        <div className="p-2 bg-muted rounded"><p className="text-muted-foreground">Piezas</p><p className="font-medium">{sheet.pieces.length}</p></div>
        <div className="p-2 bg-muted rounded"><p className="text-muted-foreground">Eficiencia</p><p className="font-medium text-green-600">{(sheet.usedArea / (sheet.width * sheet.height) * 100).toFixed(1)}%</p></div>
        {showCost && sheet.cost !== undefined && sheet.cost !== null && (
          <div className="p-2 bg-muted rounded"><p className="text-muted-foreground">Coste</p><p className="font-medium">{formatCurrency(sheet.cost)}</p></div>
        )}
      </div>
    </div>
  );
}

export default CuttingPage;