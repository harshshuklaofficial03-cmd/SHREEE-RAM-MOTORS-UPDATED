'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, ShieldCheck, Wrench } from 'lucide-react';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import type { StaffAccountRecord } from '@/lib/services/workshop-store';
import type { InternalMechanic } from '@/lib/mock-data';
import { formatDate } from '@/lib/utils';

interface ConfigurablePerm {
  key: string;
  label: string;
  description: string;
}

export function TeamClient() {
  const [users, setUsers] = useState<StaffAccountRecord[]>([]);
  const [availablePerms, setAvailablePerms] = useState<ConfigurablePerm[]>([]);
  const [mechanics, setMechanics] = useState<InternalMechanic[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const [createMgrOpen, setCreateMgrOpen] = useState(false);
  const [editingPermsUser, setEditingPermsUser] = useState<StaffAccountRecord | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [mechModalOpen, setMechModalOpen] = useState(false);

  const [mgrForm, setMgrForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: 'Password@123',
    permissions: [] as string[],
  });

  const [mechForm, setMechForm] = useState({
    fullName: '',
    specialization: '',
    phone: '',
    assignedBay: 'Bay 1 (Mechanical Lift)',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, mRes] = await Promise.all([
        fetch('/api/dashboard/users', { cache: 'no-store' }),
        fetch('/api/dashboard/mechanics', { cache: 'no-store' }),
      ]);
      const uJson = await uRes.json();
      const mJson = await mRes.json();
      if (uRes.ok && uJson.success) {
        setUsers(uJson.data.items);
        setAvailablePerms(uJson.data.availablePermissions);
        if (mgrForm.permissions.length === 0) {
          setMgrForm((prev) => ({
            ...prev,
            permissions: uJson.data.availablePermissions.map((p: ConfigurablePerm) => p.key),
          }));
        }
      }
      if (mRes.ok && mJson.success) {
        setMechanics(mJson.data.items);
      }
    } finally {
      setLoading(false);
    }
  }, [mgrForm.permissions.length]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateManager = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/dashboard/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mgrForm),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback(json.error?.message || 'Unable to create Manager account');
    } else {
      setFeedback(`Created Manager account for ${json.data.fullName} (${json.data.email}).`);
      setCreateMgrOpen(false);
      setMgrForm({
        fullName: '',
        email: '',
        phone: '',
        password: 'Password@123',
        permissions: availablePerms.map((p) => p.key),
      });
      loadAll();
    }
  };

  const toggleAccountStatus = async (user: StaffAccountRecord) => {
    setFeedback('');
    const res = await fetch('/api/dashboard/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, isActive: !user.isActive }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback(json.error?.message || 'Failed to update status');
    } else {
      setFeedback(`${json.data.fullName} is now ${json.data.isActive ? 'Active' : 'Deactivated'}.`);
      loadAll();
    }
  };

  const handleSavePermissions = async () => {
    if (!editingPermsUser) return;
    setFeedback('');
    const res = await fetch('/api/dashboard/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: editingPermsUser.id, permissions: selectedPerms }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback(json.error?.message || 'Unable to update permissions');
    } else {
      setFeedback(`Updated operational permissions for ${json.data.fullName}.`);
      setEditingPermsUser(null);
      loadAll();
    }
  };

  const handleAddMechanic = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/dashboard/mechanics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mechForm),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback(json.error?.message || 'Unable to add internal mechanic');
    } else {
      setFeedback(`Added internal mechanic ${json.data.fullName} (no login access).`);
      setMechModalOpen(false);
      setMechForm({
        fullName: '',
        specialization: '',
        phone: '',
        assignedBay: 'Bay 1 (Mechanical Lift)',
      });
      loadAll();
    }
  };

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        title="Manager Accounts, Permissions & Technicians"
        description="Create Manager logins with scoped floor permissions and maintain internal technicians without login credentials."
        badge={<Badge variant="orange">Admin Only</Badge>}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setMechModalOpen(true)}>
              <Wrench className="w-4 h-4" aria-hidden="true" />
              Add Internal Mechanic
            </Button>
            <Button variant="accent" size="sm" onClick={() => setCreateMgrOpen(true)}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Create Manager Account
            </Button>
          </>
        }
      />

      {feedback && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      {/* STAFF LOGIN ACCOUNTS */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
            Dashboard Staff Accounts (Owner &amp; Managers)
          </CardTitle>
          <CardDescription>
            Managers can never be granted financial profitability, purchase costs, salaries, tax settings, or user administration privileges.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="p-6 text-center text-xs text-[#64748B]">Loading team accounts...</div>
          ) : (
            users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] p-4 bg-white"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#0F172A]">{u.fullName}</span>
                    <Badge variant={u.role === 'OWNER' ? 'orange' : 'info'}>
                      {u.role === 'OWNER' ? 'Admin (Owner)' : 'Manager (Supervisor)'}
                    </Badge>
                    <Badge variant={u.isActive ? 'success' : 'error'}>
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {u.email} • {u.phone} • Added {formatDate(u.createdAt)}
                  </p>
                  <p className="text-[11px] text-[#334155]">
                    Active permissions: <strong>{u.permissions.length}</strong>{' '}
                    {u.role === 'OWNER' ? '(All Owner + Operations)' : '(Scoped Floor Operations)'}
                  </p>
                </div>

                {u.role !== 'OWNER' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingPermsUser(u);
                        setSelectedPerms(u.permissions);
                      }}
                    >
                      Configure Permissions
                    </Button>
                    <Button
                      size="sm"
                      variant={u.isActive ? 'danger' : 'primary'}
                      onClick={() => toggleAccountStatus(u)}
                    >
                      {u.isActive ? 'Deactivate' : 'Reactivate'}
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* INTERNAL MECHANICS ROSTER (NO LOGIN) */}
      <Card>
        <CardHeader>
          <CardTitle>Internal Workshop Technicians Roster</CardTitle>
          <CardDescription>
            Assigned to bays and job cards internally by Manager or Admin. Mechanics do NOT have portal logins.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {mechanics.map((m) => (
            <div key={m.id} className="rounded-md border border-[#E2E8F0] p-3.5 bg-[#F8FAFC]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-xs text-[#0F172A]">{m.fullName}</span>
                <Badge variant="success">Internal Staff</Badge>
              </div>
              <p className="text-xs text-[#334155] mt-1">{m.specialization}</p>
              <p className="text-[11px] text-[#64748B] mt-1">
                {m.assignedBay} • {m.phone || 'Workshop Desk'}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* CREATE MANAGER MODAL */}
      <Modal
        isOpen={createMgrOpen}
        onClose={() => setCreateMgrOpen(false)}
        maxWidth="xl"
        title="Create Workshop Manager Account"
        description="Assign login credentials and exact operational capabilities."
      >
        <form onSubmit={handleCreateManager} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="mgr-name">Full Name *</Label>
              <Input
                id="mgr-name"
                required
                value={mgrForm.fullName}
                onChange={(e) => setMgrForm({ ...mgrForm, fullName: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="mgr-email">Work Email *</Label>
              <Input
                id="mgr-email"
                type="email"
                required
                value={mgrForm.email}
                onChange={(e) => setMgrForm({ ...mgrForm, email: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="mgr-phone">Mobile Number *</Label>
              <Input
                id="mgr-phone"
                required
                value={mgrForm.phone}
                onChange={(e) => setMgrForm({ ...mgrForm, phone: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="mgr-pass">Temporary Password (min 8 chars) *</Label>
              <Input
                id="mgr-pass"
                required
                minLength={8}
                value={mgrForm.password}
                onChange={(e) => setMgrForm({ ...mgrForm, password: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#0F172A]">
              Allowed Manager Operational Permissions
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {availablePerms.map((p) => {
                const checked = mgrForm.permissions.includes(p.key);
                return (
                  <label
                    key={p.key}
                    className="flex items-start gap-2 rounded-md border border-[#E2E8F0] p-2.5 text-xs cursor-pointer hover:bg-[#F8FAFC]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setMgrForm((prev) => ({
                          ...prev,
                          permissions: checked
                            ? prev.permissions.filter((k) => k !== p.key)
                            : [...prev.permissions, p.key],
                        }))
                      }
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-semibold text-[#0F172A]">{p.label}</div>
                      <div className="text-[11px] text-[#64748B]">{p.description}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateMgrOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Create Manager Account
            </Button>
          </div>
        </form>
      </Modal>

      {/* CONFIGURE EXISTING MANAGER PERMISSIONS MODAL */}
      {editingPermsUser && (
        <Modal
          isOpen={Boolean(editingPermsUser)}
          onClose={() => setEditingPermsUser(null)}
          maxWidth="xl"
          title={`Configure Permissions — ${editingPermsUser.fullName}`}
          description="Checked permissions take effect immediately on API & server route checks."
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
              {availablePerms.map((p) => {
                const checked = selectedPerms.includes(p.key);
                return (
                  <label
                    key={p.key}
                    className="flex items-start gap-2 rounded-md border border-[#E2E8F0] p-2.5 text-xs cursor-pointer hover:bg-[#F8FAFC]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedPerms((prev) =>
                          checked ? prev.filter((k) => k !== p.key) : [...prev, p.key],
                        )
                      }
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-semibold text-[#0F172A]">{p.label}</div>
                      <div className="text-[11px] text-[#64748B]">{p.description}</div>
                    </div>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditingPermsUser(null)}>
                Cancel
              </Button>
              <Button variant="accent" onClick={handleSavePermissions}>
                Save Permissions
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ADD INTERNAL MECHANIC MODAL */}
      <Modal
        isOpen={mechModalOpen}
        onClose={() => setMechModalOpen(false)}
        title="Add Internal Workshop Technician"
        description="Mechanics are managed internally and are never assigned login credentials."
      >
        <form onSubmit={handleAddMechanic} className="space-y-3">
          <div>
            <Label htmlFor="mech-name">Technician Name *</Label>
            <Input
              id="mech-name"
              required
              value={mechForm.fullName}
              onChange={(e) => setMechForm({ ...mechForm, fullName: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="mech-spec">Specialization *</Label>
            <Input
              id="mech-spec"
              required
              value={mechForm.specialization}
              onChange={(e) => setMechForm({ ...mechForm, specialization: e.target.value })}
              placeholder="e.g. AC & Cooling Diagnostics"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="mech-bay">Primary Bay</Label>
              <Input
                id="mech-bay"
                value={mechForm.assignedBay}
                onChange={(e) => setMechForm({ ...mechForm, assignedBay: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="mech-phone">Phone (Internal Roster)</Label>
              <Input
                id="mech-phone"
                value={mechForm.phone}
                onChange={(e) => setMechForm({ ...mechForm, phone: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setMechModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Add Technician
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
