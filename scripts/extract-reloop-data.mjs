import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const htmlPath = path.join(rootDir, 'ReLoop_Cartagena_3D.html');
const outDir = path.join(rootDir, 'public', 'data');

const ORIGIN_LON = -75.552;
const ORIGIN_LAT = 10.409;
const METERS_PER_DEG_LAT = 110600;
const METERS_PER_DEG_LON = 111320 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

function round6(n) {
  return Math.round(n * 1e6) / 1e6;
}

function toLonLat(x, y) {
  return [
    round6(x / METERS_PER_DEG_LON + ORIGIN_LON),
    round6(y / METERS_PER_DEG_LAT + ORIGIN_LAT),
  ];
}

function flatToRing(flat, close = true) {
  const coords = [];
  for (let i = 0; i < flat.length; i += 2) {
    coords.push(toLonLat(flat[i], flat[i + 1]));
  }
  if (close && coords.length >= 3) {
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      coords.push([first[0], first[1]]);
    }
  }
  return coords;
}

if (!fs.existsSync(htmlPath)) {
  console.error(`ERROR: No se encontró ${htmlPath}`);
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, 'utf8');
const match = html.match(/id="reloop-cartagena-geodata">([\s\S]*?)<\/script>/);
if (!match) {
  console.error('ERROR: No se encontró el bloque #reloop-cartagena-geodata en ReLoop_Cartagena_3D.html');
  process.exit(1);
}

const raw = JSON.parse(match[1]);
fs.mkdirSync(outDir, { recursive: true });

// 1. Local metric dataset for Canvas 2D/pseudo-3D fallback without WebGL
fs.writeFileSync(
  path.join(outDir, 'cartagena-local.json'),
  JSON.stringify(raw),
  'utf8',
);

const mobileDataset = { ...raw, buildings: [], count: 0, known: 0 };
fs.writeFileSync(
  path.join(outDir, 'cartagena-mobile.json'),
  JSON.stringify(mobileDataset),
  'utf8',
);

// 2. Land polygons (coastline & bay)
const landGeojson = {
  type: 'FeatureCollection',
  features: raw.land.map(([outer, holes], idx) => {
    const rings = [flatToRing(outer, true)];
    for (const h of holes) {
      if (h && h.length >= 6) {
        rings.push(flatToRing(h, true));
      }
    }
    return {
      type: 'Feature',
      id: idx + 1,
      properties: { kind: 'land' },
      geometry: {
        type: 'Polygon',
        coordinates: rings,
      },
    };
  }),
};
fs.writeFileSync(
  path.join(outDir, 'cartagena-land.geojson'),
  JSON.stringify(landGeojson),
  'utf8',
);

// 3. Buildings (3,303 OSM footprints with height and heightKnown)
const buildingsGeojson = {
  type: 'FeatureCollection',
  features: raw.buildings.map(([height, known, flat], idx) => ({
    type: 'Feature',
    id: idx + 1,
    properties: {
      height: Number(height),
      heightKnown: known === 1,
    },
    geometry: {
      type: 'Polygon',
      coordinates: [flatToRing(flat, true)],
    },
  })),
};
fs.writeFileSync(
  path.join(outDir, 'cartagena-buildings.geojson'),
  JSON.stringify(buildingsGeojson),
  'utf8',
);

// 4. Roads (3 tiers)
const roadsGeojson = {
  type: 'FeatureCollection',
  features: raw.roads.map(([tier, flat], idx) => ({
    type: 'Feature',
    id: idx + 1,
    properties: { tier },
    geometry: {
      type: 'LineString',
      coordinates: flatToRing(flat, false),
    },
  })),
};
fs.writeFileSync(
  path.join(outDir, 'cartagena-roads.geojson'),
  JSON.stringify(roadsGeojson),
  'utf8',
);

// 5. Parks & Beaches (kind 0 = green park, kind 1 = sand/beach)
const parksGeojson = {
  type: 'FeatureCollection',
  features: raw.parks.map(([kind, flat], idx) => ({
    type: 'Feature',
    id: idx + 1,
    properties: {
      kind,
      category: kind === 1 ? 'playa' : 'parque',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [flatToRing(flat, true)],
    },
  })),
};
fs.writeFileSync(
  path.join(outDir, 'cartagena-parks.geojson'),
  JSON.stringify(parksGeojson),
  'utf8',
);

// 6. Inland water bodies & canals
const waterGeojson = {
  type: 'FeatureCollection',
  features: raw.water.map(([kind, flat], idx) => ({
    type: 'Feature',
    id: idx + 1,
    properties: {
      kind,
      category: 'canal',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [flatToRing(flat, true)],
    },
  })),
};
fs.writeFileSync(
  path.join(outDir, 'cartagena-water.geojson'),
  JSON.stringify(waterGeojson),
  'utf8',
);

// 7. Territorial Operational Zones (Reto 2: Playas, Canales, Zonas turísticas)
const zonesGeojson = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'bocagrande',
      properties: {
        id: 'bocagrande',
        name: 'Bocagrande',
        zoneCategory: 'playa',
        categoryLabel: 'Playas',
        description: 'Franja costera y corredor playero de alta afluencia con acumulación recurrente de botellas PET.',
        center: [-75.553918, 10.406583],
        camera: { center: [-75.553918, 10.406583], zoom: 15.4, pitch: 58, bearing: -32 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-75.5605, 10.4005],
          [-75.5515, 10.4005],
          [-75.5495, 10.4112],
          [-75.5578, 10.4112],
          [-75.5605, 10.4005],
        ]],
      },
    },
    {
      type: 'Feature',
      id: 'el-laguito',
      properties: {
        id: 'el-laguito',
        name: 'El Laguito',
        zoneCategory: 'playa',
        categoryLabel: 'Playas',
        description: 'Península costera y playas del extremo sur con alta concentración de envases turísticos.',
        center: [-75.561815, 10.398543],
        camera: { center: [-75.561815, 10.398543], zoom: 15.6, pitch: 58, bearing: -45 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-75.5665, 10.3935],
          [-75.5582, 10.3935],
          [-75.5582, 10.4018],
          [-75.5665, 10.4018],
          [-75.5665, 10.3935],
        ]],
      },
    },
    {
      type: 'Feature',
      id: 'castillogrande',
      properties: {
        id: 'castillogrande',
        name: 'Castillogrande',
        zoneCategory: 'playa',
        categoryLabel: 'Playas',
        description: 'Borde de playa hacia la Bahía de Cartagena y paseo peatonal costero.',
        center: [-75.5526, 10.394],
        camera: { center: [-75.5526, 10.394], zoom: 15.3, pitch: 55, bearing: -20 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-75.5582, 10.3902],
          [-75.5468, 10.3902],
          [-75.5468, 10.3985],
          [-75.5582, 10.3985],
          [-75.5582, 10.3902],
        ]],
      },
    },
    {
      type: 'Feature',
      id: 'canales-cartagena',
      properties: {
        id: 'canales-cartagena',
        name: 'Canales y Cuerpos Internos',
        zoneCategory: 'canal',
        categoryLabel: 'Canales',
        description: 'Canales pluviales, bordes de lagunas internas y desembocaduras hacia la bahía que requieren intercepción preventiva.',
        center: [-75.5425, 10.4158],
        camera: { center: [-75.5425, 10.4158], zoom: 15.0, pitch: 54, bearing: -18 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-75.5465, 10.4105],
          [-75.5372, 10.4105],
          [-75.5372, 10.4225],
          [-75.5465, 10.4225],
          [-75.5465, 10.4105],
        ]],
      },
    },
    {
      type: 'Feature',
      id: 'centro-historico',
      properties: {
        id: 'centro-historico',
        name: 'Centro Histórico',
        zoneCategory: 'zona_turistica',
        categoryLabel: 'Zonas turísticas',
        description: 'Ciudad Amurallada y plazas de alto flujo turístico con generación diaria de botellas PET recuperables.',
        center: [-75.550057, 10.422245],
        camera: { center: [-75.550057, 10.422245], zoom: 15.5, pitch: 58, bearing: -28 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-75.5555, 10.4195],
          [-75.5458, 10.4195],
          [-75.5458, 10.4285],
          [-75.5555, 10.4285],
          [-75.5555, 10.4195],
        ]],
      },
    },
    {
      type: 'Feature',
      id: 'chambacu',
      properties: {
        id: 'chambacu',
        name: 'Chambacú',
        zoneCategory: 'zona_turistica',
        categoryLabel: 'Zonas turísticas',
        description: 'Sector de Chambacú, Cartagena.',
        center: [-75.5401, 10.4266],
        camera: { center: [-75.5401, 10.4266], zoom: 15.5, pitch: 55, bearing: -20 },
      },
      geometry: { type: 'Point', coordinates: [-75.5401, 10.4266] },
    },
    {
      type: 'Feature',
      id: 'getsemani',
      properties: {
        id: 'getsemani',
        name: 'Getsemaní',
        zoneCategory: 'zona_turistica',
        categoryLabel: 'Zonas turísticas',
        description: 'Corredor cultural, comercial y turístico con oportunidades de recolección organizada.',
        center: [-75.546, 10.4206],
        camera: { center: [-75.546, 10.4206], zoom: 15.6, pitch: 58, bearing: -22 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-75.5495, 10.4165],
          [-75.5422, 10.4165],
          [-75.5422, 10.4235],
          [-75.5495, 10.4235],
          [-75.5495, 10.4165],
        ]],
      },
    },
  ],
};
fs.writeFileSync(
  path.join(outDir, 'cartagena-zones.geojson'),
  JSON.stringify(zonesGeojson),
  'utf8',
);

// 8. OSM Attribution metadata (intact)
const attribution = {
  text: '© OpenStreetMap contributors · alturas estimadas cuando faltan datos',
  license: 'ODbL',
  url: 'https://www.openstreetmap.org/copyright',
  sourceFile: 'ReLoop_Cartagena_3D.html',
  origin: { lon: ORIGIN_LON, lat: ORIGIN_LAT },
  buildingCount: raw.count ?? raw.buildings.length,
  knownHeightCount: raw.known ?? raw.buildings.filter((b) => b[1] === 1).length,
};
fs.writeFileSync(
  path.join(outDir, 'attribution.json'),
  JSON.stringify(attribution, null, 2),
  'utf8',
);

console.log(
  `Extracción completada en public/data/: ${buildingsGeojson.features.length} edificios (${attribution.knownHeightCount} alturas conocidas), ${roadsGeojson.features.length} vías, ${parksGeojson.features.length} parques/playas, ${waterGeojson.features.length} cuerpos de agua, ${zonesGeojson.features.length} zonas operativas.`,
);
