'use client';

import * as React from 'react';
import Image from 'next/image';
import { Maximize2, ArrowRight } from 'lucide-react';
import { WORKSHOP_CONFIG } from '@/lib/config';
import {
  GALLERY_ITEMS,
  GALLERY_CATEGORIES,
  GalleryItem,
  HAS_GENUINE_WORKSHOP_PHOTOS,
} from '@/lib/gallery-data';
import { useLanguage } from '@/components/public/language-context';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

export function GalleryClient() {
  const { lang, copy } = useLanguage();
  const [activeCategory, setActiveCategory] = React.useState<string>('all');
  const [selectedPhoto, setSelectedPhoto] = React.useState<GalleryItem | null>(null);

  const filteredItems =
    activeCategory === 'all'
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === activeCategory);

  return (
    <div className="flex flex-col bilingual-copy">
      {/* Compact Header */}
      <section className="bg-[#10243A] text-white border-b border-[#1E3A5F] py-6 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#FB923C]">
            {WORKSHOP_CONFIG.addressShort}
          </p>
          <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-white max-w-2xl">
            {copy.galleryStrip.heading}
          </h1>
          <p className="text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
            {lang === 'hi'
              ? 'हाइड्रोलिक लिफ्ट, इंजन डायग्नोस्टिक स्कैनिंग, ब्रेक और AC सर्विस बे की कार्यप्रणाली देखें।'
              : 'Visual overview of periodic servicing, OBD diagnostic scanning, brake rotor work, battery checks, and AC care.'}
          </p>
        </div>
      </section>

      {/* Filter Bar + Gallery */}
      <section className="py-8 sm:py-10 bg-[#F5F6F8] min-h-[540px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {!HAS_GENUINE_WORKSHOP_PHOTOS && (
            <div className="rounded-md border border-[#CBD5E1] bg-white px-4 py-3 text-xs text-[#475569]">
              {copy.galleryStrip.illustrativeBanner}
            </div>
          )}

          <div
            role="tablist"
            aria-label={lang === 'hi' ? 'फोटो श्रेणी' : 'Gallery categories'}
            className="flex items-center gap-2 overflow-x-auto pb-2"
          >
            {GALLERY_CATEGORIES.map((cat) => {
              const count =
                cat.id === 'all'
                  ? GALLERY_ITEMS.length
                  : GALLERY_ITEMS.filter((i) => i.category === cat.id).length;
              const isSelected = activeCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3.5 min-h-[42px] rounded-md text-xs font-bold whitespace-nowrap border transition-colors flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-[#10243A] text-white border-[#10243A]'
                      : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#10243A]'
                  }`}
                >
                  <span>{lang === 'hi' ? cat.labelHi : cat.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded tabular-nums ${
                      isSelected ? 'bg-[#EA580C] text-white' : 'bg-[#F5F6F8] text-[#64748B]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredItems.map((item, index) => {
              const isLead = activeCategory === 'all' && index === 0;
              return (
                <article
                  key={item.id}
                  className={`rounded-lg border border-[#E2E8F0] bg-white overflow-hidden flex flex-col ${
                    isLead ? 'sm:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPhoto(item)}
                    className={`relative w-full bg-[#10243A] overflow-hidden group text-left cursor-pointer ${
                      isLead ? 'aspect-[16/9]' : 'aspect-[16/10]'
                    }`}
                    aria-label={lang === 'hi' ? `${item.titleHi} देखें` : `View ${item.title}`}
                  >
                    <Image
                      src={item.imageUrl}
                      alt={lang === 'hi' ? item.altHi : item.alt}
                      fill
                      priority={index === 0}
                      loading={index === 0 ? undefined : 'lazy'}
                      sizes={
                        isLead
                          ? '(max-width: 1024px) 100vw, 66vw'
                          : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'
                      }
                      className="object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                    <span className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#10243A]/85 text-white opacity-95 group-hover:bg-[#EA580C] transition-colors">
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                        {lang === 'hi' ? item.categoryLabelHi : item.categoryLabel}
                      </span>
                      <h2 className="font-heading text-base font-bold text-[#10243A] mt-0.5">
                        {lang === 'hi' ? item.titleHi : item.title}
                      </h2>
                      <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                        {lang === 'hi' ? item.captionHi : item.caption}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => setSelectedPhoto(item)}
                        className="font-bold text-[#10243A] hover:text-[#EA580C] transition-colors cursor-pointer py-1"
                      >
                        {lang === 'hi' ? 'बड़ा फोटो देखें' : 'Inspect View'}
                      </button>
                      <Button
                        href={item.serviceId ? `/book?service=${encodeURIComponent(item.serviceId)}` : '/book'}
                        variant="ghost"
                        size="sm"
                        className="min-h-[36px] px-2 text-xs text-[#EA580C]"
                      >
                        <span>{copy.nav.book}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <Modal
        isOpen={Boolean(selectedPhoto)}
        onClose={() => setSelectedPhoto(null)}
        title={selectedPhoto ? (lang === 'hi' ? selectedPhoto.titleHi : selectedPhoto.title) : ''}
        description={
          selectedPhoto
            ? lang === 'hi'
              ? selectedPhoto.categoryLabelHi
              : selectedPhoto.categoryLabel
            : ''
        }
        maxWidth="2xl"
      >
        {selectedPhoto && (
          <div className="space-y-4">
            <div className="relative aspect-[16/10] w-full rounded-md overflow-hidden bg-[#10243A] border border-[#E2E8F0]">
              <Image
                src={selectedPhoto.imageUrl}
                alt={lang === 'hi' ? selectedPhoto.altHi : selectedPhoto.alt}
                fill
                sizes="(max-width: 768px) 100vw, 720px"
                className="object-cover"
              />
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">
              {lang === 'hi' ? selectedPhoto.captionHi : selectedPhoto.caption}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
              <span className="text-[11px] text-[#64748B]">{WORKSHOP_CONFIG.addressShort}</span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setSelectedPhoto(null)}>
                  {lang === 'hi' ? 'बंद करें' : 'Close'}
                </Button>
                <Button
                  href={
                    selectedPhoto.serviceId
                      ? `/book?service=${encodeURIComponent(selectedPhoto.serviceId)}`
                      : '/book'
                  }
                  variant="accent"
                  size="sm"
                >
                  {copy.nav.book}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
