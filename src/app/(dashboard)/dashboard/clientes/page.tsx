"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Plus, Edit, Trash2, Loader2, Mail, MapPin } from "lucide-react";

interface Client {
  id: string;
  name: string;
  nif: string | null;
  email: string | null;
  phone: string | null;
  workAddress: string | null;
  notes: string | null;
  createdAt: string;
  _count: { quotes: number; projects: number };
}

export default function ClientesPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [newClientDialog, setNewClientDialog] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [isSaving, setSaving] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [nif, setNif] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [workAddress, setWorkAddress] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    try {
      const res = await fetch("/api/clients?limit=100");
      if (!res.ok) throw new Error("Error");
      const data = await res.json();
      setClients(data.clients || data);
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: "No se pudieron cargar los clientes" });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setName("");
    setNif("");
    setEmail("");
    setPhone("");
    setWorkAddress("");
    setNotes("");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, nif, email, phone, workAddress, notes }),
      });
      if (!res.ok) throw new Error("Error");
      const client = await res.json();
      setClients([client, ...clients]);
      setNewClientDialog(false);
      resetForm();
      toast({ title: "Cliente creado", variant: "success" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo crear el cliente" });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/clients/${editingClient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, nif, email, phone, workAddress, notes }),
      });
      if (!res.ok) throw new Error("Error");
      const client = await res.json();
      setClients(clients.map(c => c.id === client.id ? client : c));
      setEditingClient(null);
      resetForm();
      toast({ title: "Cliente actualizado", variant: "success" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo actualizar" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (client: Client) => {
    if (!confirm(`¿Eliminar a ${client.name}?`)) return;
    try {
      const res = await fetch(`/api/clients/${client.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error");
      setClients(clients.filter(c => c.id !== client.id));
      toast({ title: "Cliente eliminado", variant: "success" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo eliminar" });
    }
  };

  const openEdit = (client: Client) => {
    setEditingClient(client);
    setName(client.name);
    setNif(client.nif || "");
    setEmail(client.email || "");
    setPhone(client.phone || "");
    setWorkAddress(client.workAddress || "");
    setNotes(client.notes || "");
    setNewClientDialog(true);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Clientes</h1>
        <Card><CardContent className="flex items-center justify-center h-64"><Loader2 className="h-6 w-6 animate-spin mr-2" /> Cargando...</CardContent></Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Clientes</h1>
          <p className="text-muted-foreground">Gestión de cartera de clientes</p>
        </div>
        <Dialog open={newClientDialog} onOpenChange={(o) => { setNewClientDialog(o); if (!o) resetForm(); }}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" /> Añadir cliente</Button>
          </DialogTrigger>
          <DialogContent aria-label="Gestión de cliente">
            <DialogHeader>
              <DialogTitle>{editingClient ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={editingClient ? handleEdit : handleCreate} className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
              <div>
                <Label>Nombre *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <Label>NIF / CIF</Label>
                <Input value={nif} onChange={(e) => setNif(e.target.value)} placeholder="B12345678" />
              </div>
              <div>
                <Label>Email</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label>Teléfono</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <Label>Dirección</Label>
                <Input value={workAddress} onChange={(e) => setWorkAddress(e.target.value)} placeholder="Dirección del cliente" />
              </div>
              <div>
                <Label>Notas</Label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <DialogFooter>
                <Button type="submit" loading={isSaving}>
                  {editingClient ? "Guardar" : "Crear"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lista de clientes ({clients.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>NIF</TableHead>
                <TableHead>Contacto</TableHead>
                <TableHead>Presupuestos</TableHead>
                <TableHead>Proyectos</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Sin clientes registrados
                  </TableCell>
                </TableRow>
              ) : (
                clients.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>{c.nif || "—"}</TableCell>
                    <TableCell>
                      {c.email && <Mail className="h-4 w-4 inline mr-1 text-muted-foreground" />}
                      {c.email || c.phone || "—"}
                    </TableCell>
                    <TableCell>{c._count.quotes}</TableCell>
                    <TableCell>{c._count.projects}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(c)} title="Editar">
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(c)} className="text-destructive hover:text-destructive" title="Eliminar">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
