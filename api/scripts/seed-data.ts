// Quick Store catalogue: real products identified by manufacturer part number
// (MPN). scripts/fetch-images.ts looks each one up in Open Icecat, the catalogue
// manufacturers publish official product data and photos to for retailers, and
// saves the official image as assets/products/<slug>.jpg plus the
// manufacturer's description in scripts/catalog.icecat.json.
// Prices are whole KES, VAT inclusive (indicative Kenyan retail).

export type SeedCategory = { id: string; slug: string; name: string; sort: number };
export type SeedProduct = {
  slug: string;
  category: string;
  brand: string;
  mpn: string;
  name: string;
  short: string;
  price: number;
  promoPrice?: number;
  stock: number;
  tags: string[];
};

export const seedCategories: SeedCategory[] = [
  { id: "cat-phones", slug: "phones-tablets", name: "Phones & Tablets", sort: 1 },
  { id: "cat-computers", slug: "laptops-computers", name: "Laptops & Computers", sort: 2 },
  { id: "cat-tv-audio", slug: "tv-audio", name: "TV & Audio", sort: 3 },
  { id: "cat-home", slug: "home-appliances", name: "Home Appliances", sort: 4 },
  { id: "cat-kitchen", slug: "kitchen-appliances", name: "Kitchen Appliances", sort: 5 },
  { id: "cat-power", slug: "power-smart-home", name: "Power & Smart Home", sort: 6 },
];

export const seedProducts: SeedProduct[] = [
  // Phones & Tablets
  { slug: "samsung-galaxy-a15", category: "phones-tablets", brand: "Samsung", mpn: "SM-A155FZKDEUB", name: "Samsung Galaxy A15 4GB/128GB", short: "6.5\" Super AMOLED, 50MP triple camera, 5000mAh battery.", price: 18999, promoPrice: 16999, stock: 25, tags: ["smartphone", "android"] },
  { slug: "samsung-galaxy-a25-5g", category: "phones-tablets", brand: "Samsung", mpn: "SM-A256BZKDEUB", name: "Samsung Galaxy A25 5G 6GB/128GB", short: "6.5\" 120Hz Super AMOLED, 5G, 50MP OIS camera.", price: 32999, stock: 18, tags: ["smartphone", "5g"] },
  { slug: "samsung-galaxy-s24", category: "phones-tablets", brand: "Samsung", mpn: "SM-S921BZKDEUB", name: "Samsung Galaxy S24 8GB/128GB", short: "6.2\" Dynamic AMOLED 2X, Galaxy AI, 50MP pro-grade camera.", price: 104999, stock: 6, tags: ["smartphone", "flagship", "5g"] },
  { slug: "samsung-galaxy-a05s", category: "phones-tablets", brand: "Samsung", mpn: "SM-A057GZKUEUB", name: "Samsung Galaxy A05s 4GB/64GB", short: "6.7\" 90Hz display, 50MP camera, 25W fast charging.", price: 14499, promoPrice: 12999, stock: 40, tags: ["smartphone", "android"] },
  { slug: "samsung-galaxy-tab-a9", category: "phones-tablets", brand: "Samsung", mpn: "SM-X110NZAAEUB", name: "Samsung Galaxy Tab A9 Wi-Fi 64GB", short: "8.7\" tablet with Dolby Atmos speakers, made for school and streaming.", price: 19999, stock: 12, tags: ["tablet", "android"] },
  { slug: "samsung-galaxy-buds-fe", category: "phones-tablets", brand: "Samsung", mpn: "SM-R400NZAAEUB", name: "Samsung Galaxy Buds FE", short: "True wireless earbuds with active noise cancelling.", price: 11999, promoPrice: 9999, stock: 30, tags: ["earbuds", "bluetooth"] },

  // Laptops & Computers
  { slug: "hp-250-g9-i5", category: "laptops-computers", brand: "HP", mpn: "9V1N3AT", name: "HP 250 G9 Core i5-1235U 16GB/256GB", short: "15.6\" Full HD business laptop, Wi-Fi 6, Windows 11 Home.", price: 74999, promoPrice: 68999, stock: 9, tags: ["laptop", "windows"] },
  { slug: "samsung-s31c-24-monitor", category: "laptops-computers", brand: "Samsung", mpn: "LS24C310EAUXEN", name: "Samsung S31C 24\" FHD Monitor", short: "Borderless IPS panel with 75Hz refresh and AMD FreeSync.", price: 15999, stock: 12, tags: ["monitor"] },
  { slug: "hp-m24f-monitor", category: "laptops-computers", brand: "HP", mpn: "2D9K0AA", name: "HP M24f 23.8\" FHD Monitor", short: "Ultra-slim IPS monitor with AMD FreeSync, HDMI and VGA.", price: 17999, stock: 14, tags: ["monitor"] },
  { slug: "hp-deskjet-2710e", category: "laptops-computers", brand: "HP", mpn: "26K72B", name: "HP DeskJet 2710e All-in-One Printer", short: "Wireless print, scan and copy from your phone with HP Smart.", price: 9499, stock: 15, tags: ["printer", "wireless"] },
  { slug: "hp-x200-wireless-mouse", category: "laptops-computers", brand: "HP", mpn: "6VY95AA", name: "HP X200 Wireless Mouse", short: "2.4GHz wireless with up to 15 months of battery life.", price: 1299, stock: 80, tags: ["accessory", "wireless"] },
  { slug: "hp-150-wired-keyboard", category: "laptops-computers", brand: "HP", mpn: "664R5AA", name: "HP 150 Wired Keyboard", short: "Full-size, low-profile USB keyboard with quiet keys.", price: 999, stock: 70, tags: ["accessory"] },

  // TV & Audio
  { slug: "samsung-43-cu7100-4k-tv", category: "tv-audio", brand: "Samsung", mpn: "UE43CU7100KXXU", name: "Samsung 43\" CU7100 Crystal UHD 4K Smart TV", short: "Crystal Processor 4K, HDR, Tizen smart apps built in.", price: 42999, promoPrice: 37999, stock: 7, tags: ["tv", "4k"] },
  { slug: "hisense-55a6k-4k-tv", category: "tv-audio", brand: "Hisense", mpn: "55A6K", name: "Hisense 55\" A6K 4K UHD Smart TV", short: "Dolby Vision, DTS Virtual:X, VIDAA smart TV with voice control.", price: 54999, stock: 5, tags: ["tv", "4k"] },
  { slug: "tcl-32s5400a-smart-tv", category: "tv-audio", brand: "TCL", mpn: "32S5400A", name: "TCL 32\" S54 HD Android Smart TV", short: "HDR, Google Assistant and Chromecast built in.", price: 18999, stock: 15, tags: ["tv"] },
  { slug: "jbl-flip-6", category: "tv-audio", brand: "JBL", mpn: "JBLFLIP6BLK", name: "JBL Flip 6 Portable Bluetooth Speaker", short: "Bold JBL Pro Sound, IP67 waterproof, 12 hours of playtime.", price: 15999, promoPrice: 13499, stock: 18, tags: ["speaker", "bluetooth"] },
  { slug: "jbl-tune-520bt", category: "tv-audio", brand: "JBL", mpn: "JBLT520BTBLKEU", name: "JBL Tune 520BT Wireless Headphones", short: "JBL Pure Bass, up to 57 hours of battery, multipoint.", price: 6999, stock: 22, tags: ["headphones", "bluetooth"] },
  { slug: "samsung-hw-c450-soundbar", category: "tv-audio", brand: "Samsung", mpn: "HW-C450/XU", name: "Samsung HW-C450 2.1ch Soundbar", short: "300W with wireless subwoofer and Bass Boost.", price: 21999, stock: 9, tags: ["soundbar"] },

  // Home Appliances
  { slug: "samsung-rb34c600esa-fridge", category: "home-appliances", brand: "Samsung", mpn: "RB34C600ESA/EF", name: "Samsung RB34C600ESA Fridge Freezer", short: "Bottom-mount, stainless steel, SpaceMax and All-Around Cooling.", price: 89999, stock: 4, tags: ["fridge"] },
  { slug: "samsung-ww90t4040ce-washer", category: "home-appliances", brand: "Samsung", mpn: "WW90T4040CE/EU", name: "Samsung 9kg Front Load Washing Machine", short: "1400 RPM, Hygiene Steam and Digital Inverter motor.", price: 64999, promoPrice: 58999, stock: 5, tags: ["washing machine"] },
  { slug: "philips-dst5030-steam-iron", category: "home-appliances", brand: "Philips", mpn: "DST5030/20", name: "Philips 5000 Series Steam Iron 2400W", short: "SteamGlide Plus soleplate with 45g/min continuous steam.", price: 5999, stock: 28, tags: ["iron"] },
  { slug: "philips-xb2140-vacuum", category: "home-appliances", brand: "Philips", mpn: "XB2140/09", name: "Philips 2000 Series Bagless Vacuum Cleaner", short: "850W cylinder vacuum with 1.3L dust container.", price: 13999, stock: 10, tags: ["vacuum"] },
  { slug: "samsung-ar12-air-conditioner", category: "home-appliances", brand: "Samsung", mpn: "AR12TXHQASINEU", name: "Samsung 12,000 BTU Split Air Conditioner", short: "Digital Inverter wall unit with fast cooling and low noise.", price: 69999, stock: 4, tags: ["air conditioner", "cooling"] },
  { slug: "philips-cx2550-pedestal-fan", category: "home-appliances", brand: "Philips", mpn: "CX2550/00", name: "Philips 2000 Series Pedestal Fan", short: "Adjustable height with three speed settings and oscillation.", price: 6499, stock: 20, tags: ["fan", "cooling"] },

  // Kitchen Appliances
  { slug: "samsung-ms23k3513aw-microwave", category: "kitchen-appliances", brand: "Samsung", mpn: "MS23K3513AW/EU", name: "Samsung 23L Solo Microwave", short: "Ceramic enamel interior, Eco Mode and Quick Defrost.", price: 13999, promoPrice: 11999, stock: 20, tags: ["microwave"] },
  { slug: "philips-hd9252-airfryer", category: "kitchen-appliances", brand: "Philips", mpn: "HD9252/90", name: "Philips 3000 Series Airfryer L 4.1L", short: "Rapid Air technology for crispy food with up to 90% less fat.", price: 14999, promoPrice: 12499, stock: 14, tags: ["air fryer"] },
  { slug: "philips-hr3041-blender", category: "kitchen-appliances", brand: "Philips", mpn: "HR3041/00", name: "Philips 5000 Series Blender", short: "ProBlend crushing technology for smoothies and ice.", price: 9999, stock: 16, tags: ["blender"] },
  { slug: "philips-hd9350-kettle", category: "kitchen-appliances", brand: "Philips", mpn: "HD9350/90", name: "Philips Daily Collection Kettle 1.7L", short: "2200W stainless steel kettle with spring lid.", price: 4499, stock: 45, tags: ["kettle"] },
  { slug: "philips-hd2581-toaster", category: "kitchen-appliances", brand: "Philips", mpn: "HD2581/00", name: "Philips Daily Collection Toaster", short: "Two slots, eight browning settings and a bun warmer.", price: 3999, stock: 30, tags: ["toaster"] },
  { slug: "tefal-easy-fry-grill", category: "kitchen-appliances", brand: "Tefal", mpn: "EY501815", name: "Tefal Easy Fry & Grill 4.2L", short: "Air fryer and grill in one, with 8 automatic programmes.", price: 16999, stock: 10, tags: ["air fryer", "grill"] },

  // Power & Smart Home
  { slug: "apc-back-ups-950va", category: "power-smart-home", brand: "APC", mpn: "BX950MI-GR", name: "APC Back-UPS 950VA with AVR", short: "Keeps your PC and router on through blackouts and surges.", price: 15999, stock: 9, tags: ["ups", "power"] },
  { slug: "apc-pm5-surge-protector", category: "power-smart-home", brand: "APC", mpn: "PM5-GR", name: "APC Essential SurgeArrest 5-Outlet", short: "Surge-protected power strip with 1.8m cable.", price: 3499, promoPrice: 2799, stock: 60, tags: ["surge protector", "power"] },
  { slug: "tp-link-archer-c6", category: "power-smart-home", brand: "TP-Link", mpn: "Archer C6", name: "TP-Link Archer C6 AC1200 Wi-Fi Router", short: "Dual-band Wi-Fi with MU-MIMO and four external antennas.", price: 5999, stock: 25, tags: ["router", "wifi"] },
  { slug: "tp-link-deco-m4-3pack", category: "power-smart-home", brand: "TP-Link", mpn: "Deco M4(3-pack)", name: "TP-Link Deco M4 Mesh Wi-Fi (3-pack)", short: "Whole-home mesh Wi-Fi with seamless roaming.", price: 21999, stock: 8, tags: ["mesh", "wifi"] },
  { slug: "tp-link-tapo-l530e-bulb", category: "power-smart-home", brand: "TP-Link", mpn: "Tapo L530E", name: "TP-Link Tapo L530E Smart Bulb", short: "Multicolour Wi-Fi bulb with app and voice control.", price: 1999, stock: 70, tags: ["smart home", "lighting"] },
  { slug: "tp-link-tapo-p100-plug", category: "power-smart-home", brand: "TP-Link", mpn: "Tapo P100", name: "TP-Link Tapo P100 Mini Smart Plug", short: "Schedule and control any appliance from your phone.", price: 1799, stock: 65, tags: ["smart home", "power"] },
];

export const imageKeyFor = (slug: string) => `${slug}.jpg`;
