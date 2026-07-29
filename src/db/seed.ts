import "dotenv/config";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const client = postgres(url, { max: 1 });
const db = drizzle(client, { schema });

const categories = [
  { id: "cat-excavators", slug: "bageri", name: "Bageri", imageUrl: "/images/categories/excavator.png", sortOrder: 1 },
  { id: "cat-skid-steers", slug: "utovarivaci", name: "Utovarivači", imageUrl: "/images/categories/skid-steer.png", sortOrder: 2 },
  { id: "cat-forklifts", slug: "vilicari", name: "Viličari", imageUrl: "/images/categories/forklift.png", sortOrder: 3 },
  { id: "cat-backhoe", slug: "rovokopaci", name: "Rovokopači", imageUrl: "/images/categories/backhoe-loader.png", sortOrder: 4 },
  { id: "cat-mixers", slug: "mjesalice", name: "Mješalice za beton", imageUrl: "/images/categories/concrete-mixer.png", sortOrder: 5 },
  { id: "cat-generators", slug: "agregati", name: "Agregati", imageUrl: "/images/categories/generator.png", sortOrder: 6 },
];

async function main() {
  await db.insert(schema.equipmentCategories).values(categories).onConflictDoNothing();

  await db
    .insert(schema.user)
    .values([
      {
        id: "user-demo-provider",
        name: "Cirijevi bageri d.o.o.",
        email: "provider@rentbuild.local",
        emailVerified: true,
        role: "provider" as const,
      },
      {
        id: "user-demo-customer",
        name: "Ivan Horvat",
        email: "kupac@rentbuild.local",
        emailVerified: true,
        role: "customer" as const,
        phone: "+385 91 111 2222",
        address: "Ilica 1, Zagreb",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(schema.providers)
    .values({
      id: "prov-cirijevi",
      userId: "user-demo-provider",
      companyName: "Cirijevi bageri d.o.o.",
      oib: "12345678901",
      description:
        "Obiteljski najam građevinskih strojeva. Rekli su da je gotovo, ali strojevi su ostali rođaci.",
      pickupAddress: "Jankomirska 33, Zagreb",
    })
    .onConflictDoNothing();

  const base = { providerId: "prov-cirijevi", currency: "EUR" };
  const items = [
    {
      ...base,
      id: "eq-mini-bager",
      categoryId: "cat-excavators",
      name: "Mini bager JCB 8018",
      slug: "mini-bager-jcb-8018",
      description:
        "Kompaktni mini bager od 1.8 t za radove u skučenim prostorima. Dubina kopanja 2.8 m.",
      pricingUnit: "day" as const,
      priceCents: 4500,
      depositCents: 20000,
      locationName: "Zagreb, Jankomir",
      address: "Jankomirska 33, Zagreb",
      latitude: 45.7967,
      longitude: 15.8886,
    },
    {
      ...base,
      id: "eq-bager-cat320",
      categoryId: "cat-excavators",
      name: "Bager CAT 320",
      slug: "bager-cat-320",
      description: "Gusjeničar od 20 t za zemljane radove većeg opsega.",
      pricingUnit: "day" as const,
      priceCents: 18000,
      depositCents: 50000,
      locationName: "Sesvete",
      address: "Industrijska cesta 7, Sesvete",
      latitude: 45.8319,
      longitude: 16.1156,
    },
    {
      ...base,
      id: "eq-vilicar-diesel",
      categoryId: "cat-forklifts",
      name: "Viličar diesel 2.5 t",
      slug: "vilicar-diesel-2-5t",
      description: "Terenski viličar nosivosti 2.5 t, visina dizanja 4.5 m.",
      pricingUnit: "hour" as const,
      priceCents: 1800,
      depositCents: 10000,
      locationName: "Velika Gorica",
      address: "Zagrebačka 100, Velika Gorica",
      latitude: 45.7125,
      longitude: 16.0756,
    },
    {
      ...base,
      id: "eq-vilicar-elektro",
      categoryId: "cat-forklifts",
      name: "Viličar električni 1.6 t",
      slug: "vilicar-elektricni-1-6t",
      description: "Električni viličar za rad u zatvorenom, nosivost 1.6 t.",
      pricingUnit: "hour" as const,
      priceCents: 1500,
      depositCents: 0,
      locationName: "Velika Gorica",
      address: "Zagrebačka 100, Velika Gorica",
      latitude: 45.7125,
      longitude: 16.0756,
    },
    {
      ...base,
      id: "eq-bobcat-s70",
      categoryId: "cat-skid-steers",
      name: "Bobcat S70",
      slug: "bobcat-s70",
      description: "Mali skid steer utovarivač, prolazi kroz vrata širine 90 cm.",
      pricingUnit: "day" as const,
      priceCents: 3500,
      depositCents: 15000,
      locationName: "Zaprešić",
      address: "Trg žrtava fašizma 5, Zaprešić",
      latitude: 45.8561,
      longitude: 15.8078,
    },
    {
      ...base,
      id: "eq-mjesalica-180",
      categoryId: "cat-mixers",
      name: "Mješalica za beton 180 l",
      slug: "mjesalica-za-beton-180l",
      description: "Mješalica 180 l, 230 V, za manje betonske radove.",
      pricingUnit: "day" as const,
      priceCents: 1200,
      depositCents: 0,
      locationName: "Zagreb, Dubrava",
      address: "Avenija Dubrava 200, Zagreb",
      latitude: 45.832,
      longitude: 16.058,
    },
    {
      ...base,
      id: "eq-rovokopac-3cx",
      categoryId: "cat-backhoe",
      name: "Rovokopač JCB 3CX",
      slug: "rovokopac-jcb-3cx",
      description: "Kombinirka s prednjom utovarnom i stražnjom dubinskom žlicom.",
      pricingUnit: "day" as const,
      priceCents: 6000,
      depositCents: 30000,
      locationName: "Zagreb, Jankomir",
      address: "Jankomirska 33, Zagreb",
      latitude: 45.7967,
      longitude: 15.8886,
    },
    {
      ...base,
      id: "eq-agregat-8kw",
      categoryId: "cat-generators",
      name: "Agregat 8 kW",
      slug: "agregat-8-kw",
      description: "Diesel agregat 8 kW s AVR regulacijom, 230/400 V.",
      pricingUnit: "day" as const,
      priceCents: 2200,
      depositCents: 0,
      locationName: "Sesvete",
      address: "Industrijska cesta 7, Sesvete",
      latitude: 45.8319,
      longitude: 16.1156,
    },
  ];
  await db.insert(schema.equipment).values(items).onConflictDoNothing();

  const catImage = Object.fromEntries(categories.map((c) => [c.id, c.imageUrl]));
  await db
    .insert(schema.equipmentImages)
    .values(
      items.map((i) => ({
        id: `img-${i.id}`,
        equipmentId: i.id,
        url: catImage[i.categoryId],
        altText: i.name,
        sortOrder: 0,
      })),
    )
    .onConflictDoNothing();

  const counts = await client`select
    (select count(*)::int from equipment_categories) as categories,
    (select count(*)::int from equipment) as equipment,
    (select count(*)::int from "user") as users`;
  console.log("Seed done:", counts[0]);
}

main()
  .then(async () => {
    await client.end();
    process.exit(0);
  })
  .catch(async (e) => {
    console.error(e);
    await client.end();
    process.exit(1);
  });
