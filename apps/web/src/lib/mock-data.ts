// ──────────────────────────────────────────────
// Mock Workshop Domain Data for Shree Ram Motors
// Matches @srm/types schema and reflects Indian automotive workshop operations
// ──────────────────────────────────────────────

export interface PublicService {
  id: string;
  name: string;
  category: 'periodic' | 'diagnostics' | 'brakes' | 'battery' | 'repairs' | 'ac';
  tagline: string;
  description: string;
  duration: string;
  basePricePaise: number; // in paise (e.g. 249900 = ₹2,499)
  highlights: string[];
  recommendedInterval: string;
  iconName: string;
  imageUrl: string;
  imageAlt: string;
}

export const PUBLIC_SERVICES: PublicService[] = [
  {
    id: 'srv-gen-01',
    name: 'General Periodic Maintenance',
    category: 'periodic',
    tagline: 'Comprehensive 40-point vehicle inspection and essential fluid renewal',
    description:
      'Engineered to preserve engine health and factory reliability. Includes synthetic engine oil change, oil filter replacement, spark plug check, coolant and brake fluid top-up, air/cabin filter inspection, and multi-point safety scan.',
    duration: '3 – 4 Hours',
    basePricePaise: 299900, // ₹2,999
    highlights: [
      'Full synthetic grade engine oil change',
      'Genuine OEM-spec oil filter replacement',
      'Air filter & cabin filter inspection / blowout',
      '40-point mechanical & suspension safety check',
      'All fluid levels inspected and topped up',
      'Underbody inspection & exhaust line check',
    ],
    recommendedInterval: 'Every 10,000 km or 12 months',
    iconName: 'Wrench',
    imageUrl:
      'https://images.unsplash.com/photo-1625047509168-a7026f36de04?auto=format&fit=crop&w=800&q=80',
    imageAlt:
      'Automotive mechanic pouring synthetic engine oil into car engine during periodic service',
  },
  {
    id: 'srv-diag-02',
    name: 'Computerized Car Diagnostics',
    category: 'diagnostics',
    tagline: 'Deep OBD-II scanner diagnostics for ECU, sensors, and warning lights',
    description:
      'Pinpoint fault codes and hidden issues before they escalate. Our high-definition diagnostic scanners interface with your vehicle ECU, ABS, transmission, and sensor network to deliver actionable error reports.',
    duration: '1 – 2 Hours',
    basePricePaise: 119900, // ₹1,199
    highlights: [
      'Full ECU system and sensor scan (OBD-II)',
      'Check engine, ABS, and airbag light diagnosis',
      'Live engine telemetry & throttle response test',
      'Sensor voltage & fuel injection analysis',
      'Detailed printed/digital diagnostic report',
    ],
    recommendedInterval: 'Whenever dash warning light triggers or on erratic idle',
    iconName: 'Activity',
    imageUrl:
      'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=800&q=80',
    imageAlt:
      'OBD-II computerized scanner connected to automobile dashboard for engine diagnostic',
  },
  {
    id: 'srv-brk-03',
    name: 'Brake Service & Rotor Care',
    category: 'brakes',
    tagline: 'Critical stopping power inspection, pad replacement & hydraulic flush',
    description:
      'Uncompromised braking safety. We inspect disc rotors, calipers, drum shoes, and hydraulic lines, replacing worn ceramic or semi-metallic pads with OEM parts and bleeding brake fluid to eliminate spongy pedal feel.',
    duration: '2 Hours',
    basePricePaise: 189900, // ₹1,899 (labor + standard inspection)
    highlights: [
      'Front and rear brake pad thickness measurement',
      'Rotor disc inspection, runout check & machining check',
      'Brake caliper slider pin greasing with high-temp grease',
      'DOT-4 brake fluid moisture testing and bleeding',
      'Handbrake / parking brake cable adjustment',
    ],
    recommendedInterval: 'Every 20,000 km or if squeaking / vibration occurs',
    iconName: 'ShieldAlert',
    imageUrl:
      'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=800&q=80',
    imageAlt:
      'Brake caliper and disc rotor inspection on a passenger vehicle wheel hub',
  },
  {
    id: 'srv-bat-04',
    name: 'Battery Health & Electrical System',
    category: 'battery',
    tagline: 'Cold cranking amp (CCA) load test, alternator check & terminal treatment',
    description:
      'Prevent unexpected no-starts. Our electrical diagnostic checks your 12V battery health, alternator charging voltage under load, starter motor draw, and terminal corrosion protection.',
    duration: '45 Mins',
    basePricePaise: 79900, // ₹799
    highlights: [
      'Digital battery load test & internal resistance check',
      'Alternator charging voltage & ripple current test',
      'Starter motor cranking current inspection',
      'Terminal cleanup, anti-sulfation coating & tightening',
      'New battery installation & old battery disposal',
    ],
    recommendedInterval: 'Every 6 months or after 2.5 years of battery age',
    iconName: 'Zap',
    imageUrl:
      'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
    imageAlt:
      'Car 12V battery terminal maintenance and digital voltage load test',
  },
  {
    id: 'srv-rep-05',
    name: 'Mechanical & Engine Repairs',
    category: 'repairs',
    tagline: 'Clutch, suspension overhaul, timing components & transmission service',
    description:
      'From hard gear shifts and clutch slippage to suspension thuds and engine overheating, our senior technicians diagnose and repair complex mechanical systems using specialized pullers, presses, and OEM replacement parts.',
    duration: '1 – 2 Days (Varies by scope)',
    basePricePaise: 349900, // ₹3,499 starting estimate
    highlights: [
      'Clutch plate, pressure plate & release bearing replacement',
      'Struts, lower arm bushes, tie rods & ball joint overhaul',
      'Water pump, radiator flush & cooling circuit repairs',
      'Timing belt / timing chain kit replacement',
      'Engine mounting replacement for vibration damping',
    ],
    recommendedInterval: 'As advised during inspection or on symptom onset',
    iconName: 'Settings',
    imageUrl:
      'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
    imageAlt:
      'Automotive technician replacing suspension struts and mechanical engine components',
  },
  {
    id: 'srv-ac-06',
    name: 'Car AC & Climate Control Care',
    category: 'ac',
    tagline: 'High-efficiency cooling recovery, compressor check & antibacterial sanitization',
    description:
      'Maintain crisp cabin comfort in harsh Indian summers. Complete refrigerant recovery, leak testing with UV dye, condenser fins cleaning, cabin pollen filter replacement, and vent sanitization.',
    duration: '2 Hours',
    basePricePaise: 219900, // ₹2,199
    highlights: [
      'R134a / modern refrigerant gas recovery and precise refill',
      'Compressor clutch, belt, and pressure sensor inspection',
      'Condenser coil degreasing & pressure washing',
      'AC evaporator sanitization to eliminate damp odor',
      'Cabin pollen filter replacement',
    ],
    recommendedInterval: 'Before onset of summer season annually',
    iconName: 'Wind',
    imageUrl:
      'https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=800&q=80',
    imageAlt:
      'Automotive air conditioning condenser and cooling system servicing',
  },
];

// ── Dashboard Mock Datasets ───────────────────

export interface MockBooking {
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  registrationNumber: string;
  carModel: string;
  serviceCategory: string;
  preferredDate: string;
  preferredTimeSlot: string;
  notes: string;
  status: 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

export const INITIAL_BOOKINGS: MockBooking[] = [
  {
    id: 'bk-101',
    bookingCode: 'SRM-BK-2601',
    customerName: 'Rajesh Sharma',
    customerPhone: '+91 98112 44321',
    registrationNumber: 'DL 08 CA 3942',
    carModel: 'Hyundai Creta 1.5 SX (2022)',
    serviceCategory: 'General Periodic Maintenance',
    preferredDate: '2026-10-21',
    preferredTimeSlot: '10:00 - 11:00',
    notes: 'Engine feels sluggish at low RPMs; slight squeal when braking.',
    status: 'CONFIRMED',
    createdAt: '2026-10-18T10:14:00Z',
  },
  {
    id: 'bk-102',
    bookingCode: 'SRM-BK-2602',
    customerName: 'Priya Sundaram',
    customerPhone: '+91 97230 11984',
    registrationNumber: 'HR 26 DQ 7819',
    carModel: 'Honda City 5th Gen ZX (2021)',
    serviceCategory: 'Car AC & Climate Control Care',
    preferredDate: '2026-10-20',
    preferredTimeSlot: '09:00 - 10:00',
    notes: 'AC cooling drops drastically in bumper-to-bumper traffic.',
    status: 'PENDING',
    createdAt: '2026-10-19T06:30:00Z',
  },
  {
    id: 'bk-103',
    bookingCode: 'SRM-BK-2603',
    customerName: 'Amitabh Verma',
    customerPhone: '+91 99540 88312',
    registrationNumber: 'UP 16 BD 5520',
    carModel: 'Tata Nexon Fearless+ Petrol (2023)',
    serviceCategory: 'Computerized Car Diagnostics',
    preferredDate: '2026-10-19',
    preferredTimeSlot: '14:00 - 15:00',
    notes: 'Amber check engine light turned on yesterday morning.',
    status: 'IN_PROGRESS',
    createdAt: '2026-10-18T16:45:00Z',
  },
  {
    id: 'bk-104',
    bookingCode: 'SRM-BK-2604',
    customerName: 'Vikramaditya Roy',
    customerPhone: '+91 98301 22941',
    registrationNumber: 'DL 01 AB 9002',
    carModel: 'Maruti Suzuki Brezza ZXi (2020)',
    serviceCategory: 'Brake Service & Rotor Care',
    preferredDate: '2026-10-22',
    preferredTimeSlot: '11:00 - 12:00',
    notes: 'Brake pedal pulsating slightly when stopping from 60+ km/h.',
    status: 'CONFIRMED',
    createdAt: '2026-10-17T11:20:00Z',
  },
  {
    id: 'bk-105',
    bookingCode: 'SRM-BK-2605',
    customerName: 'Gurpreet Singh',
    customerPhone: '+91 98884 55109',
    registrationNumber: 'CH 01 BG 4410',
    carModel: 'Toyota Innova Crysta 2.4 VX (2019)',
    serviceCategory: 'Mechanical & Engine Repairs',
    preferredDate: '2026-10-16',
    preferredTimeSlot: '10:00 - 11:00',
    notes: 'Clutch pedal stiff and heavy; needs full inspection.',
    status: 'COMPLETED',
    createdAt: '2026-10-15T09:10:00Z',
  },
];

export interface MockCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
  vehiclesCount: number;
  totalSpentPaise: number;
  lastVisit: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export const INITIAL_CUSTOMERS: MockCustomer[] = [
  {
    id: 'cust-1',
    name: 'Rajesh Sharma',
    phone: '+91 98112 44321',
    email: 'rajesh.sharma@example.com',
    vehiclesCount: 2,
    totalSpentPaise: 4850000, // ₹48,500
    lastVisit: '2026-09-12',
    status: 'ACTIVE',
  },
  {
    id: 'cust-2',
    name: 'Priya Sundaram',
    phone: '+91 97230 11984',
    email: 'priya.sundaram@example.com',
    vehiclesCount: 1,
    totalSpentPaise: 1820000, // ₹18,200
    lastVisit: '2026-08-04',
    status: 'ACTIVE',
  },
  {
    id: 'cust-3',
    name: 'Amitabh Verma',
    phone: '+91 99540 88312',
    email: 'amitabh.verma@example.com',
    vehiclesCount: 1,
    totalSpentPaise: 1250000, // ₹12,500
    lastVisit: '2026-07-29',
    status: 'ACTIVE',
  },
  {
    id: 'cust-4',
    name: 'Vikramaditya Roy',
    phone: '+91 98301 22941',
    email: 'vikram.roy@example.com',
    vehiclesCount: 1,
    totalSpentPaise: 3100000, // ₹31,000
    lastVisit: '2026-10-02',
    status: 'ACTIVE',
  },
  {
    id: 'cust-5',
    name: 'Gurpreet Singh',
    phone: '+91 98884 55109',
    email: 'gurpreet.s@example.com',
    vehiclesCount: 3,
    totalSpentPaise: 9400000, // ₹94,000
    lastVisit: '2026-10-16',
    status: 'ACTIVE',
  },
];

export interface MockVehicle {
  id: string;
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  fuelType: 'PETROL' | 'DIESEL' | 'CNG' | 'ELECTRIC' | 'HYBRID';
  color: string;
  odometerKm: number;
  ownerName: string;
  ownerPhone: string;
  lastServiceDate: string;
}

export const INITIAL_VEHICLES: MockVehicle[] = [
  {
    id: 'veh-1',
    registrationNumber: 'DL 08 CA 3942',
    make: 'Hyundai',
    model: 'Creta 1.5 SX',
    year: 2022,
    fuelType: 'PETROL',
    color: 'Titan Grey Metallic',
    odometerKm: 34250,
    ownerName: 'Rajesh Sharma',
    ownerPhone: '+91 98112 44321',
    lastServiceDate: '2026-04-10',
  },
  {
    id: 'veh-2',
    registrationNumber: 'HR 26 DQ 7819',
    make: 'Honda',
    model: 'City 5th Gen ZX',
    year: 2021,
    fuelType: 'PETROL',
    color: 'Platinum White Pearl',
    odometerKm: 42100,
    ownerName: 'Priya Sundaram',
    ownerPhone: '+91 97230 11984',
    lastServiceDate: '2026-03-18',
  },
  {
    id: 'veh-3',
    registrationNumber: 'UP 16 BD 5520',
    make: 'Tata',
    model: 'Nexon Fearless+ DCA',
    year: 2023,
    fuelType: 'PETROL',
    color: 'Daytona Grey',
    odometerKm: 18450,
    ownerName: 'Amitabh Verma',
    ownerPhone: '+91 99540 88312',
    lastServiceDate: '2026-07-29',
  },
  {
    id: 'veh-4',
    registrationNumber: 'DL 01 AB 9002',
    make: 'Maruti Suzuki',
    model: 'Brezza ZXi AT',
    year: 2020,
    fuelType: 'PETROL',
    color: 'Magma Grey',
    odometerKm: 56900,
    ownerName: 'Vikramaditya Roy',
    ownerPhone: '+91 98301 22941',
    lastServiceDate: '2026-02-14',
  },
  {
    id: 'veh-5',
    registrationNumber: 'CH 01 BG 4410',
    make: 'Toyota',
    model: 'Innova Crysta 2.4 VX',
    year: 2019,
    fuelType: 'DIESEL',
    color: 'Silver Metallic',
    odometerKm: 98400,
    ownerName: 'Gurpreet Singh',
    ownerPhone: '+91 98884 55109',
    lastServiceDate: '2026-10-16',
  },
];

export interface MockJobCard {
  id: string;
  cardNumber: string;
  registrationNumber: string;
  carModel: string;
  customerName: string;
  customerPhone: string;
  odometerIn: number;
  odometerOut: number | null;
  bayNumber: string;
  status:
    | 'DRAFT'
    | 'INSPECTION'
    | 'IN_PROGRESS'
    | 'WAITING_PARTS'
    | 'QUALITY_CHECK'
    | 'READY_FOR_DELIVERY'
    | 'COMPLETED';
  complaintNotes: string;
  diagnosisNotes: string;
  partsUsed: Array<{
    name: string;
    partNumber: string;
    quantity: number;
    unitPricePaise: number;
  }>;
  laborItems: Array<{
    id?: string;
    description: string;
    hours?: number | null;
    amountPaise: number;
  }>;
  supervisorName: string;
  assignedMechanicName?: string;
  estimateStatus?: 'none' | 'sent' | 'approved' | 'rejected';
  estimatedCompletion: string;
  createdAt: string;
}

export const INITIAL_JOB_CARDS: MockJobCard[] = [
  {
    id: 'jc-301',
    cardNumber: 'SRM-JC-2026-089',
    registrationNumber: 'UP 16 BD 5520',
    carModel: 'Tata Nexon Fearless+ (2023)',
    customerName: 'Amitabh Verma',
    customerPhone: '+91 99540 88312',
    odometerIn: 18450,
    odometerOut: null,
    bayNumber: 'Bay 2 (Electrical / Diag)',
    status: 'IN_PROGRESS',
    complaintNotes: 'Amber check engine light on; idle RPM fluctuations.',
    diagnosisNotes:
      'Fault Code P0102: MAF sensor low input. Cleaned sensor harness; bench testing oxygen sensors.',
    partsUsed: [
      {
        name: 'Mass Air Flow Sensor Cleaner Spray',
        partNumber: 'SRM-CHM-019',
        quantity: 1,
        unitPricePaise: 45000,
      },
    ],
    laborItems: [
      {
        description: 'Comprehensive OBD-II Diagnostic Scan & Telemetry Log',
        hours: 1.5,
        amountPaise: 119900,
      },
      {
        description: 'Sensor Harness Testing & Throttle Calibration',
        hours: 1.0,
        amountPaise: 80000,
      },
    ],
    supervisorName: 'Karan Verma (Manager)',
    assignedMechanicName: 'Suresh Yadav (Senior Diag Tech)',
    estimateStatus: 'approved',
    estimatedCompletion: 'Today, 05:30 PM',
    createdAt: '2026-10-19T08:30:00Z',
  },
  {
    id: 'jc-302',
    cardNumber: 'SRM-JC-2026-088',
    registrationNumber: 'DL 08 CA 3942',
    carModel: 'Hyundai Creta 1.5 (2022)',
    customerName: 'Rajesh Sharma',
    customerPhone: '+91 98112 44321',
    odometerIn: 34250,
    odometerOut: null,
    bayNumber: 'Bay 1 (Mechanical Lift)',
    status: 'WAITING_PARTS',
    complaintNotes: 'Periodic maintenance + front brake pad inspection.',
    diagnosisNotes: 'Front brake pads worn down to 2.5mm. Recommended ceramic pads replacement.',
    partsUsed: [
      {
        name: 'Castrol Magnatec 5W-30 Full Synthetic Oil (3.8L)',
        partNumber: 'SRM-OIL-5W30',
        quantity: 1,
        unitPricePaise: 245000,
      },
      {
        name: 'Hyundai OEM Oil Filter Spin-On',
        partNumber: 'SRM-FLT-26300',
        quantity: 1,
        unitPricePaise: 38000,
      },
      {
        name: 'Brembo Front Brake Pad Set (Creta)',
        partNumber: 'SRM-BRK-P028',
        quantity: 1,
        unitPricePaise: 295000,
      },
    ],
    laborItems: [
      {
        description: 'Periodic Maintenance Service Labor & 40-pt Check',
        hours: 2.5,
        amountPaise: 150000,
      },
      {
        description: 'Front Disc Brake Pad Fitting & Rotor Bleed',
        hours: 1.0,
        amountPaise: 65000,
      },
    ],
    supervisorName: 'Karan Verma (Manager)',
    assignedMechanicName: 'Raju Tiwari (Brake & Suspension)',
    estimateStatus: 'sent',
    estimatedCompletion: 'Tomorrow, 12:00 PM',
    createdAt: '2026-10-18T14:10:00Z',
  },
  {
    id: 'jc-303',
    cardNumber: 'SRM-JC-2026-087',
    registrationNumber: 'CH 01 BG 4410',
    carModel: 'Toyota Innova Crysta (2019)',
    customerName: 'Gurpreet Singh',
    customerPhone: '+91 98884 55109',
    odometerIn: 98400,
    odometerOut: 98406,
    bayNumber: 'Bay 4 (Final Detailing)',
    status: 'READY_FOR_DELIVERY',
    complaintNotes: 'Clutch hard, vibration on initial clutch release in 1st gear.',
    diagnosisNotes:
      'Replaced full clutch kit (clutch plate, pressure plate, release bearing). Flywheel faced and balanced. Test driven 6 km, buttery smooth engagement.',
    partsUsed: [
      {
        name: 'Toyota Genuine Clutch Kit (Innova 2.4)',
        partNumber: 'SRM-CLT-TY312',
        quantity: 1,
        unitPricePaise: 1280000,
      },
      {
        name: 'Gearbox Oil 75W-90 Synthetic (2.2L)',
        partNumber: 'SRM-LUB-75W90',
        quantity: 1,
        unitPricePaise: 165000,
      },
    ],
    laborItems: [
      {
        description: 'Clutch Assembly Overhaul & Flywheel Machining Labor',
        hours: 5.0,
        amountPaise: 350000,
      },
    ],
    supervisorName: 'Karan Verma (Manager)',
    assignedMechanicName: 'Vikash Patel (Powertrain Tech)',
    estimateStatus: 'approved',
    estimatedCompletion: 'Completed',
    createdAt: '2026-10-16T10:00:00Z',
  },
];

export interface MockInventoryItem {
  id: string;
  partNumber: string;
  name: string;
  category: 'Oils & Fluids' | 'Filters' | 'Brakes' | 'Suspension' | 'Electrical' | 'Engine Parts';
  quantityInStock: number;
  reorderLevel: number;
  unitPricePaise: number; // Selling price to customer
  costPricePaise: number; // Purchase cost
  supplier: string;
  shelfLocation: string;
  stockLevel: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export const INITIAL_INVENTORY: MockInventoryItem[] = [
  {
    id: 'inv-1',
    partNumber: 'SRM-OIL-5W30',
    name: 'Castrol Magnatec 5W-30 Full Synthetic Oil (4L Can)',
    category: 'Oils & Fluids',
    quantityInStock: 24,
    reorderLevel: 8,
    unitPricePaise: 245000,
    costPricePaise: 185000,
    supplier: 'Castrol India Distributor',
    shelfLocation: 'Rack A-1',
    stockLevel: 'IN_STOCK',
  },
  {
    id: 'inv-2',
    partNumber: 'SRM-FLT-26300',
    name: 'Hyundai / Kia OEM Oil Filter (Part 26300-35505)',
    category: 'Filters',
    quantityInStock: 3,
    reorderLevel: 6,
    unitPricePaise: 38000,
    costPricePaise: 26000,
    supplier: 'Mobis Parts India Ltd',
    shelfLocation: 'Bin F-04',
    stockLevel: 'LOW_STOCK',
  },
  {
    id: 'inv-3',
    partNumber: 'SRM-BRK-P028',
    name: 'Brembo Ceramic Front Brake Pad Set (Creta / Seltos)',
    category: 'Brakes',
    quantityInStock: 5,
    reorderLevel: 4,
    unitPricePaise: 295000,
    costPricePaise: 215000,
    supplier: 'Brembo Aftermarket India',
    shelfLocation: 'Rack B-3',
    stockLevel: 'IN_STOCK',
  },
  {
    id: 'inv-4',
    partNumber: 'SRM-BAT-EX55',
    name: 'Exide Mileage ISS 12V 55Ah Automotive Battery',
    category: 'Electrical',
    quantityInStock: 2,
    reorderLevel: 3,
    unitPricePaise: 620000,
    costPricePaise: 490000,
    supplier: 'Exide Industries Dealer Hub',
    shelfLocation: 'Battery Stand 1',
    stockLevel: 'LOW_STOCK',
  },
  {
    id: 'inv-5',
    partNumber: 'SRM-DOT-4FLUID',
    name: 'Bosch DOT-4 Brake Fluid (500ml bottle)',
    category: 'Oils & Fluids',
    quantityInStock: 18,
    reorderLevel: 6,
    unitPricePaise: 32000,
    costPricePaise: 21000,
    supplier: 'Bosch Automotive Aftermarket',
    shelfLocation: 'Rack A-3',
    stockLevel: 'IN_STOCK',
  },
  {
    id: 'inv-6',
    partNumber: 'SRM-SPK-NGK09',
    name: 'NGK Iridium Spark Plug (Set of 4)',
    category: 'Engine Parts',
    quantityInStock: 0,
    reorderLevel: 4,
    unitPricePaise: 320000,
    costPricePaise: 230000,
    supplier: 'NGK Spark Plugs India',
    shelfLocation: 'Bin E-02',
    stockLevel: 'OUT_OF_STOCK',
  },
  {
    id: 'inv-7',
    partNumber: 'SRM-CLT-TY312',
    name: 'Toyota Genuine Clutch Kit (Innova 2.4)',
    category: 'Engine Parts',
    quantityInStock: 4,
    reorderLevel: 2,
    unitPricePaise: 1280000,
    costPricePaise: 990000,
    supplier: 'Toyota OEM Spares Distributor',
    shelfLocation: 'Heavy Rack H-2',
    stockLevel: 'IN_STOCK',
  },
];

export interface MockInvoice {
  id: string;
  invoiceNumber: string;
  jobCardNumber: string;
  customerName: string;
  customerPhone: string;
  registrationNumber: string;
  carModel: string;
  issueDate: string;
  dueDate: string;
  subtotalPaise: number;
  gstPaise: number; // 18% GST (CGST 9% + SGST 9%)
  discountPaise: number;
  discountApprovalStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  requestedDiscountPaise?: number;
  totalAmountPaise: number;
  status: 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE';
}

export const INITIAL_INVOICES: MockInvoice[] = [
  {
    id: 'invc-01',
    invoiceNumber: 'INV-2026-087',
    jobCardNumber: 'SRM-JC-2026-087',
    customerName: 'Gurpreet Singh',
    customerPhone: '+91 98884 55109',
    registrationNumber: 'CH 01 BG 4410',
    carModel: 'Toyota Innova Crysta (2019)',
    issueDate: '2026-10-16',
    dueDate: '2026-10-16',
    subtotalPaise: 1795000, // ₹17,950
    gstPaise: 323100, // ₹3,231 (18%)
    discountPaise: 50000, // ₹500
    totalAmountPaise: 2068100, // ₹20,681
    status: 'PAID',
  },
  {
    id: 'invc-02',
    invoiceNumber: 'INV-2026-088',
    jobCardNumber: 'SRM-JC-2026-088',
    customerName: 'Rajesh Sharma',
    customerPhone: '+91 98112 44321',
    registrationNumber: 'DL 08 CA 3942',
    carModel: 'Hyundai Creta 1.5 (2022)',
    issueDate: '2026-10-18',
    dueDate: '2026-10-21',
    subtotalPaise: 793000,
    gstPaise: 142740,
    discountPaise: 0,
    totalAmountPaise: 935740, // ₹9,357.40
    status: 'SENT',
  },
  {
    id: 'invc-03',
    invoiceNumber: 'INV-2026-089',
    jobCardNumber: 'SRM-JC-2026-089',
    customerName: 'Amitabh Verma',
    customerPhone: '+91 99540 88312',
    registrationNumber: 'UP 16 BD 5520',
    carModel: 'Tata Nexon Fearless+ (2023)',
    issueDate: '2026-10-19',
    dueDate: '2026-10-20',
    subtotalPaise: 244900,
    gstPaise: 44082,
    discountPaise: 0,
    totalAmountPaise: 288982, // ₹2,889.82
    status: 'DRAFT',
  },
  {
    id: 'invc-04',
    invoiceNumber: 'INV-2026-085',
    jobCardNumber: 'SRM-JC-2026-085',
    customerName: 'Vikramaditya Roy',
    customerPhone: '+91 98301 22941',
    registrationNumber: 'DL 01 AB 9002',
    carModel: 'Maruti Suzuki Brezza (2020)',
    issueDate: '2026-10-02',
    dueDate: '2026-10-05',
    subtotalPaise: 540000,
    gstPaise: 97200,
    discountPaise: 20000,
    totalAmountPaise: 617200,
    status: 'PAID',
  },
];

export interface MockPayment {
  id: string;
  paymentId: string;
  invoiceNumber: string;
  customerName: string;
  amountPaise: number;
  paymentMethod: 'UPI' | 'CASH' | 'CARD' | 'NET_BANKING';
  transactionReference: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  paidAt: string;
}

export const INITIAL_PAYMENTS: MockPayment[] = [
  {
    id: 'pmt-01',
    paymentId: 'SRM-PAY-8801',
    invoiceNumber: 'INV-2026-087',
    customerName: 'Gurpreet Singh',
    amountPaise: 2068100, // ₹20,681
    paymentMethod: 'UPI',
    transactionReference: 'UPI/261016892341/HDFC',
    status: 'SUCCESS',
    paidAt: '2026-10-16T15:32:00Z',
  },
  {
    id: 'pmt-02',
    paymentId: 'SRM-PAY-8802',
    invoiceNumber: 'INV-2026-085',
    customerName: 'Vikramaditya Roy',
    amountPaise: 617200, // ₹6,172
    paymentMethod: 'CARD',
    transactionReference: 'POS-TXN-90214-ICICI',
    status: 'SUCCESS',
    paidAt: '2026-10-02T18:10:00Z',
  },
  {
    id: 'pmt-03',
    paymentId: 'SRM-PAY-8803',
    invoiceNumber: 'INV-2026-082',
    customerName: 'Priya Sundaram',
    amountPaise: 1820000, // ₹18,200
    paymentMethod: 'UPI',
    transactionReference: 'UPI/260804101928/GPay',
    status: 'SUCCESS',
    paidAt: '2026-08-04T12:05:00Z',
  },
];

export interface MockExpense {
  id: string;
  title: string;
  category:
    | 'Workshop Rent'
    | 'Electricity & Utilities'
    | 'Equipment Maintenance'
    | 'Consumables & Shop Supplies'
    | 'Supplier Payments'
    | 'Staff Salaries'
    | 'Vendor Invoices'
    | 'Staff Welfare';
  amountPaise: number;
  date: string;
  vendorOrRecipient: string;
  invoiceOrReceiptRef: string;
  recordedBy: string;
}

export const INITIAL_EXPENSES: MockExpense[] = [
  {
    id: 'exp-01',
    title: 'Workshop Premises Monthly Lease',
    category: 'Workshop Rent',
    amountPaise: 7500000, // ₹75,000
    date: '2026-12-01',
    vendorOrRecipient: 'Phaphamau Commercial Trust',
    invoiceOrReceiptRef: 'RENT-DEC-2026',
    recordedBy: 'Admin (Owner)',
  },
  {
    id: 'exp-02',
    title: 'Three-Phase Commercial Electricity Bill',
    category: 'Electricity & Utilities',
    amountPaise: 1684000, // ₹16,840
    date: '2026-12-04',
    vendorOrRecipient: 'UPPCL Purvanchal Vidyut',
    invoiceOrReceiptRef: 'EB-CA-4091283',
    recordedBy: 'Admin (Owner)',
  },
  {
    id: 'exp-03',
    title: 'Castrol & Bosch Parts Batch Settlement',
    category: 'Supplier Payments',
    amountPaise: 4250000, // ₹42,500
    date: '2026-12-05',
    vendorOrRecipient: 'Castrol & Bosch Distributor Hub',
    invoiceOrReceiptRef: 'SUP-INV-9921',
    recordedBy: 'Admin (Owner)',
  },
  {
    id: 'exp-04',
    title: 'Monthly Workshop Staff & Technician Payroll',
    category: 'Staff Salaries',
    amountPaise: 6800000, // ₹68,000
    date: '2026-12-05',
    vendorOrRecipient: 'Workshop Team Payroll (4 Staff)',
    invoiceOrReceiptRef: 'PAY-DEC-2026',
    recordedBy: 'Admin (Owner)',
  },
  {
    id: 'exp-05',
    title: 'Hydraulic 2-Post Lift Calibration',
    category: 'Equipment Maintenance',
    amountPaise: 650000, // ₹6,500
    date: '2026-12-06',
    vendorOrRecipient: 'Apex Garage Equipment Services',
    invoiceOrReceiptRef: 'INV-APEX-7712',
    recordedBy: 'Admin (Owner)',
  },
  {
    id: 'exp-06',
    title: 'Shop Consumables (Degreaser, Microfibers, Nitrile Gloves)',
    category: 'Consumables & Shop Supplies',
    amountPaise: 420000, // ₹4,200
    date: '2026-12-07',
    vendorOrRecipient: 'AutoSupply Direct Dist.',
    invoiceOrReceiptRef: 'RCPT-98124',
    recordedBy: 'Admin (Owner)',
  },
];

export interface InternalMechanic {
  id: string;
  fullName: string;
  specialization: string;
  phone: string;
  assignedBay: string;
  isActive: boolean;
}

export const INITIAL_MECHANICS: InternalMechanic[] = [
  {
    id: 'mech-01',
    fullName: 'Suresh Yadav',
    specialization: 'ECU Diagnostics & Electrical',
    phone: '94150 22101',
    assignedBay: 'Bay 2 (Electrical / Diag)',
    isActive: true,
  },
  {
    id: 'mech-02',
    fullName: 'Raju Tiwari',
    specialization: 'Brakes, Suspension & Steering',
    phone: '94150 22102',
    assignedBay: 'Bay 1 (Mechanical Lift)',
    isActive: true,
  },
  {
    id: 'mech-03',
    fullName: 'Vikash Patel',
    specialization: 'Engine, Clutch & Transmission',
    phone: '94150 22103',
    assignedBay: 'Bay 4 (Heavy Mechanical)',
    isActive: true,
  },
];
