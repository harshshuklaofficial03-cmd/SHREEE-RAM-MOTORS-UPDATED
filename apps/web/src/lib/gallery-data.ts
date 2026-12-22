// ──────────────────────────────────────────────
// Gallery Visual Data & Authentic Workshop Photography
// All photographs are authentic, privacy-protected views of Shree Ram Motors
// (Shantipuram, Phaphamau, Prayagraj).
// ──────────────────────────────────────────────

export interface GalleryItem {
  id: string;
  title: string;
  titleHi: string;
  category: 'bays' | 'facility' | 'repairs';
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
  { id: 'bays', label: 'Workshop & Lift Bays', labelHi: 'वर्कशॉप व लिफ्ट बे' },
  { id: 'facility', label: 'Entrance, Lounge & Yard', labelHi: 'प्रवेश, लाउंज व पार्किंग' },
  { id: 'repairs', label: 'Bodywork & Servicing', labelHi: 'बॉडीवर्क व सर्विसिंग' },
] as const;

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-bay-01',
    title: 'Covered 2-Post Hydraulic Lift Bays',
    titleHi: 'कवर्ड 2-पोस्ट हाइड्रोलिक लिफ्ट बे',
    category: 'bays',
    categoryLabel: 'Workshop & Lift Bays',
    categoryLabelHi: 'वर्कशॉप व लिफ्ट बे',
    imageUrl: '/images/workshop/hydraulic-lift-bay.webp',
    alt: 'Main covered service shed at Shree Ram Motors with a passenger car raised on a blue ATS ELGI 2-post hydraulic lift',
    altHi: 'श्री राम मोटर्स के कवर्ड सर्विस शेड में नीली ATS ELGI हाइड्रोलिक लिफ्ट पर उठी हुई कार',
    caption:
      'Main covered workshop shed equipped with ATS ELGI 2-post hydraulic lifts for underbody inspection, suspension, and periodic maintenance.',
    captionHi:
      'गाड़ी के निचले हिस्से, सस्पेंशन और पीरियोडिक सर्विस के लिए ATS ELGI 2-पोस्ट हाइड्रोलिक लिफ्ट से सुसज्जित मुख्य वर्कशॉप शेड।',
    isOwnerSupplied: true,
    serviceId: 'srv-gen-01',
  },
  {
    id: 'gal-fac-02',
    title: 'Shree Ram Motors Main Entrance Gate',
    titleHi: 'श्री राम मोटर्स मुख्य प्रवेश द्वार',
    category: 'facility',
    categoryLabel: 'Entrance, Lounge & Yard',
    categoryLabelHi: 'प्रवेश, लाउंज व पार्किंग',
    imageUrl: '/images/workshop/workshop-entrance.webp',
    alt: 'Front entrance gate of Shree Ram Motors on B.B.S. Engineering College Road, Phaphamau, Prayagraj with signage and paved driveway',
    altHi: 'बी.बी.एस. इंजीनियरिंग कॉलेज रोड, फाफामऊ, प्रयागराज स्थित श्री राम मोटर्स का मुख्य प्रवेश द्वार',
    caption:
      'Easy-access front entrance on B.B.S. Engineering College Road, Gaddopur, Phaphamau, leading straight into the service compound.',
    captionHi:
      'बी.बी.एस. इंजीनियरिंग कॉलेज रोड, गद्दोपुर, फाफामऊ पर स्थित मुख्य द्वार, जो सीधे सर्विस परिसर में जाता है।',
    isOwnerSupplied: true,
    serviceId: 'srv-gen-01',
  },
  {
    id: 'gal-fac-03',
    title: 'Customer Lounge & Spare Parts Store',
    titleHi: 'कस्टमर लाउंज व स्पेयर पार्ट्स स्टोर',
    category: 'facility',
    categoryLabel: 'Entrance, Lounge & Yard',
    categoryLabelHi: 'प्रवेश, लाउंज व पार्किंग',
    imageUrl: '/images/workshop/customer-lounge-store.webp',
    alt: 'Shree Ram Motors Customer Lounge, office, and spare parts store room facing a green lawn',
    altHi: 'हरे लॉन के सामने श्री राम मोटर्स का कस्टमर लाउंज, ऑफिस और स्पेयर पार्ट्स स्टोर रूम',
    caption:
      'Dedicated Customer Lounge for estimate consultation and waiting, alongside our in-house spare parts store room.',
    captionHi:
      'एस्टीमेट चर्चा और बैठने के लिए कस्टमर लाउंज, और पास में ही इन-हाउस स्पेयर पार्ट्स स्टोर रूम।',
    isOwnerSupplied: true,
    serviceId: 'srv-gen-01',
  },
  {
    id: 'gal-bay-04',
    title: 'Hydraulic Lift & Workbench Bay',
    titleHi: 'हाइड्रोलिक लिफ्ट व वर्कबेंच बे',
    category: 'bays',
    categoryLabel: 'Workshop & Lift Bays',
    categoryLabelHi: 'वर्कशॉप व लिफ्ट बे',
    imageUrl: '/images/workshop/service-bay-lift.webp',
    alt: 'SUV positioned in the ATS ELGI hydraulic lift bay beside the mechanical workbench',
    altHi: 'मैकेनिकल वर्कबेंच के पास ATS ELGI हाइड्रोलिक लिफ्ट बे में खड़ी कार',
    caption:
      'Dedicated lifting bay and mechanical workbench where technicians perform engine, brake, and suspension overhauls.',
    captionHi:
      'हाइड्रोलिक लिफ्ट बे और मैकेनिकल वर्कबेंच जहां तकनीशियन इंजन, ब्रेक और सस्पेंशन का काम करते हैं।',
    isOwnerSupplied: true,
    serviceId: 'srv-brk-04',
  },
  {
    id: 'gal-rep-05',
    title: 'Door Sill & Bodywork Preparation',
    titleHi: 'डोर सिल व बॉडीवर्क तैयारी',
    category: 'repairs',
    categoryLabel: 'Bodywork & Servicing',
    categoryLabelHi: 'बॉडीवर्क व सर्विसिंग',
    imageUrl: '/images/workshop/bodywork-repair.webp',
    alt: 'Technician preparing and finishing the lower door sill bodywork on a white hatchback',
    altHi: 'सफेद कार के निचले डोर सिल और बॉडीवर्क पर काम करते तकनीशियन',
    caption:
      'Careful denting, putty leveling, and surface preparation on passenger vehicle body panels before painting.',
    captionHi:
      'पेंट से पहले कार के बॉडी पैनल पर डेंटिंग, पुट्टी और सतह की बारीकी से तैयारी।',
    isOwnerSupplied: true,
    serviceId: 'srv-rep-09',
  },
  {
    id: 'gal-rep-06',
    title: 'Multi-Vehicle Mechanical & Body Bay',
    titleHi: 'मल्टी-व्हीकल मैकेनिकल व बॉडी बे',
    category: 'repairs',
    categoryLabel: 'Bodywork & Servicing',
    categoryLabelHi: 'बॉडीवर्क व सर्विसिंग',
    imageUrl: '/images/workshop/engine-bay-work.webp',
    alt: 'SUV and hatchback undergoing mechanical and front-end servicing inside the workshop bay',
    altHi: 'वर्कशॉप बे के अंदर मैकेनिकल और फ्रंट-एंड सर्विसिंग के लिए खड़ी एसयूवी और हैचबैक',
    caption:
      'Simultaneous bay capacity for SUVs and hatchbacks undergoing mechanical, cooling, and front-end repairs.',
    captionHi:
      'मैकेनिकल, कूलिंग और फ्रंट-एंड रिपेयर के लिए एसयूवी और हैचबैक गाड़ियों की एक साथ सर्विस क्षमता।',
    isOwnerSupplied: true,
    serviceId: 'srv-diag-03',
  },
  {
    id: 'gal-fac-07',
    title: 'Paved Driveway & Guarded Compound',
    titleHi: 'पक्का ड्राइववे व सुरक्षित परिसर',
    category: 'facility',
    categoryLabel: 'Entrance, Lounge & Yard',
    categoryLabelHi: 'प्रवेश, लाउंज व पार्किंग',
    imageUrl: '/images/workshop/workshop-driveway.webp',
    alt: 'Wide paved driveway inside Shree Ram Motors compound with guard room and parked customer cars',
    altHi: 'गार्ड रूम और खड़ी गाड़ियों के साथ श्री राम मोटर्स परिसर का चौड़ा पक्का ड्राइववे',
    caption:
      'Spacious, gated workshop compound with guard room security, wide driveway access, and green perimeter.',
    captionHi:
      'गार्ड रूम सुरक्षा, चौड़े ड्राइववे और हरे-भरे परिसर के साथ विशाल व सुरक्षित वर्कशॉप।',
    isOwnerSupplied: true,
  },
  {
    id: 'gal-fac-08',
    title: 'Customer Vehicle Parking Yard',
    titleHi: 'ग्राहक वाहन पार्किंग यार्ड',
    category: 'facility',
    categoryLabel: 'Entrance, Lounge & Yard',
    categoryLabelHi: 'प्रवेश, लाउंज व पार्किंग',
    imageUrl: '/images/workshop/customer-parking-yard.webp',
    alt: 'Row of customer MPVs and hatchbacks parked neatly inside the walled workshop compound',
    altHi: 'सुरक्षित चारदीवारी के अंदर व्यवस्थित रूप से खड़ी ग्राहकों की गाड़ियां',
    caption:
      'Dedicated off-street parking inside our walled compound for vehicles awaiting inspection or delivery.',
    captionHi:
      'जांच या डिलीवरी के लिए तैयार गाड़ियों के लिए चारदीवारी के भीतर सुरक्षित पार्किंग स्थान।',
    isOwnerSupplied: true,
  },
  {
    id: 'gal-bay-09',
    title: 'Shaded Outdoor Service & Utility Yard',
    titleHi: 'शेड युक्त बाहरी सर्विस यार्ड',
    category: 'bays',
    categoryLabel: 'Workshop & Lift Bays',
    categoryLabelHi: 'वर्कशॉप व लिफ्ट बे',
    imageUrl: '/images/workshop/shaded-service-yard.webp',
    alt: 'Shaded service area with green net canopy beside the main workshop shed',
    altHi: 'मुख्य वर्कशॉप शेड के पास ग्रीन नेट शेड वाला बाहरी सर्विस क्षेत्र',
    caption:
      'Additional shaded work area beside the main shed for quick inspections, washing prep, and utility vehicles.',
    captionHi:
      'त्वरित जांच और धुलाई-सफाई की तैयारी के लिए मुख्य शेड के बगल में छायादार कार्य क्षेत्र।',
    isOwnerSupplied: true,
  },
];

export const HAS_GENUINE_WORKSHOP_PHOTOS = GALLERY_ITEMS.some((g) => g.isOwnerSupplied);
