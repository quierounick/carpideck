"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Role } from "@prisma/client";
import { UserPlus, UserX, Edit, Shield, Loader2, Building, FileText, Percent, Save, Plus, Minus, CheckCircle } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { PERMISSION_GROUPS, effectivePermissions } from "@/lib/permissions";

const ROLE_LABELS: Record<Role, string> = {
  GERENTE: "Gerente",
  COMERCIAL: "Comercial",
  CARPINTERO: "Carpintero",
  SUPER_ADMIN: "Super Admin",
};

const ROLE_COLORS: Record<Role, string> = {
  GERENTE: "bg-walnut/10 text-walnut",
  COMERCIAL: "bg-oak/10 text-oak",
  CARPINTERO: "bg-amber/10 text-amber",
  SUPER_ADMIN: "bg-purple/10 text-purple",
};

interface Member {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: Role;
  permissions?: string[];
  permissionOverrides?: { granted: string[]; revoked: string[] };
  active: boolean;
  twoFactorEnabled: boolean;
  joinedAt: string;
  isCurrentUser: boolean;
  organizationName?: string;
}

interface Organization {
  id: string;
  name: string;
  nif: string | null;
  address: string | null;
  logoUrl: string | null;
}

interface VatRate {
  id: string;
  name: string;
  rate: number;
  isDefault: boolean;
  active: boolean;
}

interface InvoiceSeries {
  id: string;
  code: string;
  name: string;
  currentNumber: number;
  prefix: string | null;
  active: boolean;
}

type Section = "equipo" | "empresa" | "iva" | "series";

// Simpler page without tabs - just show sections with buttons
const sections: Section[] = ["equipo", "empresa", "iva", "series"];
const sectionIcons: Record<Section, React.ReactNode> = {
  equipo: <Shield className="h-5 w-5" />,
  empresa: <Building className="h-5 w-5" />,
  iva: <Percent className="h-5 w-5" />,
  series: <FileText className="h-5 w-5" />,
};

export default function ConfiguracionPage() {
  const { data: session } = useSession();
  const [activeSection, setActiveSection] = useState<Section>("equipo");
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Organization fields
  const [orgName, setOrgName] = useState("");
  const [orgNif, setOrgNif] = useState("");
  const [orgAddress, setOrgAddress] = useState("");
  const [orgLogoUrl, setOrgLogoUrl] = useState("");

  // VAT Rates
  const [vatRates, setVatRates] = useState<VatRate[]>([]);

  // Invoice Series
  const [invoiceSeries, setInvoiceSeries] = useState<InvoiceSeries[]>([]);

  // Dialog states
  const [inviteDialog, setInviteDialog] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("CARPINTERO");
  const [inviteLoading, setInviteLoading] = useState(false);

  const [editMember, setEditMember] = useState<Member | null>(null);
  const [editRole, setEditRole] = useState<Role>("CARPINTERO");
  const [editActive, setEditActive] = useState(true);
  const [editPermissions, setEditPermissions] = useState<Set<string>>(new Set());
  const [editLoading, setEditLoading] = useState(false);
  const isGerente = session?.user?.role === "GERENTE" || session?.user?.role === "SUPER_ADMIN";

  useEffect(() => {
    fetchMembers();
    loadConfig();
  }, []);

  const fetchMembers = async () => {
    try {
      const res = await fetch("/api/team");
      if (!res.ok) throw new Error("Error");
      const data = await res.json();
      setMembers(data.members);
    } catch {
      toast({ variant: "destructive", title: "Error", description: "No se pudo cargar el equipo" });
    } finally {
      setLoading(false);
    }
  };

  const loadConfig = async () => {
    setVatRates([
      { id: "default-1", name: "General", rate: 21, isDefault: true, active: true },
      { id: "default-2", name: "Reducido", rate: 10, isDefault: false, active: true },
      { id: "default-3", name: "Superreducido", rate: 4, isDefault: false, active: true },
      { id: "default-4", name: "Exento", rate: 0, isDefault: false, active: true },
    ]);
    setInvoiceSeries([
      { id: "default-1", code: "A", name: "Facturas estándar", currentNumber: 1, prefix: "FAC-", active: true },
    ]);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteLoading(true);
    try {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      toast({ variant: "success", title: "Invitación enviada", description: data.message });
      setInviteDialog(false);
      setInviteEmail("");
      fetchMembers();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: err.message });
    } finally {
      setInviteLoading(false);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMember) return;
    setEditLoading(true);
    try {
      const res = await fetch(`/api/team/${editMember.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: editRole, active: editActive, permissions: Array.from(editPermissions) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Error");
      toast({ variant: "success", title: "Actualizado", description: "Cambios guardados" });
      setEditMember(null);
      fetchMembers();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: err.message || "No se pudo actualizar" });
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async (member: Member) => {
    if (!confirm(`¿Eliminar a ${member.name} (${member.email}) de la organización?`)) return;
    try {
      const res = await fetch(`/api/team/${member.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error");
      toast({ variant: "success", title: "Eliminado", description: "Miembro removido" });
      fetchMembers();
    } catch {
      toast({ variant: "destructive", title: "Error", description: "No se pudo eliminar" });
    }
  };

  const openEdit = (member: Member) => {
    setEditMember(member);
    setEditRole(member.role);
    setEditActive(member.active);
    setEditPermissions(new Set(member.permissions || effectivePermissions(member.role, member.permissionOverrides)));
  };

  const togglePermission = (permission: string, checked: boolean) => {
    setEditPermissions((prev) => {
      const next = new Set(prev);
      if (checked) next.add(permission);
      else next.delete(permission);
      return next;
    });
  };

  const handleVatRateChange = (id: string, field: keyof VatRate, value: any) => {
    setVatRates(vatRates.map(v => v.id === id ? { ...v, [field]: value } : v));
  };

  const addVatRate = () => {
    setVatRates([...vatRates, {
      id: `new-${Date.now()}`,
      name: "",
      rate: 21,
      isDefault: false,
      active: true
    }]);
  };

  const removeVatRate = (id: string) => {
    setVatRates(vatRates.filter(v => v.id.startsWith("default-") || v.id !== id));
  };

  const handleSeriesChange = (id: string, field: keyof InvoiceSeries, value: any) => {
    setInvoiceSeries(invoiceSeries.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const addSeries = () => {
    setInvoiceSeries([...invoiceSeries, {
      id: `new-${Date.now()}`,
      code: "",
      name: "",
      currentNumber: 1,
      prefix: "",
      active: true
    }]);
  };

  const removeSeries = (id: string) => {
    setInvoiceSeries(invoiceSeries.filter(s => s.id.startsWith("default-") || s.id !== id));
  };

  const saveConfig = async () => {
    setSaving(true);
    try {
      await fetch("/api/config/organization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName,
          nif: orgNif || null,
          address: orgAddress || null,
          logoUrl: orgLogoUrl || null,
        }),
      });

      for (const rate of vatRates) {
        if (!rate.name.trim()) continue;
        await fetch("/api/config/vat-rates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(rate),
        });
      }

      for (const series of invoiceSeries) {
        if (!series.code.trim()) continue;
        await fetch("/api/config/invoice-series", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(series),
        });
      }

      toast({ title: "Configuración guardada", variant: "success" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo guardar" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Configuración</h1>
        <Card><CardContent className="flex items-center justify-center h-64"><Loader2 className="h-6 w-6 animate-spin mr-2" /> Cargando...</CardContent></Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h1 className="text-3xl font-bold">Configuración</h1>
        <Button onClick={saveConfig} disabled={saving} loading={saving}>
          <Save className="h-4 w-4 mr-2" /> Guardar
        </Button>
      </div>

      {/* Section selector buttons */}
      <div className="flex flex-wrap gap-2 mb-6">
        {sections.map((section) => (
          <Button
            key={section}
            variant={activeSection === section ? "default" : "outline"}
            onClick={() => setActiveSection(section)}
            className="flex items-center gap-2"
          >
            {sectionIcons[section]}
            {section.charAt(0).toUpperCase() + section.slice(1)}
            {activeSection === section && <CheckCircle className="h-3 w-3" />}
          </Button>
        ))}
      </div>

      {/* Equipo */}
      {activeSection === "equipo" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Gestión de equipo
            </CardTitle>
            <Dialog open={inviteDialog} onOpenChange={setInviteDialog}>
              <DialogTrigger asChild>
                <Button><UserPlus className="h-4 w-4 mr-2" /> Invitar usuario</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Invitar nuevo miembro</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleInvite} className="grid gap-4 py-4">
                  <div>
                    <Label htmlFor="invite-email">Email</Label>
                    <Input
                      id="invite-email"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="usuario@empresa.com"
                      required
                      disabled={inviteLoading}
                    />
                  </div>
                  <div>
                    <Label htmlFor="invite-role">Rol</Label>
                    <Select value={inviteRole} onValueChange={setInviteRole as any}>
                      <SelectTrigger><SelectValue placeholder="Seleccionar rol" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GERENTE">Gerente (acceso total)</SelectItem>
                        <SelectItem value="COMERCIAL">Comercial (ventas, presupuestos)</SelectItem>
                        <SelectItem value="CARPINTERO">Carpintero (taller, corte, stock)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Se enviará un email con credenciales temporales. El usuario deberá cambiar su contraseña al primer acceso.
                  </p>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setInviteDialog(false)} disabled={inviteLoading}>
                      Cancelar
                    </Button>
                    <Button type="submit" loading={inviteLoading}>
                      Enviar invitación
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Shield className="h-12 w-12 mx-auto mb-2" />
                <p>No hay miembros en esta organización</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Miembro</TableHead>
                    <TableHead>Rol</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>2FA</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-walnut/10 flex items-center justify-center">
                            <span className="text-sm font-medium text-walnut">
                              {member.name.split(" ").map((n) => n[0]).join("").toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium">{member.name}</p>
                            <p className="text-sm text-muted-foreground">{member.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={cn("inline-flex items-center px-2 py-1 rounded-full text-xs font-medium", ROLE_COLORS[member.role])}>
                          {ROLE_LABELS[member.role]}
                        </span>
                        {((member.permissionOverrides?.granted?.length || 0) + (member.permissionOverrides?.revoked?.length || 0)) > 0 && (
                          <span className="block text-xs text-muted-foreground mt-1">
                            {member.permissionOverrides?.granted?.length ? `+${member.permissionOverrides.granted.length} credenciales ` : ""}
                            {member.permissionOverrides?.revoked?.length ? `−${member.permissionOverrides.revoked.length} credenciales` : ""}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className={cn("inline-flex items-center px-2 py-1 rounded-full text-xs", member.active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800")}>
                          {member.active ? "Activo" : "Inactivo"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={cn("inline-flex items-center px-2 py-1 rounded-full text-xs", member.twoFactorEnabled ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-800")}>
                          {member.twoFactorEnabled ? "Activado" : "No"}
                        </span>
                      </TableCell>
                      {(member.organizationName || session?.user?.role === "SUPER_ADMIN") && (
                        <TableCell className="text-sm text-muted-foreground">
                          {member.organizationName || "—"}
                        </TableCell>
                      )}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!member.isCurrentUser && isGerente && (
                            <>
                              <Button variant="ghost" size="icon" onClick={() => openEdit(member)} title="Editar">
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(member)} className="text-destructive hover:text-destructive" title="Eliminar">
                                <UserX className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          {member.isCurrentUser && (
                            <span className="text-xs text-muted-foreground">(Tú)</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Editar credenciales de un login (solo gerente) */}
      <Dialog open={!!editMember} onOpenChange={(open) => !open && setEditMember(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto" aria-label="Editar credenciales">
          <DialogHeader>
            <DialogTitle>Credenciales de {editMember?.name}</DialogTitle>
          </DialogHeader>
          {editMember && (
            <form onSubmit={handleEdit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-role">Rol</Label>
                  <Select value={editRole} onValueChange={setEditRole as any}>
                    <SelectTrigger id="edit-role"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GERENTE">Gerente (acceso total)</SelectItem>
                      <SelectItem value="COMERCIAL">Comercial (ventas, presupuestos)</SelectItem>
                      <SelectItem value="CARPINTERO">Carpintero (taller, corte, stock)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <label className="flex items-center gap-2 pt-6">
                  <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} className="h-4 w-4" />
                  Login activo
                </label>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Permisos de este login</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditPermissions(new Set(effectivePermissions(editRole, null)))}
                  >
                    Restablecer a los del rol
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  Marca más o menos credenciales que las de su rol. Los cambios surten efecto
                  en su siguiente petición, sin que tenga que cerrar sesión. Solo el gerente
                  puede cambiarlas.
                </p>
                <div className="space-y-4">
                  {PERMISSION_GROUPS.map((group) => (
                    <div key={group.title} className="border rounded-lg p-3">
                      <p className="font-medium text-sm mb-2">{group.title}</p>
                      <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2">
                        {group.permissions.map((perm) => (
                          <label key={perm.value} className="flex items-start gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={editPermissions.has(perm.value)}
                              onChange={(e) => togglePermission(perm.value, e.target.checked)}
                              className="h-4 w-4 mt-0.5"
                            />
                            <span>{perm.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditMember(null)} disabled={editLoading}>
                  Cancelar
                </Button>
                <Button type="submit" loading={editLoading}>
                  Guardar credenciales
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Empresa */}
      {activeSection === "empresa" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Building className="h-5 w-5" /> Datos de empresa</CardTitle>
            <CardDescription>Datos fiscales que aparecerán en facturas y documentos</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Nombre de la empresa</Label>
              <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} />
            </div>
            <div>
              <Label>NIF / CIF</Label>
              <Input value={orgNif} onChange={(e) => setOrgNif(e.target.value)} placeholder="B12345678" />
            </div>
            <div>
              <Label>Dirección</Label>
              <Input value={orgAddress} onChange={(e) => setOrgAddress(e.target.value)} placeholder="Calle, nº, CP, Ciudad" />
            </div>
            <div>
              <Label>Logo URL</Label>
              <Input value={orgLogoUrl} onChange={(e) => setOrgLogoUrl(e.target.value)} placeholder="https://..." />
            </div>
          </CardContent>
        </Card>
      )}

      {/* IVA */}
      {activeSection === "iva" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Percent className="h-5 w-5" /> Tipos de IVA</CardTitle>
            <CardDescription>Configura los tipos de IVA que usarás en facturación</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center mb-4">
              <h4 className="font-medium">Tipos de IVA ({vatRates.length})</h4>
              <Button variant="outline" size="sm" onClick={addVatRate}>
                <Plus className="h-4 w-4 mr-1" /> Añadir
              </Button>
            </div>

            {vatRates.map((rate) => (
              <div key={rate.id} className="grid gap-3 p-4 bg-muted/50 rounded-lg" style={{ gridTemplateColumns: "1fr 80px 60px 100px 100px 80px" }}>
                <Input
                  placeholder="Nombre (Ej: General)"
                  value={rate.name}
                  onChange={(e) => handleVatRateChange(rate.id, "name", e.target.value)}
                />
                <Input type="number" placeholder="%" value={rate.rate} onChange={(e) => handleVatRateChange(rate.id, "rate", Number(e.target.value))} min="0" max="100" />
                <Select value={rate.isDefault ? "si" : "no"} onValueChange={(v) => handleVatRateChange(rate.id, "isDefault", v === "si")}>
                  <SelectTrigger><SelectValue placeholder="Por defecto" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="si">Sí (por defecto)</SelectItem>
                    <SelectItem value="no">No</SelectItem>
                  </SelectContent>
                </Select>
                {!rate.id.startsWith("default-") && (
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeVatRate(rate.id)}>
                    <Minus className="h-4 w-4" />
                  </Button>
                )}
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={rate.active} onChange={(e) => handleVatRateChange(rate.id, "active", e.target.checked)} className="h-4 w-4" />
                  Activo
                </label>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Series */}
      {activeSection === "series" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" /> Series de facturación</CardTitle>
            <CardDescription>Secuencias numeración para facturas, rectificativas, proformas...</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center mb-4">
              <h4 className="font-medium">Series ({invoiceSeries.length})</h4>
              <Button variant="outline" size="sm" onClick={addSeries}>
                <Plus className="h-4 w-4 mr-1" /> Añadir
              </Button>
            </div>

            {invoiceSeries.map((series) => (
              <div key={series.id} className="grid gap-3 p-4 bg-muted/50 rounded-lg" style={{ gridTemplateColumns: "80px 1fr 80px 80px 60px 80px" }}>
                <Input
                  placeholder="Código (A, B)"
                  value={series.code}
                  onChange={(e) => handleSeriesChange(series.id, "code", e.target.value)}
                  maxLength={5}
                />
                <Input
                  placeholder="Nombre"
                  value={series.name}
                  onChange={(e) => handleSeriesChange(series.id, "name", e.target.value)}
                />
                <Input type="number" placeholder="Prefijo" value={series.prefix || ""} onChange={(e) => handleSeriesChange(series.id, "prefix", e.target.value)} />
                <Input type="number" placeholder="Número actual" value={series.currentNumber} onChange={(e) => handleSeriesChange(series.id, "currentNumber", Number(e.target.value))} min="1" />
                {!series.id.startsWith("default-") && (
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeSeries(series.id)}>
                    <Minus className="h-4 w-4" />
                  </Button>
                )}
                <div className="flex items-center gap-2">
                  <input type="checkbox" checked={series.active} onChange={(e) => handleSeriesChange(series.id, "active", e.target.checked)} className="h-4 w-4" />
                  <span className="text-xs">Activo</span>
                </div>
              </div>
            ))}

            <div className="text-sm text-muted-foreground mt-4 p-3 bg-amber-50 border border-amber-200 rounded">
              <p className="font-medium mb-1">Nota de numeración automática</p>
              <p>Los números de serie son autocontados por la BD al generar facturas. Este campo muestra el último número emitido.</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}