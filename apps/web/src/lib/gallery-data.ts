// ──────────────────────────────────────────────
// Gallery Visual Data & Service Imagery Reference
// Genuine client assets are prioritized when available in /public/images/gallery/.
// Illustrative licensed photography is clearly marked (isOwnerSupplied: false).
// ──────────────────────────────────────────────

export interface GalleryItem {
  id: string;
  title: string;
  titleHi: string;
  category: 'bays' | 'periodic' | 'diagnostics' | 'brakes' | 'battery' | 'tyres';
  categoryLabel: string;
  categoryLabelHi: string;
  imageUrl: string;
  alt: string;
  altHi: string;
  caption: string;
  captionHi: string;
  isOwnerSupplied: boolean;
  serviceId?: string;
}

export const GALLERY_CATEGORIES = [
  { id: 'all', label: 'All Views', labelHi: 'सभी फोटो' },
  { id: 'bays', label: 'Workshop Bays', labelHi: 'वर्कशॉप बे' },
  { id: 'periodic', label: 'Periodic Service', labelHi: 'पीरियोडिक सर्विस' },
  { id: 'diagnostics', label: 'Engine & Scan', labelHi: 'इंजन जांच' },
  { id: 'brakes', label: 'Brakes Care', labelHi: 'ब्रेक सर्विस' },
  { id: 'battery', label: 'Battery & Dashboard', labelHi: 'बैटरी व डैशबोर्ड' },
  { id: 'tyres', label: 'Wheel & Tyres', labelHi: 'पहिया व टायर' },
] as const;

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-bay-01',
    title: 'Multi-Bay Passenger Car Workshop',
    titleHi: 'मल्टी-बे कार सर्विस वर्कशॉप',
    category: 'bays',
    categoryLabel: 'Workshop Bays',
    categoryLabelHi: 'वर्कशॉप बे',
    imageUrl:
      'https://images.pexels.com/photos/33814734/pexels-photo-33814734.jpeg?auto=compress&cs=tinysrgb&w=1000',
    alt: 'Inside multi-bay passenger car service workshop with inspection lifts',
    altHi: 'लिफ्ट और सर्विस बे के साथ कार रिपेयर वर्कशॉप का दृश्य',
    caption:
      'Reference bay view: Indoor car servicing bays equipped for routine maintenance, inspections, and repairs.',
    captionHi:
      'संदर्भ फोटो: नियमित कार सर्विस, लिफ्ट जांच और रिपेयर के लिए व्यवस्थित वर्कशॉप बे।',
    isOwnerSupplied: false,
    serviceId: 'srv-gen-01',
  },
  {
    id: 'gal-per-02',
    title: 'Under-Hood Periodic Car Servicing',
    titleHi: 'इंजन जांच और पीरियोडिक सर्विस',
    category: 'periodic',
    categoryLabel: 'Periodic Service',
    categoryLabelHi: 'पीरियोडिक सर्विस',
    imageUrl:
      'https://images.unsplash.com/photo-1625047509168-a7026f36de04?auto=format&fit=crop&w=1000&q=80',
    alt: 'Mechanic inspecting under the open bonnet of a passenger car inside a service garage',
    altHi: 'गैरेज में खुली बोनट के नीचे कार इंजन की जांच करते हुए मैकेनिक',
    caption:
      'Reference service view: Routine periodic maintenance covering engine oil, filters, coolants, and safety checkpoints.',
    captionHi:
      'संदर्भ फोटो: इंजन ऑयल, फिल्टर, कूलेंट और सुरक्षा जांच सहित नियमित पीरियोडिक सर्विस।',
    isOwnerSupplied: false,
    serviceId: 'srv-gen-01',
  },
  {
    id: 'gal-mech-03',
    title: 'Engine Repair & Mechanical Maintenance',
    titleHi: 'इंजन रिपेयर व मैकेनिकल कार्य',
    category: 'diagnostics',
    categoryLabel: 'Engine & Scan',
    categoryLabelHi: 'इंजन जांच',
    imageUrl:
      'https://images.pexels.com/photos/29181490/pexels-photo-29181490.jpeg?auto=compress&cs=tinysrgb&w=900',
    alt: 'Workshop mechanic wearing gloves working with a spanner on a car engine block',
    altHi: 'वर्कशॉप में दस्ताने पहनकर कार के इंजन पर काम करते मैकेनिक',
    caption:
      'Reference mechanical view: Precision wrench work on cylinder assemblies, hoses, and mountings.',
    captionHi:
      'संदर्भ फोटो: इंजन के हिस्सों, पाइप लाइन और माउंटिंग पर सावधानीपूर्वक मैकेनिकल काम।',
    isOwnerSupplied: false,
    serviceId: 'srv-rep-09',
  },
  {
    id: 'gal-brk-04',
    title: 'Disc Brake Rotor & Caliper Care',
    titleHi: 'डिस्क ब्रेक और कैलिपर सर्विस',
    category: 'brakes',
    categoryLabel: 'Brakes Care',
    categoryLabelHi: 'ब्रेक सर्विस',
    imageUrl:
      'https://images.pexels.com/photos/833320/pexels-photo-833320.jpeg?auto=compress&cs=tinysrgb&w=900',
    alt: 'Close-up of automotive ventilated disc brake rotor and caliper assembly',
    altHi: 'कार के डिस्क ब्रेक रोटर और कैलिपर हिस्से की नजदीकी फोटो',
    caption:
      'Reference brake care: Brake pad thickness check, disc surface cleaning, and hydraulic bleeding.',
    captionHi:
      'संदर्भ फोटो: ब्रेक पैड जांच, डिस्क सफाई और ब्रेक ऑयल ब्लीडिंग कार्य।',
    isOwnerSupplied: false,
    serviceId: 'srv-brk-04',
  },
  {
    id: 'gal-bat-05',
    title: '12V Car Battery & Terminal Service',
    titleHi: 'कार बैटरी व टर्मिनल की जांच',
    category: 'battery',
    categoryLabel: 'Battery & Dashboard',
    categoryLabelHi: 'बैटरी व डैशबोर्ड',
    imageUrl:
      'https://images.pexels.com/photos/37177070/pexels-photo-37177070.jpeg?auto=compress&cs=tinysrgb&w=900',
    alt: '12V automotive battery mounted neatly inside car engine compartment',
    altHi: 'कार के इंजन कंपार्टमेंट में लगी 12V बैटरी और टर्मिनल',
    caption:
      'Reference electrical view: 12V battery terminal cleanup, cranking load test, and charging inspection.',
    captionHi:
      'संदर्भ फोटो: बैटरी टर्मिनल की सफाई, स्टार्टिंग पावर चेक और अल्टरनेटर चार्जिंग जांच।',
    isOwnerSupplied: false,
    serviceId: 'srv-bat-06',
  },
  {
    id: 'gal-belt-06',
    title: 'AC Compressor & Drive Belt Assembly',
    titleHi: 'AC कंप्रेसर और इंजन ड्राइव बेल्ट जांच',
    category: 'periodic',
    categoryLabel: 'Periodic Service',
    categoryLabelHi: 'पीरियोडिक सर्विस',
    imageUrl:
      'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=80',
    alt: 'Engine bay alternator, AC compressor pulley and drive belt mechanism',
    altHi: 'इंजन के अल्टरनेटर, AC कंप्रेसर पुली और ड्राइव बेल्ट का दृश्य',
    caption:
      'Reference belt & cooling check: Drive belt tension, AC compressor clutch, and cooling line inspection.',
    captionHi:
      'संदर्भ फोटो: ड्राइव बेल्ट, AC कंप्रेसर पुली और कूलिंग पाइप की नियमित जांच।',
    isOwnerSupplied: false,
    serviceId: 'srv-ac-05',
  },
  {
    id: 'gal-dash-07',
    title: 'Dashboard Meters, Steering & AC Checks',
    titleHi: 'डैशबोर्ड मीटर, स्टीयरिंग व AC जांच',
    category: 'battery',
    categoryLabel: 'Battery & Dashboard',
    categoryLabelHi: 'बैटरी व डैशबोर्ड',
    imageUrl:
      'https://images.unsplash.com/photo-1778793793530-74800e7d23d1?auto=format&fit=crop&w=900&q=80',
    alt: 'Passenger car steering wheel, instrument cluster gauges and interior dashboard',
    altHi: 'कार का स्टीयरिंग व्हील और डैशबोर्ड मीटर डिस्प्ले',
    caption:
      'Reference diagnostic check: Inspecting dashboard warning lamps, steering feel, switches, and cabin AC cooling.',
    captionHi:
      'संदर्भ फोटो: डैशबोर्ड वॉर्निंग लाइट, स्टीयरिंग कंट्रोल और केबिन AC कूलिंग की जांच।',
    isOwnerSupplied: false,
    serviceId: 'srv-diag-03',
  },
  {
    id: 'gal-tyre-08',
    title: 'Tyre Check & Wheel Care',
    titleHi: 'टायर व व्हील बैलेंसिंग जांच',
    category: 'tyres',
    categoryLabel: 'Wheel & Tyres',
    categoryLabelHi: 'पहिया व टायर',
    imageUrl:
      'https://images.unsplash.com/photo-1578844251758-2f71da64c96f?auto=format&fit=crop&w=900&q=80',
    alt: 'Stacks of passenger car tyres in automotive wheel workshop bay',
    altHi: 'वर्कशॉप में रखे यात्री कार के टायरों की जांच',
    caption:
      'Reference wheel service: Tyre tread check, rotation, and suspension wear inspection.',
    captionHi:
      'संदर्भ फोटो: टायर की घिसावट, व्हील रोटेशन और सस्पेंशन बैलेंस की जांच।',
    isOwnerSupplied: false,
    serviceId: 'srv-susp-08',
  },
];

export const HAS_GENUINE_WORKSHOP_PHOTOS = GALLERY_ITEMS.some((g) => g.isOwnerSupplied);
