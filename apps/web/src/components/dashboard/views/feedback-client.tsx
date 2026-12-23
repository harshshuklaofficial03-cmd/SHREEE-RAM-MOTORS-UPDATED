'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe,
  MessageSquareHeart,
  Search,
  Star,
} from 'lucide-react';
import { DashboardPageHeader, FilterBar, KpiCard } from '@/components/dashboard/dashboard-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDate, formatPaise } from '@/lib/utils';
import type { CustomerFeedbackDto } from '@/lib/domain-types';

interface FeedbackSummary {
  totalCount: number;
  averageOverallRating: number;
  lowRatingCount: number;
  openComplaintsCount: number;
  approvedTestimonialsCount: number;
}

interface CustomerHistoryVisit {
  jobCardId: string;
  jobCardNumber: string;
  registrationNumber: string;
  carModel: string;
  status: string;
  createdAt?: string;
  actualCompletion?: string;
  invoiceNumber?: string;
  totalAmountPaise?: number;
  invoiceStatus?: string;
}

interface FeedbackDetailData {
  feedback: CustomerFeedbackDto;
  customerHistory: {
    visits: CustomerHistoryVisit[];
    previousFeedback: CustomerFeedbackDto[];
  };
}

function resolutionBadge(status: CustomerFeedbackDto['resolutionStatus']) {
  if (status === 'resolved') return <Badge variant="success">Resolved</Badge>;
  if (status === 'in_progress') return <Badge variant="warning">In Progress</Badge>;
  if (status === 'open') return <Badge variant="error">Open Complaint</Badge>;
  return <Badge variant="default">No Action Needed</Badge>;
}

function StarsInline({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-[#EA580C]" aria-label={`${count} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} className={`w-3.5 h-3.5 ${s <= count ? 'fill-[#EA580C]' : 'text-slate-200'}`} aria-hidden="true" />
      ))}
    </span>
  );
}

export function FeedbackClient() {
  const [items, setItems] = useState<CustomerFeedbackDto[]>([]);
  const [summary, setSummary] = useState<FeedbackSummary>({
    totalCount: 0,
    averageOverallRating: 0,
    lowRatingCount: 0,
    openComplaintsCount: 0,
    approvedTestimonialsCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [resolutionFilter, setResolutionFilter] = useState('all');
  const [testimonialFilter, setTestimonialFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<FeedbackDetailData | null>(null);
  const [resStatus, setResStatus] = useState<CustomerFeedbackDto['resolutionStatus']>('open');
  const [resNotes, setResNotes] = useState('');
  const [resError, setResError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState('');

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      sp.set('page', String(page));
      sp.set('limit', '20');
      if (q.trim()) sp.set('q', q.trim());
      if (ratingFilter !== 'all') sp.set('rating', ratingFilter);
      if (resolutionFilter !== 'all') sp.set('resolutionStatus', resolutionFilter);
      if (testimonialFilter !== 'all') sp.set('testimonialStatus', testimonialFilter);
      if (fromDate) sp.set('from', fromDate);
      if (toDate) sp.set('to', toDate);

      const res = await fetch(`/api/dashboard/feedback?${sp.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setItems(json.data.items);
        setTotal(json.data.total || 0);
        setHasMore(Boolean(json.data.hasMore));
        if (json.data.summary) setSummary(json.data.summary);
      }
    } finally {
      setLoading(false);
    }
  }, [page, q, ratingFilter, resolutionFilter, testimonialFilter, fromDate, toDate]);

  const openDetail = useCallback(async (id: string) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setActionMsg('');
    setResError('');
    try {
      const res = await fetch(`/api/dashboard/feedback?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setDetail(json.data);
        setResStatus(json.data.feedback.resolutionStatus);
        setResNotes(json.data.feedback.resolutionNotes || '');
      }
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const r = sp.get('rating');
    const fid = sp.get('feedbackId');
    if (r === 'low') setRatingFilter('low');
    if (fid) void openDetail(fid);
  }, [openDetail]);

  useEffect(() => {
    const timer = setTimeout(() => void loadList(), 150);
    return () => clearTimeout(timer);
  }, [loadList]);

  const handleSaveResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    if (resStatus === 'resolved' && resNotes.trim().length < 3) {
      setResError('Please enter resolution notes before marking this complaint resolved.');
      document.getElementById('fb-res-notes')?.focus();
      return;
    }
    setActionBusy(true);
    setResError('');
    setActionMsg('');
    try {
      const res = await fetch('/api/dashboard/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: detail.feedback.id,
          action: 'RESOLVE',
          resolutionStatus: resStatus,
          resolutionNotes: resNotes.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (json.error?.fields?.resolutionNotes) setResError(json.error.fields.resolutionNotes);
        else setResError(json.error?.message || 'Unable to update complaint status.');
        return;
      }
      setDetail((prev) => (prev ? { ...prev, feedback: json.data } : prev));
      setActionMsg('Complaint resolution updated.');
      await loadList();
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleTestimonial = async (approved: boolean) => {
    if (!detail) return;
    setActionBusy(true);
    setActionMsg('');
    setResError('');
    try {
      const res = await fetch('/api/dashboard/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: detail.feedback.id,
          action: 'SET_TESTIMONIAL',
          approved,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setResError(json.error?.message || 'Unable to update testimonial status.');
        return;
      }
      setDetail((prev) => (prev ? { ...prev, feedback: json.data } : prev));
      setActionMsg(approved ? 'Approved for public website testimonials.' : 'Removed from public website testimonials.');
      await loadList();
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Customer Feedback & Complaint Resolution"
        description="Monitor post-delivery ratings, resolve low-rating complaints (3★ or below), inspect customer service history, and approve consented website testimonials."
        badge={<Badge variant="orange">Admin Only</Badge>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Total Reviews" value={summary.totalCount} icon={MessageSquareHeart} />
        <KpiCard
          label="Average Overall"
          value={summary.totalCount ? `${summary.averageOverallRating.toFixed(1)} / 5` : '—'}
          icon={Star}
          tone="accent"
        />
        <KpiCard
          label="Open Complaints (≤ 3★)"
          value={summary.openComplaintsCount}
          hint={`${summary.lowRatingCount} total low ratings`}
          icon={AlertTriangle}
          tone={summary.openComplaintsCount > 0 ? 'danger' : 'success'}
        />
        <KpiCard
          label="Published Testimonials"
          value={summary.approvedTestimonialsCount}
          icon={Globe}
          tone="success"
        />
      </div>

      <FilterBar>
        <div className="sm:col-span-6 lg:col-span-3 relative min-w-0">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" aria-hidden="true" />
          <Input
            aria-label="Search feedback"
            placeholder="Search customer, phone, job card, vehicle..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-6 lg:col-span-2 min-w-0">
          <Select
            aria-label="Filter by rating"
            value={ratingFilter}
            onChange={(e) => {
              setRatingFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Ratings</option>
            <option value="low">3★ or Below (Alerts)</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </Select>
        </div>
        <div className="sm:col-span-4 lg:col-span-2 min-w-0">
          <Select
            aria-label="Filter by resolution status"
            value={resolutionFilter}
            onChange={(e) => {
              setResolutionFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Resolutions</option>
            <option value="open">Open Complaint</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="none">No Action Needed</option>
          </Select>
        </div>
        <div className="sm:col-span-4 lg:col-span-2 min-w-0">
          <Select
            aria-label="Filter by testimonial status"
            value={testimonialFilter}
            onChange={(e) => {
              setTestimonialFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Testimonials</option>
            <option value="pending_approval">Consented (Pending)</option>
            <option value="approved">Published on Site</option>
            <option value="no_consent">No Public Consent</option>
          </Select>
        </div>
        <div className="sm:col-span-4 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 min-w-0">
          <Input
            type="date"
            aria-label="From date"
            className="min-w-0"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
          />
          <Input
            type="date"
            aria-label="To date"
            className="min-w-0"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading customer feedback...</div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={MessageSquareHeart}
            title="No customer feedback found"
            description="Feedback appears here once customers submit their rating link after vehicle delivery."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Submitted</TableHead>
                <TableHead>Customer &amp; Vehicle</TableHead>
                <TableHead>Overall</TableHead>
                <TableHead>Category Breakdown</TableHead>
                <TableHead>Complaint Status</TableHead>
                <TableHead>Testimonial</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow
                  key={item.id}
                  className="cursor-pointer hover:bg-[#F8FAFC]"
                  onClick={() => void openDetail(item.id)}
                >
                  <TableCell className="text-xs text-[#475569] whitespace-nowrap">
                    {formatDate(item.submittedAt)}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-xs text-[#0F172A]">{item.customerName}</div>
                    <div className="text-[11px] text-[#64748B]">
                      {item.customerPhone} • {item.jobCardNumber}
                      {item.registrationNumber ? ` (${item.registrationNumber})` : ''}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <StarsInline count={item.overallRating} />
                      <span className="text-xs font-bold text-[#0F172A] tabular-nums">
                        {item.overallRating}/5
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-[11px] text-[#475569]">
                    Quality {item.serviceQualityRating}★ • Staff {item.staffBehaviourRating}★ • Pricing {item.pricingRating}★ • Delivery {item.deliveryRating}★
                  </TableCell>
                  <TableCell>{resolutionBadge(item.resolutionStatus)}</TableCell>
                  <TableCell>
                    {item.adminApprovedForPublic ? (
                      <Badge variant="success">Published</Badge>
                    ) : item.publicConsent ? (
                      <Badge variant="warning">Consented (Pending)</Badge>
                    ) : (
                      <Badge variant="default">Private</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        void openDetail(item.id);
                      }}
                    >
                      Inspect
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {total > 20 && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
            <span>
              Page {page} • {total} total reviews
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="w-4 h-4" /> Prev
              </Button>
              <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Modal
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        maxWidth="2xl"
        title={detail ? `Feedback — ${detail.feedback.jobCardNumber}` : 'Feedback Details'}
        description={
          detail
            ? `${detail.feedback.customerName} (${detail.feedback.customerPhone}) • ${detail.feedback.carModel || detail.feedback.registrationNumber}`
            : ''
        }
      >
        {detailLoading || !detail ? (
          <div className="p-6 text-center text-xs text-[#64748B]">Loading feedback &amp; customer history...</div>
        ) : (
          <div className="space-y-5 text-xs">
            {actionMsg && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{actionMsg}</span>
              </div>
            )}
            {resError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800 font-medium" role="alert">
                {resError}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div>
                <span className="text-[11px] text-[#64748B] block">Overall</span>
                <strong className="text-sm text-[#0F172A]">{detail.feedback.overallRating}/5 ★</strong>
              </div>
              <div>
                <span className="text-[11px] text-[#64748B] block">Service Quality</span>
                <strong className="text-sm text-[#0F172A]">{detail.feedback.serviceQualityRating}/5 ★</strong>
              </div>
              <div>
                <span className="text-[11px] text-[#64748B] block">Staff Behaviour</span>
                <strong className="text-sm text-[#0F172A]">{detail.feedback.staffBehaviourRating}/5 ★</strong>
              </div>
              <div>
                <span className="text-[11px] text-[#64748B] block">Pricing</span>
                <strong className="text-sm text-[#0F172A]">{detail.feedback.pricingRating}/5 ★</strong>
              </div>
              <div>
                <span className="text-[11px] text-[#64748B] block">Delivery</span>
                <strong className="text-sm text-[#0F172A]">{detail.feedback.deliveryRating}/5 ★</strong>
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] p-3 space-y-1">
              <div className="font-semibold text-[#0F172A]">Customer Written Feedback</div>
              <p className="text-[#334155] leading-relaxed">
                {detail.feedback.comment ? detail.feedback.comment : 'No written comment provided.'}
              </p>
            </div>

            {/* Public Website Testimonial Governance */}
            <div className="rounded-lg border border-[#E2E8F0] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-[#0F172A]">Website Testimonial Approval</div>
                <p className="text-[11px] text-[#64748B]">
                  {detail.feedback.publicConsent
                    ? 'Customer gave explicit consent to feature this review on the public website.'
                    : 'Customer did NOT consent to public website display.'}
                </p>
              </div>
              {detail.feedback.publicConsent ? (
                detail.feedback.adminApprovedForPublic ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actionBusy}
                    onClick={() => void handleToggleTestimonial(false)}
                  >
                    Unpublish Testimonial
                  </Button>
                ) : (
                  <Button
                    variant="accent"
                    size="sm"
                    disabled={actionBusy}
                    onClick={() => void handleToggleTestimonial(true)}
                  >
                    Approve for Website
                  </Button>
                )
              ) : (
                <Badge variant="default">Consent Required</Badge>
              )}
            </div>

            {/* Complaint Resolution Form */}
            <form onSubmit={handleSaveResolution} noValidate className="rounded-lg border border-[#E2E8F0] p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#0F172A]">Complaint Resolution</span>
                {resolutionBadge(detail.feedback.resolutionStatus)}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="fb-res-status">Status</Label>
                  <Select
                    id="fb-res-status"
                    value={resStatus}
                    onChange={(e) => setResStatus(e.target.value as CustomerFeedbackDto['resolutionStatus'])}
                  >
                    <option value="none">No Action Needed</option>
                    <option value="open">Open Complaint</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="fb-res-notes">Resolution Notes</Label>
                  <Textarea
                    id="fb-res-notes"
                    rows={2}
                    value={resNotes}
                    onChange={(e) => {
                      setResNotes(e.target.value);
                      if (resError) setResError('');
                    }}
                    placeholder="Record call-back summary, goodwill action, or resolution outcome..."
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={actionBusy}>
                  Save Resolution
                </Button>
              </div>
            </form>

            {/* Customer History */}
            <div className="rounded-lg border border-[#E2E8F0] p-3 space-y-2">
              <div className="font-semibold text-[#0F172A]">
                Customer Workshop History ({detail.customerHistory.visits.length} visits)
              </div>
              {detail.customerHistory.visits.length === 0 ? (
                <p className="text-[#64748B]">No prior visits found.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {detail.customerHistory.visits.map((v) => (
                    <div
                      key={v.jobCardId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#F1F5F9] bg-[#F8FAFC] px-2.5 py-1.5"
                    >
                      <span>
                        <strong>{v.jobCardNumber}</strong> • {v.registrationNumber} ({v.carModel})
                      </span>
                      <span className="text-[#64748B]">
                        {v.status}
                        {v.invoiceNumber ? ` • ${v.invoiceNumber}` : ''}
                        {typeof v.totalAmountPaise === 'number' ? ` • ${formatPaise(v.totalAmountPaise)}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
