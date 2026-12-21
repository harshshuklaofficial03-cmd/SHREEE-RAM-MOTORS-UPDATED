export type PublicLang = 'en' | 'hi';

export interface PublicServiceItem {
  id: string;
  category:
    | 'periodic'
    | 'oil'
    | 'diagnostics'
    | 'brakes'
    | 'ac'
    | 'battery'
    | 'electrical'
    | 'suspension'
    | 'repairs';
  imageUrl: string;
  en: {
    name: string;
    categoryLabel: string;
    summary: string;
    included: string[];
    interval: string;
    imageAlt: string;
  };
  hi: {
    name: string;
    categoryLabel: string;
    summary: string;
    included: string[];
    interval: string;
    imageAlt: string;
  };
}

export const WORKSHOP_SERVICE_CATALOG: PublicServiceItem[] = [
  {
    id: 'srv-gen-01',
    category: 'periodic',
    imageUrl:
      'https://images.unsplash.com/photo-1625047509168-a7026f36de04?auto=format&fit=crop&w=800&q=80',
    en: {
      name: 'Periodic Car Servicing',
      categoryLabel: 'Periodic Service',
      summary:
        'Routine interval check-up to keep your engine smooth, fuel-efficient, and reliable for daily Prayagraj drives and highway trips.',
      included: [
        'Engine oil & oil filter change as per car grade',
        'Air filter & AC cabin filter cleaning or replacement',
        'Coolant, brake oil & windshield washer top-up',
        'Brakes, belts, battery & underbody safety inspection',
      ],
      interval: 'Recommended every 10,000 km or 12 months',
      imageAlt: 'Mechanic pouring engine oil during periodic car maintenance',
    },
    hi: {
      name: 'पीरियोडिक कार सर्विसिंग',
      categoryLabel: 'पीरियोडिक सर्विस',
      summary:
        'गाड़ी के इंजन को स्मूथ, माइलेज को सही और रोज़ाना चलाने के लिए सुरक्षित रखने की पूरी रूटीन सर्विस।',
      included: [
        'गाड़ी के अनुसार इंजन ऑयल और ऑयल फिल्टर बदलना',
        'एयर फिल्टर और AC केबिन फिल्टर की सफाई या बदलाव',
        'कूलेंट, ब्रेक ऑयल और वाइपर पानी का टॉप-अप',
        'ब्रेक, बेल्ट, बैटरी और गाड़ी के निचले हिस्से की जांच',
      ],
      interval: 'हर 10,000 किमी या 12 महीने में सलाह दी जाती है',
      imageAlt: 'पीरियोडिक कार सर्विस के दौरान इंजन में नया ऑयल डालते हुए मैकेनिक',
    },
  },
  {
    id: 'srv-oil-02',
    category: 'oil',
    imageUrl:
      'https://images.pexels.com/photos/29181490/pexels-photo-29181490.jpeg?auto=compress&cs=tinysrgb&w=800',
    en: {
      name: 'Oil & Filter Replacement',
      categoryLabel: 'Fluids & Filters',
      summary:
        'Clean engine lubrication, oil filter, fuel filter, and air intake servicing using trusted grade oils.',
      included: [
        'Full drain & refill with matching synthetic or semi-synthetic oil',
        'OEM-grade oil filter & drain washer replacement',
        'Air & fuel filter inspection and replacement as needed',
        'Visual check for engine oil pan or gasket leaks',
      ],
      interval: 'Based on oil grade and running kilometers',
      imageAlt: 'Checking engine oil and underbody oil sump during oil service',
    },
    hi: {
      name: 'इंजन ऑयल और फिल्टर बदलाव',
      categoryLabel: 'ऑयल व फिल्टर',
      summary:
        'इंजन की लंबी उम्र के लिए सही ग्रेड का इंजन ऑयल, ऑयल फिल्टर, एयर और फ्यूल फिल्टर बदलना।',
      included: [
        'पुराना ऑयल निकालकर सही ग्रेड का सिंथेटिक या सेमी-सिंथेटिक ऑयल डालना',
        'सही स्पेसिफिकेशन वाला नया ऑयल फिल्टर और वॉशर',
        'एयर और डीजल/पेट्रोल फ्यूल फिल्टर की जांच व बदलाव',
        'चेंबर या पैकिंग से किसी भी ऑयल लीकेज की जांच',
      ],
      interval: 'ऑयल के प्रकार और किलोमीटर के अनुसार',
      imageAlt: 'इंजन ऑयल और निचले चेंबर की जांच करते हुए मैकेनिक',
    },
  },
  {
    id: 'srv-diag-03',
    category: 'diagnostics',
    imageUrl:
      'https://images.unsplash.com/photo-1778793793530-74800e7d23d1?auto=format&fit=crop&w=800&q=80',
    en: {
      name: 'Computerized Engine Diagnostics',
      categoryLabel: 'Engine Diagnostics',
      summary:
        'Accurate OBD-II fault scanning for check-engine lights, low pickup, starting trouble, and sensor warnings.',
      included: [
        'Full OBD-II ECU error code scanning & interpretation',
        'Check-engine, ABS & airbag warning inspection',
        'Sensor health, injector & throttle response check',
        'Clear fault explanation before any part replacement',
      ],
      interval: 'Whenever a dashboard warning light stays on or pickup drops',
      imageAlt: 'Computerized OBD-II fault scanner reading passenger car diagnostics',
    },
    hi: {
      name: 'कंप्यूटराइज्ड इंजन जांच (OBD-II स्कैनिंग)',
      categoryLabel: 'इंजन जांच',
      summary:
        'चेक-इंजन लाइट जलने, पिकअप कम होने, मिसिंग या स्टार्टिंग की समस्या का कंप्यूटर स्कैनर से सही पता लगाना।',
      included: [
        'OBD-II स्कैनर से ECU एरर कोड की पूरी जांच',
        'चेक-इंजन, ABS और एयरबैग वॉर्निंग लाइट का निरीक्षण',
        'सेंसर, इंजेक्टर और थ्रॉटल रिस्पॉन्स की जांच',
        'किसी भी पार्ट को बदलने से पहले खराबी की साफ जानकारी',
      ],
      interval: 'जब डैशबोर्ड पर लाइट आए या गाड़ी पिकअप न ले रही हो',
      imageAlt: 'कार में कंप्यूटराइज्ड इंजन फॉल्ट स्कैनिंग जांच',
    },
  },
  {
    id: 'srv-brk-04',
    category: 'brakes',
    imageUrl:
      'https://images.pexels.com/photos/833320/pexels-photo-833320.jpeg?auto=compress&cs=tinysrgb&w=800',
    en: {
      name: 'Brake Inspection & Servicing',
      categoryLabel: 'Brakes Care',
      summary:
        'Essential stopping safety service for brake noise, pedal vibration, hard braking, or worn brake pads.',
      included: [
        'Front brake pad & rear brake shoe thickness inspection',
        'Disc rotor cleaning, caliper pin greasing & rust cleanup',
        'Brake fluid level & leakage inspection across hydraulic lines',
        'Handbrake / parking cable adjustment & road test',
      ],
      interval: 'Every service or immediately on squealing / spongy pedal feel',
      imageAlt: 'Disc brake rotor and caliper inspection on wheel hub',
    },
    hi: {
      name: 'ब्रेक जांच और सर्विसिंग',
      categoryLabel: 'ब्रेक सर्विस',
      summary:
        'ब्रेक लगाने पर आवाज़ आना, पेडल सख्त या ढीला होना और ब्रेक पैड घिसने की समस्या का भरोसेमंद समाधान।',
      included: [
        'फ्रंट ब्रेक पैड और रियर ब्रेक शू की जांच व सफाई',
        'डिस्क रोटर की सफाई, कैलिपर पिन ग्रीसिंग और जंग हटाना',
        'ब्रेक ऑयल लेवल और पाइप लाइन लीकेज की जांच',
        'हैंडब्रेक की सेटिंग और ट्रायल टेस्ट',
      ],
      interval: 'हर सर्विस में या ब्रेक से आवाज़ आने पर तुरंत',
      imageAlt: 'गाड़ी के डिस्क ब्रेक रोटर और कैलिपर की सफाई व जांच',
    },
  },
  {
    id: 'srv-ac-05',
    category: 'ac',
    imageUrl:
      'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=800&q=80',
    en: {
      name: 'Car AC Service & Repair',
      categoryLabel: 'Car AC Care',
      summary:
        'Complete cooling diagnostics, gas recharge, condenser cleaning, and cabin filter care built for harsh North Indian summers.',
      included: [
        'AC cooling temperature, compressor & belt inspection',
        'Nitrogen pressure leak check & refrigerant gas top-up',
        'AC condenser coil cleaning & cabin pollen filter replacement',
        'Cooling coil & vent cleaning for fresh airflow',
      ],
      interval: 'Recommended annually before peak Prayagraj summer',
      imageAlt: 'Technician inspecting front AC condenser and cooling system',
    },
    hi: {
      name: 'कार AC सर्विस और रिपेयर',
      categoryLabel: 'AC सर्विस',
      summary:
        'प्रयागराज की तेज गर्मी के लिए AC कूलिंग जांच, गैस रिफिल, कंडेनसर सफाई और कंप्रेसर रिपेयर।',
      included: [
        'AC कूलिंग, कंप्रेसर, क्लच और बेल्ट की पूरी जांच',
        'लीकेज टेस्टिंग के बाद सही मात्रा में AC गैस भरना',
        'कंडेनसर जाली की धुलाई और केबिन फिल्टर बदलना',
        'बदबू और धूल हटाने के लिए कूलिंग कॉइल और वेंट की सफाई',
      ],
      interval: 'हर साल गर्मियां शुरू होने से पहले सबसे बेहतर',
      imageAlt: 'कार के फ्रंट AC कंडेनसर और कूलिंग सिस्टम की जांच',
    },
  },
  {
    id: 'srv-bat-06',
    category: 'battery',
    imageUrl:
      'https://images.pexels.com/photos/37177070/pexels-photo-37177070.jpeg?auto=compress&cs=tinysrgb&w=800',
    en: {
      name: 'Battery Inspection & Replacement',
      categoryLabel: 'Battery Service',
      summary:
        'Quick battery health load check, terminal cleaning, alternator output verification, and battery replacement.',
      included: [
        'Digital battery charge & starting load test',
        'Terminal corrosion cleaning & tight clamp fitting',
        'Alternator charging output measurement',
        'New passenger vehicle battery supply & installation',
      ],
      interval: 'Every 6 months or if morning cranking feels weak',
      imageAlt: 'Automotive 12V battery terminal cleanup and voltage test',
    },
    hi: {
      name: 'बैटरी जांच और बदलाव',
      categoryLabel: 'बैटरी सेवा',
      summary:
        'सुबह गाड़ी स्टार्ट होने में दिक्कत होने पर बैटरी लोड टेस्ट, टर्मिनल सफाई और नई बैटरी की फिटिंग।',
      included: [
        'बैटरी चार्ज और स्टार्टिंग पावर की डिजिटल जांच',
        'टर्मिनल पर जमा सल्फेशन (सफेद पाउडर) की सफाई',
        'अल्टरनेटर से बैटरी चार्ज हो रही है या नहीं, इसकी जांच',
        'गाड़ी के मॉडल के अनुसार सही नई बैटरी लगाना',
      ],
      interval: 'हर 6 महीने में या सेल्फ धीरे लेने पर',
      imageAlt: 'कार की बैटरी टर्मिनल और वोल्टेज की जांच',
    },
  },
  {
    id: 'srv-elec-07',
    category: 'electrical',
    imageUrl:
      'https://images.pexels.com/photos/37177070/pexels-photo-37177070.jpeg?auto=compress&cs=tinysrgb&w=800',
    en: {
      name: 'Electrical Repairs',
      categoryLabel: 'Electrical',
      summary:
        'Troubleshooting for wiring faults, starter motors, alternators, power windows, central locking, and lighting.',
      included: [
        'Fuse box, relay, headlight & indicator circuit inspection',
        'Self-starter motor & alternator repair',
        'Power window switch, horn & wiper motor checks',
        'Wiring harness fault isolation without unnecessary cuts',
      ],
      interval: 'On electrical malfunction, battery drain, or switch failure',
      imageAlt: 'Automotive electrical and sensor diagnostic check',
    },
    hi: {
      name: 'इलेक्ट्रिकल और वायरिंग रिपेयर',
      categoryLabel: 'इलेक्ट्रिकल',
      summary:
        'सेल्फ-स्टार्टर, अल्टरनेटर, हेडलाइट, पावर विंडो, हॉर्न और वायरिंग से जुड़ी सभी खराबियों की मरम्मत।',
      included: [
        'फ्यूज बॉक्स, रिले, हेडलाइट और इंडिकेटर की जांच',
        'सेल्फ स्टार्टर मोटर और अल्टरनेटर रिपेयर',
        'पावर विंडो, हॉर्न और वाइपर मोटर की खराबी ठीक करना',
        'बिना अनावश्यक कट-पीस के सुरक्षित वायरिंग सुधार',
      ],
      interval: 'वायरिंग शॉर्ट, बैटरी डिस्चार्ज या स्विच खराब होने पर',
      imageAlt: 'गाड़ी के इलेक्ट्रिकल सिस्टम और सेंसर की जांच',
    },
  },
  {
    id: 'srv-susp-08',
    category: 'suspension',
    imageUrl:
      'https://images.unsplash.com/photo-1578844251758-2f71da64c96f?auto=format&fit=crop&w=800&q=80',
    en: {
      name: 'Suspension & Steering Repairs',
      categoryLabel: 'Suspension & Steering',
      summary:
        'Fix rattling over potholes, uneven tyre wear, hard steering, or bouncy shock absorbers for comfortable family travel.',
      included: [
        'Shock absorber / strut leakage & mounting check',
        'Lower arm bushes, ball joints & stabilizer link inspection',
        'Steering rack, tie-rod ends & EPS motor inspection',
        'Wheel rotation & alignment coordination after suspension work',
      ],
      interval: 'On thudding over speed breakers or steering pull',
      imageAlt: 'Passenger car wheel hub and suspension assembly inspection',
    },
    hi: {
      name: 'सस्पेंशन और स्टीयरिंग रिपेयर',
      categoryLabel: 'सस्पेंशन व स्टीयरिंग',
      summary:
        'गड्ढों या ब्रेकर पर ठक-ठक की आवाज़, स्टीयरिंग का सख्त होना और गाड़ी के बैलेंस से जुड़ी दिक्कतों का पक्का काम।',
      included: [
        'शॉकर (स्ट्रट) और सस्पेंशन माउंट की लीकेज व मजबूती की जांच',
        'लोअर आर्म बुश, बॉल जॉइंट और लिंक रॉड का निरीक्षण',
        'स्टीयरिंग रैक, टाई-रॉड एंड और EPS स्टीयरिंग जांच',
        'काम के बाद सड़क पर आरामदायक ड्राइव टेस्ट',
      ],
      interval: 'गड्ढों में आवाज़ आने या स्टीयरिंग एक तरफ भागने पर',
      imageAlt: 'गाड़ी के पहिये और सस्पेंशन हिस्से की जांच',
    },
  },
  {
    id: 'srv-rep-09',
    category: 'repairs',
    imageUrl:
      'https://images.pexels.com/photos/33814734/pexels-photo-33814734.jpeg?auto=compress&cs=tinysrgb&w=800',
    en: {
      name: 'General Mechanical & Clutch Repairs',
      categoryLabel: 'Mechanical Repairs',
      summary:
        'Comprehensive mechanical overhauls covering clutch plates, cooling radiators, timing belts, and engine mountings.',
      included: [
        'Clutch plate, pressure plate & release bearing replacement',
        'Engine overheating check, radiator flush & water pump repair',
        'Timing belt / chain inspection & engine mounting replacement',
        'Exhaust, gearbox oil & drive axle inspection',
      ],
      interval: 'On hard gear shifting, overheating, or vibration symptoms',
      imageAlt: 'Car engine bay mechanical repair and inspection',
    },
    hi: {
      name: 'जनरल मैकेनिकल व क्लच रिपेयर',
      categoryLabel: 'मैकेनिकल रिपेयर',
      summary:
        'क्लच प्लेट भारी होना, इंजन गर्म होना (ओवरहीटिंग), वाइब्रेशन और टाइमिंग बेल्ट से जुड़े सभी बड़े मैकेनिकल काम।',
      included: [
        'क्लच प्लेट, प्रेशर प्लेट और रिलीज बेयरिंग बदलना',
        'इंजन ओवरहीटिंग की जांच, रेडिएटर सफाई और वॉटर पंप काम',
        'टाइमिंग बेल्ट/चेन जांच और इंजन माउंटिंग बदलाव',
        'गियरबॉक्स ऑयल, एक्सेल और साइलेंसर की जांच',
      ],
      interval: 'गियर फंसने, क्लच फिसलने या इंजन गर्म होने पर',
      imageAlt: 'गाड़ी के इंजन और क्लच मैकेनिकल हिस्से की मरम्मत',
    },
  },
];

export const VERIFIED_BRANDS_LIST = [
  'Maruti Suzuki',
  'Hyundai',
  'Tata Motors',
  'Mahindra',
  'Honda',
  'Toyota',
  'Kia',
  'Renault',
] as const;

export interface FaqEntry {
  qEn: string;
  aEn: string;
  qHi: string;
  aHi: string;
}

export const CUSTOMER_FAQS: FaqEntry[] = [
  {
    qEn: 'How can I book a car service?',
    aEn: 'You can book online in under 1 minute on our Book a Service page without paying any booking advance. Once submitted, you receive a booking reference code to track your vehicle.',
    qHi: 'मैं अपनी कार की सर्विस कैसे बुक कर सकता हूँ?',
    aHi: 'आप हमारी वेबसाइट के "सर्विस बुक करें" पेज पर 1 मिनट में बिना किसी एडवांस पैसे के स्लॉट बुक कर सकते हैं। सबमिट करते ही आपको एक बुकिंग रेफरेंस नंबर मिल जाएगा।',
  },
  {
    qEn: 'Which car brands do you service?',
    aEn: 'We operate as an independent multi-brand workshop and service passenger Petrol, Diesel, CNG, and Hybrid vehicles from popular Indian brands including Maruti Suzuki, Hyundai, Tata Motors, Mahindra, Honda, Toyota, Kia, and Renault.',
    qHi: 'आप किन-किन ब्रांड की कारों की सर्विस करते हैं?',
    aHi: 'हम एक स्वतंत्र मल्टी-ब्रांड वर्कशॉप हैं जहाँ मारुति सुजुकी, हुंडई, टाटा मोटर्स, महिंद्रा, होंडा, टोयोटा, किआ और रेनॉ सहित प्रमुख पेट्रोल, डीजल, CNG और हाइब्रिड कारों की सर्विस व रिपेयर की जाती है।',
  },
  {
    qEn: 'Can I visit without an appointment?',
    aEn: 'Yes, walk-in customers are welcome during our regular hours (Mon–Thu & Sat–Sun, 10:00 AM – 06:30 PM). On Fridays the workshop opens strictly by prior appointment, and booking ahead reduces waiting time.',
    qHi: 'क्या मैं बिना अपॉइंटमेंट के सीधे वर्कशॉप आ सकता हूँ?',
    aHi: 'जी हाँ, आप सामान्य दिनों (सोम–गुरु और शनि–रवि, सुबह 10:00 से शाम 06:30 तक) सीधे आ सकते हैं। शुक्रवार को केवल पहले से तय अपॉइंटमेंट पर काम होता है। पहले बुकिंग करने से आपका समय बचता है।',
  },
  {
    qEn: 'How will I know the estimated repair cost?',
    aEn: 'After physical vehicle inspection at our Shantipuram bay, our workshop supervisor shares an itemized repair estimate (parts and labor). Extra work is carried out only after your clear approval.',
    qHi: 'रिपेयर या सर्विस का अनुमानित खर्च मुझे कैसे पता चलेगा?',
    aHi: 'वर्कशॉप में गाड़ी की जांच करने के बाद हमारे सुपरवाइजर आपको पार्ट्स और लेबर का साफ एस्टीमेट देते हैं। आपकी सहमति (approval) के बिना कोई भी अतिरिक्त काम नहीं किया जाता।',
  },
  {
    qEn: 'Can I track my vehicle service online?',
    aEn: 'Yes. Open our Track Service page and enter your Booking Reference or Vehicle Number along with the last 4 digits of your registered mobile number to check stage updates and pending estimate approvals safely.',
    qHi: 'क्या मैं ऑनलाइन अपनी गाड़ी की सर्विस का स्टेटस देख सकता हूँ?',
    aHi: 'जी हाँ। "गाड़ी का स्टेटस देखें" पेज पर अपना बुकिंग/जॉब कार्ड नंबर या गाड़ी नंबर और अपने मोबाइल नंबर के आखिरी 4 अंक डालकर आप सुरक्षित रूप से पूरा स्टेटस और एस्टीमेट देख सकते हैं।',
  },
  {
    qEn: 'What payment methods are accepted?',
    aEn: 'We accept UPI (Google Pay, PhonePe, Paytm, BHIM), Cash, Debit/Credit Cards, and bank transfers (NEFT/IMPS) against proper itemized billing at delivery.',
    qHi: 'पेमेंट करने के लिए कौन-कौन से तरीके उपलब्ध हैं?',
    aHi: 'गाड़ी डिलीवरी के समय आप UPI (फोनपे, गूगल पे, पेटीएम), नकद (Cash), कार्ड या बैंक ट्रांसफर से आसानी से भुगतान कर सकते हैं।',
  },
  {
    qEn: 'Where is the workshop located?',
    aEn: 'Shree Ram Motors is located at 24, Phaphamau, Prayagraj–Pratapgarh Road, Shantipuram, Prayagraj, Uttar Pradesh – 211013. Direct Google Maps navigation is linked on our website.',
    qHi: 'वर्कशॉप कहाँ स्थित है?',
    aHi: 'श्री राम मोटर्स का पता है: 24, फाफामऊ, प्रयागराज–प्रतापगढ़ रोड, शांतिपुरम, प्रयागराज, उत्तर प्रदेश – 211013। वेबसाइट पर सीधे गूगल मैप्स का रास्ता भी दिया गया है।',
  },
];

export const TRACKING_STAGE_LABELS = [
  { key: 'BOOKED', en: 'Booked', hi: 'बुक हुई' },
  { key: 'INSPECTION', en: 'Inspection', hi: 'गाड़ी की जांच' },
  { key: 'WAITING_PARTS', en: 'Estimate / Parts', hi: 'एस्टीमेट / पार्ट्स' },
  { key: 'IN_PROGRESS', en: 'Work In Progress', hi: 'काम जारी है' },
  { key: 'QUALITY_CHECK', en: 'Quality Check', hi: 'क्वालिटी चेक' },
  { key: 'READY_FOR_DELIVERY', en: 'Ready / Complete', hi: 'डिलीवरी तैयार' },
] as const;

export const UI_COPY = {
  en: {
    brandName: 'Shree Ram Motors',
    brandLocationShort: 'Shantipuram · Prayagraj',
    nav: {
      home: 'Home',
      services: 'Services',
      about: 'About Us',
      gallery: 'Gallery',
      contact: 'Contact',
      track: 'Track Service',
      book: 'Book a Service',
      staffPortal: 'Staff Login',
    },
    mobileBar: {
      call: 'Call',
      whatsapp: 'WhatsApp',
      book: 'Book Service',
    },
    hero: {
      eyebrow: 'Shantipuram, Phaphamau · Prayagraj',
      headline: 'Expert car care, closer to home.',
      hindiTagline: 'आपकी गाड़ी, हमारी ज़िम्मेदारी।',
      subheadline:
        'Professional car servicing, repairs and maintenance in Prayagraj — with clear inspection notes, pre-approved estimates, and online job tracking.',
      ctaBook: 'Book a Service',
      ctaTrack: 'Track Your Service',
      ctaCall: 'Call Workshop',
      ctaWhatsapp: 'WhatsApp Enquiry',
      ctaContact: 'Contact Workshop',
      ctaMaps: 'Google Maps',
      specHoursLabel: 'Opening Hours',
      specHoursVal: '10:00 AM – 06:30 PM',
      specDaysLabel: 'Open Days',
      specDaysVal: 'Mon–Thu, Sat–Sun',
      specFriNote: 'Fri: Prior Appointment Only',
      heroCaption: 'Reference automotive servicing photo • Multi-brand workshop care',
      heroAlt: 'Workshop mechanic inspecting a passenger car engine under an open bonnet',
    },
    trust: {
      eyebrow: 'Why Car Owners in Prayagraj Choose Us',
      heading: 'Honest communication at every step',
      items: [
        {
          title: 'Estimate Approved Before Work',
          desc: 'We inspect your car first and share an itemized parts & labor estimate. No extra work starts without your consent.',
        },
        {
          title: 'Digital Job Card Tracking',
          desc: 'Get a reference number when you visit or book online so you can check service progress from your phone anytime.',
        },
        {
          title: 'Genuine-Grade Parts & Oils',
          desc: 'Correct engine oil grades and dependable OEM/OES filters, brake pads, and suspension components for Indian road conditions.',
        },
        {
          title: 'Petrol, Diesel, CNG & Hybrid',
          desc: 'Structured servicing for family hatchbacks, sedans, compact SUVs, and utility vehicles across common Indian brands.',
        },
      ],
    },
    homeServices: {
      eyebrow: 'Workshop Services',
      heading: 'Complete car servicing & repairs under one roof',
      intro:
        'Because repair requirements vary by car model and condition, we provide an honest estimate after inspection instead of misleading fixed starting rates.',
      viewAll: 'Explore All Services',
      estimateAction: 'Request Estimate / Book',
    },
    introSection: {
      eyebrow: 'About Shree Ram Motors',
      heading: 'Dependable neighbourhood car care on Prayagraj–Pratapgarh Road',
      p1: 'Whether it is routine 10,000 km servicing, AC cooling issues in peak Prayagraj heat, or sudden brake and suspension noise from daily commuting, Shree Ram Motors focuses on fixing the actual root problem without unnecessary part replacements.',
      p2: 'Our Shantipuram workshop combines practical mechanical experience with clear digital job cards, so families and working professionals always know what work was done and why.',
      linkAbout: 'Read more about our workshop',
    },
    brandsSection: {
      eyebrow: 'Multi-Brand Capability',
      heading: 'Passenger car brands we service',
      note: 'Shree Ram Motors is an independent multi-brand service workshop and is not an authorized dealership of the vehicle manufacturers listed below.',
    },
    processSection: {
      eyebrow: 'Simple Booking Process',
      heading: 'Four clear steps from booking to vehicle handover',
      steps: [
        {
          step: '01',
          title: 'Book Online or Visit Shantipuram',
          detail: 'Reserve a preferred date in 1 minute without paying any advance fee, or visit directly during workshop hours.',
        },
        {
          step: '02',
          title: 'Vehicle Inspection & Job Card',
          detail: 'We check odometer reading, reported symptoms, and open a digital job card with a tracking code.',
        },
        {
          step: '03',
          title: 'Estimate Approval & Servicing',
          detail: 'Review and approve the estimated parts and labor list before our technicians carry out the repairs.',
        },
        {
          step: '04',
          title: 'Final Check & Smooth Delivery',
          detail: 'Road test & quality verification are completed before billing (UPI, Card, Cash accepted).',
        },
      ],
    },
    galleryStrip: {
      eyebrow: 'Workshop Bays & Equipment',
      heading: 'Service bays & diagnostic operations',
      illustrativeBanner:
        'Reference service photographs below illustrate typical mechanical, diagnostic, and repair steps.',
      viewAll: 'View full gallery',
    },
    reviewsSection: {
      eyebrow: 'Local Presence in Prayagraj',
      heading: 'Find our verified Prayagraj workshop listing',
      description:
        'Check our Shantipuram workshop address, hours, and public customer feedback directly on Justdial before visiting.',
      ctaListing: 'View Listing on Justdial',
      verifiedPoint1: 'Physical workshop at 24, Phaphamau, Prayagraj–Pratapgarh Road',
      verifiedPoint2: 'Pre-approved repair estimates & transparent billing',
    },
    faqSection: {
      eyebrow: 'Common Questions',
      heading: 'Frequently asked questions',
    },
    locationSection: {
      eyebrow: 'Visit or Contact Workshop',
      heading: 'Find us in Shantipuram, Phaphamau',
      addressLabel: 'Workshop Address',
      hoursLabel: 'Opening Hours',
      contactLabel: 'Workshop Support',
      mapsBtn: 'Get Directions on Google Maps',
      bookBtn: 'Book Service Online',
      callBtn: 'Call Workshop',
      whatsappBtn: 'Enquire on WhatsApp',
    },
    finalCta: {
      heading: 'Need a service or diagnostic check for your car?',
      subheading:
        'Book your slot online without any advance charge, or track an active job card in seconds.',
      bookBtn: 'Book a Service',
      trackBtn: 'Track Your Service',
    },
    footer: {
      summary:
        'Independent multi-brand car servicing, AC repair, brake & suspension work, and computerized diagnostics in Shantipuram, Prayagraj.',
      quickLinks: 'Customer Links',
      hoursHeading: 'Address & Hours',
      connectHeading: 'Direct Contact',
      rights: 'All rights reserved.',
      localLine: 'Car servicing & repair · Shantipuram, Phaphamau, Prayagraj, UP',
    },
    booking: {
      eyebrow: 'Online Service Appointment',
      title: 'Book Your Car Service',
      subtitle:
        'Quick slot request for car owners in Prayagraj. No account login or advance payment needed.',
      secOwner: '1. Owner Contact',
      secVehicle: '2. Vehicle Details',
      secService: '3. Service & Date',
      nameLabel: 'Your Full Name *',
      namePlaceholder: 'e.g. Rajesh Verma',
      phoneLabel: 'Mobile Number (10 digits) *',
      phonePlaceholder: 'e.g. 98390 12345',
      regLabel: 'Vehicle Number *',
      regPlaceholder: 'e.g. UP 70 AB 1234',
      modelLabel: 'Car Brand & Model *',
      modelPlaceholder: 'e.g. Maruti Baleno Zeta / Tata Nexon',
      fuelLabel: 'Fuel Type',
      serviceLabel: 'Required Service *',
      dateLabel: 'Preferred Date *',
      slotLabel: 'Arrival Time',
      notesLabel: 'Any issue or notes (Optional)',
      notesPlaceholder: 'e.g. AC cooling low, brake squeaking, warning light on...',
      submitBtn: 'Confirm Booking Request',
      fridayWarning:
        'Friday note: The workshop operates only on prior appointments on Fridays. We will confirm your timing.',
      asideTitle: 'Booking Summary',
      asidePriceNote:
        'Final cost depends on vehicle inspection and part requirements. You always receive an estimate before repair.',
      bullets: [
        'No online advance payment required',
        'Receive instant Booking Reference Code',
        'Track status online anytime with phone verification',
      ],
      successEyebrow: 'Booking Confirmed',
      successTitle: 'Reference Code:',
      successDesc:
        'Please save this Booking Code. Use it with your mobile number on Track Service to check live status.',
      successTrackBtn: 'Track This Service',
      successNewBtn: 'Book Another Car',
      errName: 'Please enter your name.',
      errPhone: 'Please enter a valid 10-digit Indian mobile number (starting with 6–9).',
      errReg: 'Please enter your vehicle registration number.',
      errModel: 'Please enter your car brand and model.',
      errDate: 'Please select a preferred date.',
      errServerFallback:
        'Could not save your booking right now. Please check your internet connection or contact the workshop directly.',
    },
    track: {
      eyebrow: 'Verified Customer Service Tracker',
      title: 'Track Your Service',
      subtitle:
        'Check your car’s workshop stage and approve repair estimates safely using your reference number and mobile number.',
      refLabel: 'Booking Reference / Job Card / Vehicle Number *',
      refPlaceholder: 'e.g. SRM-JC-2026-089 or UP 16 BD 5520',
      phoneLabel: 'Mobile Number (Last 4 Digits) *',
      phonePlaceholder: 'e.g. 8312 or 9954088312',
      verifyHint:
        'For customer privacy, service details are shown only when the mobile number matches workshop records.',
      submitBtn: 'Check Service Status',
      notFoundTitle: 'No matching record found',
      notFoundDesc:
        'Please double-check your reference / vehicle number and last 4 mobile digits, or call the Shantipuram workshop desk.',
      stageHeading: 'Live Workshop Progress',
      estHeading: 'Repair Estimate Summary',
      estPendingMsg:
        'Estimate shared with you for approval before additional work begins.',
      estApproveBtn: 'Approve Repair Estimate',
      estApprovedBadge: 'Customer Approved',
      estPartsTotal: 'Parts & Consumables',
      estLaborTotal: 'Service & Labor',
      estGst: 'Applicable GST',
      estGrandTotal: 'Estimated Total',
      odometerLabel: 'Odometer In',
      bayLabel: 'Workshop Bay',
      etaLabel: 'Estimated Ready Time',
      reportedIssue: 'Reported Concerns',
      inspectionNote: 'Inspection Summary',
      privacyNote:
        'Only customer-relevant service milestones are shown here. Contact workshop desk for invoice copies.',
    },
  },

  hi: {
    brandName: 'श्री राम मोटर्स',
    brandLocationShort: 'शांतिपुरम · प्रयागराज',
    nav: {
      home: 'होम',
      services: 'सर्विस',
      about: 'हमारे बारे में',
      gallery: 'फोटो गैलरी',
      contact: 'संपर्क करें',
      track: 'गाड़ी का स्टेटस देखें',
      book: 'सर्विस बुक करें',
      staffPortal: 'स्टाफ लॉगिन',
    },
    mobileBar: {
      call: 'कॉल करें',
      whatsapp: 'व्हाट्सऐप',
      book: 'सर्विस बुक करें',
    },
    hero: {
      eyebrow: 'शांतिपुरम, फाफामऊ · प्रयागराज',
      headline: 'घर के पास सही और भरोसेमंद कार सर्विस।',
      hindiTagline: 'आपकी गाड़ी, हमारी ज़िम्मेदारी।',
      subheadline:
        'प्रयागराज में अनुभवी मैकेनिक, कंप्यूटराइज्ड इंजन जांच, साफ एस्टीमेट और ऑनलाइन सर्विस ट्रैकिंग के साथ पूरी कार केयर।',
      ctaBook: 'सर्विस बुक करें',
      ctaTrack: 'गाड़ी का स्टेटस देखें',
      ctaCall: 'वर्कशॉप से बात करें',
      ctaWhatsapp: 'व्हाट्सऐप पर पूछें',
      ctaContact: 'वर्कशॉप संपर्क',
      ctaMaps: 'गूगल मैप्स रास्ता',
      specHoursLabel: 'खुलने का समय',
      specHoursVal: 'सुबह 10:00 – शाम 06:30',
      specDaysLabel: 'खुले दिन',
      specDaysVal: 'सोम–गुरु, शनि–रवि',
      specFriNote: 'शुक्रवार: पूर्व अपॉइंटमेंट पर',
      heroCaption: 'संदर्भ कार सर्विस फोटो • सभी प्रमुख ब्रांड्स की सेवा उपलब्ध',
      heroAlt: 'वर्कशॉप में पैसेंजर कार के बोनट के नीचे इंजन की जांच करते मैकेनिक',
    },
    trust: {
      eyebrow: 'प्रयागराज के कार मालिक हम पर भरोसा क्यों करते हैं',
      heading: 'हर काम में साफ बात और पूरी जानकारी',
      items: [
        {
          title: 'काम से पहले साफ एस्टीमेट',
          desc: 'पहले आपकी गाड़ी की सही जांच होती है और खर्च बताया जाता है। आपकी मंजूरी के बिना कोई अतिरिक्त काम नहीं किया जाता।',
        },
        {
          title: 'मोबाइल से लाइव स्टेटस ट्रैकिंग',
          desc: 'बुकिंग या गाड़ी जमा करने पर एक रेफरेंस नंबर मिलता है, जिससे आप घर बैठे काम का स्टेटस देख सकते हैं।',
        },
        {
          title: 'सही ग्रेड ऑयल और भरोसेमंद पार्ट्स',
          desc: 'भारतीय सड़कों और ट्रैफिक के हिसाब से सही इंजन ऑयल और अच्छी गुणवत्ता के फिल्टर व ब्रेक पार्ट्स का उपयोग।',
        },
        {
          title: 'पेट्रोल, डीजल, CNG और हाइब्रिड कारें',
          desc: 'हैचबैक, सेडान और परिवार की SUV गाड़ियों के लिए एक ही छत के नीचे पूरी मैकेनिकल व इलेक्ट्रिकल सेवा।',
        },
      ],
    },
    homeServices: {
      eyebrow: 'हमारी प्रमुख सेवाएं',
      heading: 'एक ही जगह कार सर्विसिंग और हर जरूरी रिपेयर',
      intro:
        'हर गाड़ी के मॉडल और खराबी के हिसाब से खर्च अलग होता है — इसलिए हम झूठे शुरुआती दाम दिखाने के बजाय जांच के बाद सही एस्टीमेट देते हैं।',
      viewAll: 'सभी सर्विस देखें',
      estimateAction: 'एस्टीमेट पूछें / बुक करें',
    },
    introSection: {
      eyebrow: 'श्री राम मोटर्स के बारे में',
      heading: 'प्रयागराज–प्रतापगढ़ रोड पर आपके परिवार की गाड़ी के लिए भरोसेमंद वर्कशॉप',
      p1: 'चाहे हर 10,000 किमी की रूटीन सर्विस हो, प्रयागराज की तेज गर्मी में कार के AC की समस्या हो, या सस्पेंशन व ब्रेक की आवाज़ — हमारा ध्यान अनावश्यक पार्ट्स बदले बिना असली खराबी ठीक करने पर रहता है।',
      p2: 'शांतिपुरम स्थित हमारे वर्कशॉप में हर गाड़ी का डिजिटल जॉब कार्ड बनता है ताकि आपको हर बदले गए पार्ट और लेबर की साफ जानकारी मिल सके।',
      linkAbout: 'हमारे वर्कशॉप के बारे में विस्तार से पढ़ें',
    },
    brandsSection: {
      eyebrow: 'मल्टी-ब्रांड सर्विस सुविधा',
      heading: 'इन कार ब्रांड्स की सर्विस व रिपेयर उपलब्ध है',
      note: 'श्री राम मोटर्स एक स्वतंत्र मल्टी-ब्रांड कार वर्कशॉप है, हम नीचे दिए गए किसी भी कंपनी के अधिकृत (Authorized) डीलर नहीं हैं।',
    },
    processSection: {
      eyebrow: 'आसान बुकिंग प्रक्रिया',
      heading: 'बुकिंग से लेकर गाड़ी डिलीवरी तक 4 आसान कदम',
      steps: [
        {
          step: '01',
          title: 'ऑनलाइन बुक करें या सीधे आएं',
          detail: 'बिना किसी एडवांस पैसे के 1 मिनट में तारीख चुनें या खुलने के समय सीधे वर्कशॉप आएं।',
        },
        {
          step: '02',
          title: 'गाड़ी की जांच और जॉब कार्ड',
          detail: 'आपकी शिकायत और किलोमीटर नोट करके डिजिटल जॉब कार्ड बनता है और ट्रैकिंग कोड मिलता है।',
        },
        {
          step: '03',
          title: 'आपकी मंजूरी के बाद काम',
          detail: 'अनुमानित खर्च (एस्टीमेट) आपको बताने और आपकी सहमति मिलने के बाद ही रिपेयर का काम शुरू होता है।',
        },
        {
          step: '04',
          title: 'टेस्ट ड्राइव और डिलीवरी',
          detail: 'क्वालिटी चेक और ट्रायल ड्राइव के बाद साफ बिल के साथ गाड़ी सौंपी जाती है (UPI, कार्ड, कैश स्वीकार्य)।',
        },
      ],
    },
    galleryStrip: {
      eyebrow: 'वर्कशॉप बे और उपकरण',
      heading: 'सर्विस बे और जांच उपकरण की झलक',
      illustrativeBanner:
        'नीचे दी गई तस्वीरें सामान्य सर्विस, इंजन जांच और रिपेयर प्रक्रिया को दिखाने वाली संदर्भ फोटो हैं।',
      viewAll: 'पूरी गैलरी देखें',
    },
    reviewsSection: {
      eyebrow: 'प्रयागराज में स्थानीय पहचान',
      heading: 'जस्टडायल (Justdial) पर हमारी सत्यापित जानकारी देखें',
      description:
        'आने से पहले आप शांतिपुरम स्थित श्री राम मोटर्स का पता, समय और ग्राहकों के वास्तविक अनुभव सीधे Justdial पर देख सकते हैं।',
      ctaListing: 'Justdial पर लिस्टिंग देखें',
      verifiedPoint1: 'पता: 24, फाफामऊ, प्रयागराज–प्रतापगढ़ रोड, शांतिपुरम',
      verifiedPoint2: 'काम से पहले साफ एस्टीमेट और ईमानदार बिलिंग',
    },
    faqSection: {
      eyebrow: 'अक्सर पूछे जाने वाले सवाल',
      heading: 'ग्राहकों के सामान्य सवाल (FAQ)',
    },
    locationSection: {
      eyebrow: 'वर्कशॉप पता व संपर्क',
      heading: 'शांतिपुरम, फाफामऊ में हमसे मिलें',
      addressLabel: 'वर्कशॉप का पता',
      hoursLabel: 'खुलने का समय',
      contactLabel: 'संपर्क सुविधा',
      mapsBtn: 'गूगल मैप्स पर रास्ता देखें',
      bookBtn: 'ऑनलाइन सर्विस बुक करें',
      callBtn: 'वर्कशॉप पर कॉल करें',
      whatsappBtn: 'व्हाट्सऐप पर बात करें',
    },
    finalCta: {
      heading: 'क्या आपकी कार को सर्विस या जांच की ज़रूरत है?',
      subheading:
        'बिना किसी एडवांस शुल्क के ऑनलाइन स्लॉट बुक करें या अपने मौजूदा जॉब कार्ड का स्टेटस देखें।',
      bookBtn: 'सर्विस बुक करें',
      trackBtn: 'अपनी गाड़ी का स्टेटस देखें',
    },
    footer: {
      summary:
        'शांतिपुरम, प्रयागराज में मल्टी-ब्रांड कार सर्विसिंग, AC रिपेयर, ब्रेक, सस्पेंशन और कंप्यूटराइज्ड इंजन जांच की विश्वसनीय सुविधा।',
      quickLinks: 'उपयोगी लिंक',
      hoursHeading: 'पता और समय',
      connectHeading: 'सीधे जुड़ें',
      rights: 'सर्वाधिकार सुरक्षित।',
      localLine: 'कार सर्विसिंग व रिपेयर · शांतिपुरम, फाफामऊ, प्रयागराज, उ.प्र.',
    },
    booking: {
      eyebrow: 'ऑनलाइन अपॉइंटमेंट डेस्क',
      title: 'अपनी कार की सर्विस बुक करें',
      subtitle:
        'प्रयागराज के कार मालिकों के लिए 1-मिनट बुकिंग। किसी अकाउंट या एडवांस पेमेंट की ज़रूरत नहीं।',
      secOwner: '1. आपकी संपर्क जानकारी',
      secVehicle: '2. गाड़ी की जानकारी',
      secService: '3. सर्विस और तारीख चुनें',
      nameLabel: 'आपका पूरा नाम *',
      namePlaceholder: 'जैसे: राजेश वर्मा',
      phoneLabel: 'मोबाइल नंबर (10 अंक) *',
      phonePlaceholder: 'जैसे: 98390 12345',
      regLabel: 'गाड़ी का नंबर *',
      regPlaceholder: 'जैसे: UP 70 AB 1234',
      modelLabel: 'कार का ब्रांड और मॉडल *',
      modelPlaceholder: 'जैसे: मारुति बलेनो / टाटा नेक्सॉन',
      fuelLabel: 'ईंधन (Fuel Type)',
      serviceLabel: 'कौन-सी सर्विस चाहिए? *',
      dateLabel: 'पसंदीदा तारीख *',
      slotLabel: 'आने का समय',
      notesLabel: 'कोई परेशानी या खास बात लिखें (वैकल्पिक)',
      notesPlaceholder: 'जैसे: AC कम ठंडा कर रहा है, ब्रेक में आवाज़ है...',
      submitBtn: 'सर्विस बुकिंग पक्की करें',
      fridayWarning:
        'शुक्रवार सूचना: शुक्रवार को केवल पहले से तय अपॉइंटमेंट पर सर्विस होती है। हमारे सुपरवाइजर समय कन्फर्म करेंगे।',
      asideTitle: 'बुकिंग सारांश',
      asidePriceNote:
        'सही खर्च गाड़ी की जांच और जरूरी पार्ट्स देखकर ही बताया जाता है। काम शुरू होने से पहले आपको एस्टीमेट मिलेगा।',
      bullets: [
        'बुकिंग के लिए कोई एडवांस पैसा नहीं देना है',
        'तुरंत बुकिंग रेफरेंस नंबर (Code) मिलेगा',
        'मोबाइल से कभी भी स्टेटस चेक करें',
      ],
      successEyebrow: 'बुकिंग हो गई है',
      successTitle: 'आपका रेफरेंस नंबर:',
      successDesc:
        'कृपया यह नंबर संभाल कर रखें। स्टेटस देखने के लिए आप इस नंबर और अपने मोबाइल के आखिरी 4 अंकों का उपयोग कर सकते हैं।',
      successTrackBtn: 'अभी स्टेटस देखें',
      successNewBtn: 'दूसरी गाड़ी बुक करें',
      errName: 'कृपया अपना नाम लिखें।',
      errPhone: 'कृपया सही 10 अंकों का भारतीय मोबाइल नंबर डालें (6 से 9 से शुरू)।',
      errReg: 'कृपया गाड़ी का रजिस्ट्रेशन नंबर डालें (जैसे UP 70 AB 1234)।',
      errModel: 'कृपया कार का ब्रांड और मॉडल लिखें।',
      errDate: 'कृपया सर्विस के लिए तारीख चुनें।',
      errServerFallback:
        'अभी बुकिंग सेव नहीं हो सकी। कृपया इंटरनेट जांचकर दोबारा प्रयास करें या वर्कशॉप पर संपर्क करें।',
    },
    track: {
      eyebrow: 'सुरक्षित कस्टमर स्टेटस ट्रैकर',
      title: 'अपनी गाड़ी का स्टेटस देखें',
      subtitle:
        'अपने रेफरेंस नंबर और मोबाइल नंबर की मदद से जानें कि आपकी कार पर कौन-सा काम चल रहा है।',
      refLabel: 'बुकिंग कोड / जॉब कार्ड नंबर / गाड़ी का नंबर *',
      refPlaceholder: 'जैसे: SRM-JC-2026-089 या UP 16 BD 5520',
      phoneLabel: 'मोबाइल नंबर (आखिरी 4 अंक) *',
      phonePlaceholder: 'जैसे: 8312 या 9954088312',
      verifyHint:
        'ग्राहक की गोपनीयता के लिए, स्टेटस तभी दिखता है जब मोबाइल नंबर हमारे रिकॉर्ड से मेल खाता हो।',
      submitBtn: 'स्टेटस देखें',
      notFoundTitle: 'कोई रिकॉर्ड नहीं मिला',
      notFoundDesc:
        'कृपया अपना रेफरेंस नंबर या गाड़ी का नंबर और मोबाइल के आखिरी 4 अंक दोबारा जांचें, या वर्कशॉप से बात करें।',
      stageHeading: 'सर्विस की ताज़ा स्थिति',
      estHeading: 'अनुमानित खर्च (एस्टीमेट)',
      estPendingMsg:
        'अतिरिक्त काम शुरू करने से पहले यह एस्टीमेट आपकी मंजूरी के लिए भेजा गया है।',
      estApproveBtn: 'एस्टीमेट को मंजूरी दें',
      estApprovedBadge: 'ग्राहक द्वारा मंजूर',
      estPartsTotal: 'पार्ट्स व सामग्री',
      estLaborTotal: 'सर्विस व लेबर चार्ज',
      estGst: 'GST टैक्स',
      estGrandTotal: 'अनुमानित कुल बिल',
      odometerLabel: 'ओडोमीटर (किमी)',
      bayLabel: 'सर्विस बे',
      etaLabel: 'अनुमानित तैयार समय',
      reportedIssue: 'बताई गई समस्या',
      inspectionNote: 'जांच का विवरण',
      privacyNote:
        'यहाँ केवल ग्राहक से जुड़ी सर्विस जानकारी दिखाई जाती है। पक्के बिल की कॉपी के लिए वर्कशॉप डेस्क से संपर्क करें।',
    },
  },
} as const;
