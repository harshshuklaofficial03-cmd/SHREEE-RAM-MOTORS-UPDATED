'use client';

import * as React from 'react';
import Image from 'next/image';
import { Maximize2, ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { WORKSHOP_CONFIG } from '@/lib/config';
import {
  GALLERY_ITEMS,
  GALLERY_CATEGORIES,
  HAS_GENUINE_WORKSHOP_PHOTOS,
} from '@/lib/gallery-data';
import { useLanguage } from '@/components/public/language-context';
import { Button } from '@/components/ui/button';

export function GalleryClient() {
  const { lang, copy } = useLanguage();
  const [activeCategory, setActiveCategory] = React.useState<string>('all');
  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();

  const filteredItems = React.useMemo(
    () =>
      activeCategory === 'all'
        ? GALLERY_ITEMS
        : GALLERY_ITEMS.filter((item) => item.category === activeCategory),
    [activeCategory],
  );

  const selectedPhoto =
    selectedIndex !== null && filteredItems[selectedIndex] ? filteredItems[selectedIndex] : null;

  const showPrev = React.useCallback(() => {
    setSelectedIndex((prev) => {
      if (prev === null || filteredItems.length === 0) return prev;
      return (prev - 1 + filteredItems.length) % filteredItems.length;
    });
  }, [filteredItems.length]);

  const showNext = React.useCallback(() => {
    setSelectedIndex((prev) => {
      if (prev === null || filteredItems.length === 0) return prev;
      return (prev + 1) % filteredItems.length;
    });
  }, [filteredItems.length]);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (selectedPhoto && !dialog.open) {
      dialog.showModal();
    } else if (!selectedPhoto && dialog.open) {
      dialog.close();
    }
  }, [selectedPhoto]);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setSelectedIndex(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!dialog.open) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        showPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        showNext();
      }
    };

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => e.target === dialog;

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('keydown', handleKeyDown);
    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('keydown', handleKeyDown);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [showPrev, showNext]);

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
              ? 'शांतिपुरम, प्रयागराज स्थित श्री राम मोटर्स की हाइड्रोलिक लिफ्ट बे, प्रवेश द्वार, कस्टमर लाउंज और सर्विस यार्ड की वास्तविक झलक।'
              : 'Authentic views of our covered hydraulic lift bays, main entrance, customer lounge, bodywork area, and compound in Prayagraj.'}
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
                  onClick={() => {
                    setSelectedIndex(null);
                    setActiveCategory(cat.id);
                  }}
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
                  className={`rounded-lg border border-[#E2E8F0] bg-white overflow-hidden flex flex-col shadow-sm hover:shadow-md transition-shadow ${
                    isLead ? 'sm:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedIndex(index)}
                    className={`relative w-full bg-[#10243A] overflow-hidden group text-left cursor-pointer ${
                      isLead ? 'aspect-[16/9]' : 'aspect-[16/10]'
                    }`}
                    aria-label={
                      lang === 'hi'
                        ? `${item.titleHi} को फुलस्क्रीन में देखें`
                        : `Preview ${item.title} fullscreen`
                    }
                  >
                    <Image
                      src={item.imageUrl}
                      data-srm-photo={item.imageUrl.split('/').pop()?.split('.')[0]}
                      alt={lang === 'hi' ? item.altHi : item.alt}
                      fill
                      priority={index === 0}
                      fetchPriority={index === 0 ? 'high' : undefined}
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
                        onClick={() => setSelectedIndex(index)}
                        className="font-bold text-[#10243A] hover:text-[#EA580C] transition-colors cursor-pointer py-1"
                      >
                        {lang === 'hi' ? 'फुलस्क्रीन में देखें' : 'Fullscreen Preview'}
                      </button>
                      <Button
                        href={
                          item.serviceId
                            ? `/book?service=${encodeURIComponent(item.serviceId)}`
                            : '/book'
                        }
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

      {/* Fullscreen Lightbox Preview */}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="w-[100vw] h-[100dvh] max-w-none max-h-none m-0 p-0 bg-[#07111E]/95 text-white border-0 open:flex open:flex-col"
      >
        {selectedPhoto && (
          <>
            {/* Top Bar */}
            <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0C1B2E]/90 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#FB923C]">
                  <span>
                    {lang === 'hi' ? selectedPhoto.categoryLabelHi : selectedPhoto.categoryLabel}
                  </span>
                  <span className="text-white/40">•</span>
                  <span className="text-white/75 tabular-nums">
                    {(selectedIndex ?? 0) + 1} / {filteredItems.length}
                  </span>
                </div>
                <h2 id={titleId} className="font-heading text-sm sm:text-base font-bold text-white truncate">
                  {lang === 'hi' ? selectedPhoto.titleHi : selectedPhoto.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/5 text-white hover:bg-[#EA580C] hover:border-[#EA580C] transition-colors cursor-pointer"
                aria-label={lang === 'hi' ? 'फुलस्क्रीन बंद करें' : 'Close fullscreen preview'}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </header>

            {/* Main Viewport Image + Prev/Next Controls */}
            <div className="relative flex-1 min-h-0 flex items-center justify-center p-3 sm:p-8 select-none">
              {filteredItems.length > 1 && (
                <button
                  type="button"
                  onClick={showPrev}
                  className="absolute left-2 sm:left-5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0C1B2E]/85 border border-white/20 text-white hover:bg-[#EA580C] hover:border-[#EA580C] transition-colors cursor-pointer"
                  aria-label={lang === 'hi' ? 'पिछला फोटो' : 'Previous photo'}
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              )}

              <div className="relative w-full h-full max-w-6xl max-h-[76dvh]">
                <Image
                  src={selectedPhoto.imageUrl}
                  data-srm-photo={selectedPhoto.imageUrl.split('/').pop()?.split('.')[0]}
                  alt={lang === 'hi' ? selectedPhoto.altHi : selectedPhoto.alt}
                  fill
                  sizes="100vw"
                  className="object-contain"
                />
              </div>

              {filteredItems.length > 1 && (
                <button
                  type="button"
                  onClick={showNext}
                  className="absolute right-2 sm:right-5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0C1B2E]/85 border border-white/20 text-white hover:bg-[#EA580C] hover:border-[#EA580C] transition-colors cursor-pointer"
                  aria-label={lang === 'hi' ? 'अगला फोटो' : 'Next photo'}
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Footer Caption + Actions */}
            <footer className="px-4 sm:px-6 py-3.5 border-t border-white/10 bg-[#0C1B2E]/90 shrink-0">
              <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#CBD5E1] leading-relaxed max-w-3xl">
                  {lang === 'hi' ? selectedPhoto.captionHi : selectedPhoto.caption}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => dialogRef.current?.close()}
                    className="border-white/20 bg-transparent text-white hover:bg-white/10"
                  >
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
            </footer>
          </>
        )}
      </dialog>
    </div>
  );
}
