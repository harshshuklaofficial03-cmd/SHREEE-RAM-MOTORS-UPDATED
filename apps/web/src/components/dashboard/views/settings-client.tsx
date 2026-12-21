'use client';

import React, { useEffect, useState } from 'react';
import { Save, SlidersHorizontal } from 'lucide-react';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/input';
import type { BusinessSettingsState } from '@/lib/services/workshop-store';

export function SettingsClient() {
  const [settings, setSettings] = useState<BusinessSettingsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/dashboard/settings', { cache: 'no-store' });
        const json = await res.json();
        if (active && res.ok && json.success) {
          setSettings(json.data);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setFeedback('');
    try {
      const res = await fetch('/api/dashboard/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback(json.error?.message || 'Unable to save workshop configuration');
      } else {
        setSettings(json.data);
        setFeedback('Workshop business, tax, service pricing, and Manager discount rules updated.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="p-8 text-center text-xs text-[#64748B]">
        Loading confidential business configuration...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <DashboardPageHeader
        title="Business, Tax, Pricing & Discount Settings"
        description="Configure GST rules, Manager discount approval caps, service base prices, and verified workshop profile details."
        badge={<Badge variant="orange">Admin Only</Badge>}
        actions={
          <Button type="submit" variant="accent" size="sm" isLoading={saving}>
            <Save className="w-4 h-4" aria-hidden="true" />
            Save All Settings
          </Button>
        }
      />

      {feedback && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              Manager Discount Limits &amp; Governance
            </CardTitle>
            <CardDescription>
              Any discount requested by a Manager above either threshold automatically requires Admin approval.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="set-disc-pct">Max Manager Discount (%)</Label>
                <Input
                  id="set-disc-pct"
                  type="number"
                  min={0}
                  max={100}
                  value={settings.managerMaxDiscountPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      managerMaxDiscountPercent: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="set-disc-flat">Max Flat Discount Cap (₹)</Label>
                <Input
                  id="set-disc-flat"
                  type="number"
                  min={0}
                  value={Math.round(settings.managerMaxDiscountPaise / 100)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      managerMaxDiscountPaise: Math.max(0, (Number(e.target.value) || 0) * 100),
                    })
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tax &amp; GST Invoice Settings</CardTitle>
            <CardDescription>
              Applied automatically on server-side invoice computation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="set-gst-rate">GST Rate (%)</Label>
                <Input
                  id="set-gst-rate"
                  type="number"
                  min={0}
                  max={28}
                  value={settings.gstRatePercent}
                  onChange={(e) =>
                    setSettings({ ...settings, gstRatePercent: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <Label htmlFor="set-prefix">Invoice Prefix</Label>
                <Input
                  id="set-prefix"
                  value={settings.invoicePrefix}
                  onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="set-gstin">Workshop GSTIN</Label>
                <Input
                  id="set-gstin"
                  value={settings.gstin}
                  onChange={(e) => setSettings({ ...settings, gstin: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="set-terms">Invoice Footer Terms</Label>
              <Textarea
                id="set-terms"
                value={settings.invoiceTerms}
                onChange={(e) => setSettings({ ...settings, invoiceTerms: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Service Pricing Configuration</CardTitle>
          <CardDescription>
            Adjust base workshop service rates used across bookings and estimates.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {settings.servicePricing.map((srv, index) => (
            <div key={srv.serviceId} className="rounded-md border border-[#E2E8F0] p-3.5 space-y-2">
              <div className="text-xs font-bold text-[#0F172A]">{srv.name}</div>
              <div className="text-[11px] text-[#64748B]">
                Category: {srv.category} • {srv.duration}
              </div>
              <div>
                <Label htmlFor={`srv-price-${srv.serviceId}`}>Base Price (₹)</Label>
                <Input
                  id={`srv-price-${srv.serviceId}`}
                  type="number"
                  min={0}
                  value={Math.round(srv.basePricePaise / 100)}
                  onChange={(e) => {
                    const updated = [...settings.servicePricing];
                    updated[index] = {
                      ...srv,
                      basePricePaise: Math.max(0, (Number(e.target.value) || 0) * 100),
                    };
                    setSettings({ ...settings, servicePricing: updated });
                  }}
                />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Business Profile &amp; Operating Hours</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="set-name">Workshop Legal Name</Label>
            <Input
              id="set-name"
              value={settings.workshopName}
              onChange={(e) => setSettings({ ...settings, workshopName: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="set-hours">Operating Hours</Label>
            <Input
              id="set-hours"
              value={settings.operatingHours}
              onChange={(e) => setSettings({ ...settings, operatingHours: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="set-addr">Registered Address</Label>
            <Input
              id="set-addr"
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
