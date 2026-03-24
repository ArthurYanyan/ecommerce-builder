/**
 * EXAMPLE Seed Script — Adapt to Your Store
 *
 * This is a SAMPLE seed script using outdoor apparel products as an example.
 * When building for a different business, replace the categories, products,
 * and metadata fields with the user's actual product data.
 *
 * The script structure (categories → products → variant matrix) is reusable
 * for any product type.
 *
 * Original example: outdoor apparel store "Summit Outfitters"
 * Run with: npx ts-node scripts/seed-sample-data.ts
 *
 * Prerequisites:
 * - Medusa backend running on MEDUSA_BACKEND_URL
 * - Admin API key set in MEDUSA_API_KEY
 */

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";
const API_KEY = process.env.MEDUSA_API_KEY || "";

// ─── Product Categories ─────────────────────────────────────────────
const categories = [
  { name: "Ski & Snowboard", handle: "ski-snowboard", description: "Gear for the slopes — jackets, pants, base layers, and accessories for skiing and snowboarding." },
  { name: "Hiking & Trekking", handle: "hiking-trekking", description: "Trail-ready apparel and gear for day hikes to multi-day treks." },
  { name: "Climbing", handle: "climbing", description: "Technical climbing apparel — softshells, harnesses, and accessories for rock and ice." },
  { name: "Trail Running", handle: "trail-running", description: "Lightweight, breathable gear for trail and ultra running." },
  { name: "Camping", handle: "camping", description: "Insulated jackets, sleeping bags, and essentials for backcountry camping." },
];

// ─── Size Options ───────────────────────────────────────────────────
const sizes = ["XS", "S", "M", "L", "XL", "XXL"];

// ─── Sample Products ────────────────────────────────────────────────
// Each product includes metadata relevant to outdoor gear filtering.
const products = [
  {
    title: "Alpine Pro Gore-Tex Ski Jacket",
    handle: "alpine-pro-goretex-ski-jacket",
    description: "Engineered for harsh mountain conditions. 3-layer Gore-Tex shell with fully sealed seams, helmet-compatible hood, and powder skirt. Pit zips for ventilation during high-output skiing.",
    category: "ski-snowboard",
    price_usd: 44900, // $449.00 in cents
    colors: ["Midnight Blue", "Crimson Red", "Forest Green"],
    material: "Gore-Tex 3L",
    activity_type: "skiing",
    weather_rating: "extreme_cold",
    waterproof_rating: "28,000mm",
    breathability_rating: "25,000g/m²",
    weight_grams: 620,
    gender: "unisex",
    tags: ["gore-tex", "ski jacket", "waterproof", "breathable"],
  },
  {
    title: "Summit Ridge Insulated Ski Pants",
    handle: "summit-ridge-insulated-ski-pants",
    description: "60g PrimaLoft insulation with 2-layer waterproof/breathable shell. Articulated knees, reinforced cuffs, and integrated gaiters keep snow out.",
    category: "ski-snowboard",
    price_usd: 27900,
    colors: ["Black", "Slate Gray"],
    material: "Nylon with PrimaLoft",
    activity_type: "skiing",
    weather_rating: "extreme_cold",
    waterproof_rating: "20,000mm",
    breathability_rating: "15,000g/m²",
    weight_grams: 780,
    gender: "unisex",
    tags: ["ski pants", "insulated", "waterproof"],
  },
  {
    title: "Merino 250 Base Layer Top",
    handle: "merino-250-base-layer-top",
    description: "Heavyweight 250g/m² merino wool base layer. Naturally odor-resistant, moisture-wicking, and temperature-regulating. Flatlock seams prevent chafing on long ski days.",
    category: "ski-snowboard",
    price_usd: 11900,
    colors: ["Black", "Navy", "Charcoal"],
    material: "100% Merino Wool",
    activity_type: "skiing",
    weather_rating: "cold",
    waterproof_rating: "N/A",
    breathability_rating: "High",
    weight_grams: 240,
    gender: "unisex",
    tags: ["base layer", "merino", "wool"],
  },
  {
    title: "Trailblazer Waterproof Hiking Shell",
    handle: "trailblazer-waterproof-hiking-shell",
    description: "Lightweight 2.5-layer waterproof shell that packs into its own pocket. Adjustable hood, sealed seams, and DWR finish. Your go-to rain protection on the trail.",
    category: "hiking-trekking",
    price_usd: 19900,
    colors: ["Storm Blue", "Olive Green", "Sunset Orange"],
    material: "Nylon 2.5L",
    activity_type: "hiking",
    weather_rating: "mild",
    waterproof_rating: "15,000mm",
    breathability_rating: "12,000g/m²",
    weight_grams: 310,
    gender: "unisex",
    tags: ["rain shell", "hiking", "packable", "lightweight"],
  },
  {
    title: "Ridgeline Softshell Hiking Pants",
    handle: "ridgeline-softshell-hiking-pants",
    description: "4-way stretch softshell pants with DWR coating. Gusseted crotch for mobility, zippered thigh vents, and articulated knees. Built for long days on rugged terrain.",
    category: "hiking-trekking",
    price_usd: 13900,
    colors: ["Granite", "Bark Brown", "Black"],
    material: "Polyester/Spandex Softshell",
    activity_type: "hiking",
    weather_rating: "mild",
    waterproof_rating: "DWR treated",
    breathability_rating: "High",
    weight_grams: 420,
    gender: "men",
    tags: ["hiking pants", "softshell", "stretch"],
  },
  {
    title: "Women's Cascade Fleece Jacket",
    handle: "womens-cascade-fleece-jacket",
    description: "Midweight 200-weight fleece with a relaxed fit. Zippered hand pockets, elastic cuffs, and a hem drawcord. Perfect as a mid-layer or standalone on cool mornings.",
    category: "hiking-trekking",
    price_usd: 9900,
    colors: ["Dusty Rose", "Teal", "Heather Gray"],
    material: "Recycled Polyester Fleece",
    activity_type: "hiking",
    weather_rating: "mild",
    waterproof_rating: "N/A",
    breathability_rating: "High",
    weight_grams: 320,
    gender: "women",
    tags: ["fleece", "midlayer", "women"],
  },
  {
    title: "Crag Master Softshell Climbing Jacket",
    handle: "crag-master-softshell-climbing-jacket",
    description: "Wind-resistant softshell with stretch panels under the arms for unrestricted movement. Harness-compatible hem, helmet-compatible hood, and reinforced shoulders for pack wear.",
    category: "climbing",
    price_usd: 22900,
    colors: ["Obsidian", "Alpine Blue", "Burnt Orange"],
    material: "Softshell with Schoeller Stretch",
    activity_type: "climbing",
    weather_rating: "mild",
    waterproof_rating: "DWR treated",
    breathability_rating: "Very High",
    weight_grams: 440,
    gender: "unisex",
    tags: ["climbing jacket", "softshell", "stretch"],
  },
  {
    title: "Boulder Pro Climbing Harness",
    handle: "boulder-pro-climbing-harness",
    description: "Lightweight sport climbing harness with pre-threaded Speed Adjust buckle on the waistbelt. 4 gear loops, haul loop, and quick-drying padding for all-day comfort.",
    category: "climbing",
    price_usd: 7900,
    colors: ["Black/Yellow", "Gray/Red"],
    material: "Nylon Webbing + EVA Foam",
    activity_type: "climbing",
    weather_rating: "N/A",
    waterproof_rating: "N/A",
    breathability_rating: "N/A",
    weight_grams: 350,
    gender: "unisex",
    tags: ["harness", "climbing", "sport climbing"],
  },
  {
    title: "Windstreak Trail Running Jacket",
    handle: "windstreak-trail-running-jacket",
    description: "Ultra-light wind shell weighing just 95g. Stuffs into its own chest pocket. Reflective details for visibility and perforated underarm panels for breathability at speed.",
    category: "trail-running",
    price_usd: 12900,
    colors: ["Neon Yellow", "Electric Blue", "Black"],
    material: "Ripstop Nylon",
    activity_type: "running",
    weather_rating: "warm",
    waterproof_rating: "DWR treated",
    breathability_rating: "Very High",
    weight_grams: 95,
    gender: "unisex",
    tags: ["windbreaker", "running", "ultralight", "packable"],
  },
  {
    title: "Tempo 7\" Trail Running Shorts",
    handle: "tempo-7-trail-running-shorts",
    description: "Stretch-woven running shorts with built-in brief liner. Two zippered pockets, one drop-in pocket, and a key clip. Reflective logo for low-light visibility.",
    category: "trail-running",
    price_usd: 6900,
    colors: ["Black", "Navy", "Forest Green"],
    material: "Polyester/Elastane",
    activity_type: "running",
    weather_rating: "warm",
    waterproof_rating: "N/A",
    breathability_rating: "Very High",
    weight_grams: 145,
    gender: "men",
    tags: ["running shorts", "trail", "lightweight"],
  },
  {
    title: "Expedition 800-Fill Down Jacket",
    handle: "expedition-800-fill-down-jacket",
    description: "Premium 800-fill-power RDS-certified goose down with DWR-treated shell. Insulated hand-warmer pockets, adjustable hood, and internal stuff sack. Warmth-to-weight champion.",
    category: "camping",
    price_usd: 34900,
    colors: ["Deep Teal", "Midnight Black", "Burnt Sienna"],
    material: "800-Fill Goose Down / Nylon Shell",
    activity_type: "camping",
    weather_rating: "extreme_cold",
    waterproof_rating: "DWR treated",
    breathability_rating: "Moderate",
    weight_grams: 380,
    gender: "unisex",
    tags: ["down jacket", "insulated", "camping", "packable"],
  },
  {
    title: "Basecamp 20°F Sleeping Bag",
    handle: "basecamp-20f-sleeping-bag",
    description: "Mummy-style sleeping bag rated to 20°F (-7°C). 650-fill duck down with synthetic toe box. Full-length draft tube, contoured hood, and trapezoidal foot box for comfort.",
    category: "camping",
    price_usd: 24900,
    colors: ["Blue/Gray", "Green/Gray"],
    material: "650-Fill Duck Down / Nylon Shell",
    activity_type: "camping",
    weather_rating: "cold",
    waterproof_rating: "DWR treated shell",
    breathability_rating: "Moderate",
    weight_grams: 1200,
    gender: "unisex",
    tags: ["sleeping bag", "down", "camping", "3-season"],
  },
  {
    title: "Women's Peak Performance Ski Jacket",
    handle: "womens-peak-performance-ski-jacket",
    description: "Tailored women's fit with 100g synthetic insulation and waterproof 2-layer shell. Removable powder skirt, internal goggle pocket, and media-compatible chest pocket.",
    category: "ski-snowboard",
    price_usd: 37900,
    colors: ["Arctic White", "Berry Purple", "Powder Pink"],
    material: "Polyester 2L with Synthetic Insulation",
    activity_type: "skiing",
    weather_rating: "extreme_cold",
    waterproof_rating: "20,000mm",
    breathability_rating: "15,000g/m²",
    weight_grams: 720,
    gender: "women",
    tags: ["ski jacket", "women", "insulated", "waterproof"],
  },
  {
    title: "Approach GTX Hiking Boot",
    handle: "approach-gtx-hiking-boot",
    description: "Waterproof Gore-Tex lined hiking boot with Vibram Megagrip outsole. EVA midsole for cushioning, TPU shank for stability on rocky terrain. Ideal for moderate to heavy loads.",
    category: "hiking-trekking",
    price_usd: 21900,
    colors: ["Brown/Tan", "Gray/Blue", "Black"],
    material: "Nubuck Leather / Gore-Tex",
    activity_type: "hiking",
    weather_rating: "mild",
    waterproof_rating: "Gore-Tex Lined",
    breathability_rating: "Moderate",
    weight_grams: 680,
    gender: "unisex",
    tags: ["hiking boot", "gore-tex", "waterproof", "vibram"],
  },
  {
    title: "Ultralight 2P Backpacking Tent",
    handle: "ultralight-2p-backpacking-tent",
    description: "Double-wall, freestanding 2-person tent weighing just 1.5kg. Silnylon fly with 3000mm HH, mesh inner for ventilation, two vestibules for gear storage. Packs down small.",
    category: "camping",
    price_usd: 39900,
    colors: ["Sage Green", "Gray"],
    material: "Silnylon / Mesh / DAC Poles",
    activity_type: "camping",
    weather_rating: "mild",
    waterproof_rating: "3,000mm",
    breathability_rating: "High (mesh inner)",
    weight_grams: 1500,
    gender: "unisex",
    tags: ["tent", "backpacking", "ultralight", "2-person"],
  },
];

// ─── Helpers ────────────────────────────────────────────────────────

/** Convert USD cents to CAD cents (approximate 1.35x rate) */
function usdToCad(usdCents: number): number {
  return Math.round(usdCents * 1.35);
}

/** Create a URL-safe handle from a color name */
function colorToHandle(color: string): string {
  return color.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+$/, "");
}

// ─── Main Seed Function ─────────────────────────────────────────────

async function seed() {
  console.log("🌱 Starting seed for example store...\n");

  // Step 1: Create categories
  console.log("📂 Creating product categories...");
  for (const cat of categories) {
    console.log(`  → ${cat.name}`);
    // POST /admin/product-categories with { name, handle, description }
  }

  // Step 2: Create products with variants
  console.log("\n📦 Creating products...");
  for (const product of products) {
    console.log(`  → ${product.title} (${product.colors.length} colors × ${sizes.length} sizes = ${product.colors.length * sizes.length} variants)`);

    // Build variant matrix: every size × color combination
    const variants = [];
    for (const color of product.colors) {
      for (const size of sizes) {
        variants.push({
          title: `${size} / ${color}`,
          options: { size, color },
          prices: [
            { amount: product.price_usd, currency_code: "usd" },
            { amount: usdToCad(product.price_usd), currency_code: "cad" },
          ],
          inventory_quantity: Math.floor(Math.random() * 50) + 10, // 10-59 units
          manage_inventory: true,
        });
      }
    }

    // POST /admin/products with full product data + variants
    // Include metadata for filtering:
    const metadata = {
      activity_type: product.activity_type,
      weather_rating: product.weather_rating,
      waterproof_rating: product.waterproof_rating,
      breathability_rating: product.breathability_rating,
      weight_grams: product.weight_grams,
      gender: product.gender,
      material: product.material,
    };

    console.log(`    Metadata: ${JSON.stringify(metadata)}`);
    console.log(`    Price: $${(product.price_usd / 100).toFixed(2)} USD / $${(usdToCad(product.price_usd) / 100).toFixed(2)} CAD`);
  }

  // Step 3: Summary
  const totalVariants = products.reduce(
    (sum, p) => sum + p.colors.length * sizes.length,
    0
  );
  console.log(`\n✅ Seed complete!`);
  console.log(`   ${categories.length} categories`);
  console.log(`   ${products.length} products`);
  console.log(`   ${totalVariants} total variants`);
  console.log(`\n💡 Adapt this script to call your Medusa Admin API.`);
  console.log(`   See Module 2 reference for API endpoint details.`);
}

seed().catch(console.error);
