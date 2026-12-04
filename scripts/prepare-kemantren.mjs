import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Rebuild src/data/kemantren.geojson from the GADM-derived sub-district archive.
 *
 * Source: fahadh4ilyas/indonesia-geojson-archive (MIT), file Indonesia_subdistricts.geojson.
 * The archive is GADM level 3 (kecamatan) and is already generalized; we only filter
 * the 14 Kota Yogyakarta features, normalize names, and round coordinates to 5 decimals.
 * No @turf/simplify pass is needed: the 14 polygons contain 94 vertices in total.
 */

const SOURCE = {
  repo: 'https://github.com/fahadh4ilyas/indonesia-geojson-archive',
  file: 'Indonesia_subdistricts.geojson',
  license: 'MIT',
  licenseUrl:
    'https://github.com/fahadh4ilyas/indonesia-geojson-archive/blob/master/LICENSE',
  rawUrl:
    'https://raw.githubusercontent.com/fahadh4ilyas/indonesia-geojson-archive/master/Indonesia_subdistricts.geojson',
};

const EXPECTED_NAMES = [
  'Danurejan',
  'Gedongtengen',
  'Gondokusuman',
  'Gondomanan',
  'Jetis',
  'Kotagede',
  'Kraton',
  'Mantrijeron',
  'Mergangsan',
  'Ngampilan',
  'Pakualaman',
  'Tegalrejo',
  'Umbulharjo',
  'Wirobrajan',
];

const NAME_ALIASES = {
  'gedong tengen': 'Gedongtengen',
};

const OUTPUT = path.resolve('src', 'data', 'kemantren.geojson');

function roundRing(ring) {
  return ring.map(([lng, lat]) => [
    Number(lng.toFixed(5)),
    Number(lat.toFixed(5)),
  ]);
}

function cleanGeometry(geometry) {
  if (geometry.type === 'Polygon') {
    return { type: 'Polygon', coordinates: geometry.coordinates.map(roundRing) };
  }
  if (geometry.type === 'MultiPolygon') {
    return {
      type: 'MultiPolygon',
      coordinates: geometry.coordinates.map((polygon) => polygon.map(roundRing)),
    };
  }
  throw new Error(`Unsupported geometry type: ${geometry.type}`);
}

async function main() {
  const response = await fetch(SOURCE.rawUrl);
  if (!response.ok) {
    throw new Error(`Download failed: ${response.status} ${response.statusText}`);
  }
  const archive = await response.json();

  const features = archive.features
    .filter(
      (feature) =>
        String(feature.properties?.NAME_2 ?? '').trim().toLowerCase() ===
        'kota yogyakarta',
    )
    .map((feature) => {
      const rawName = String(feature.properties.NAME_3).trim();
      const name =
        NAME_ALIASES[rawName.toLowerCase()] ??
        EXPECTED_NAMES.find((expected) => expected.toLowerCase() === rawName.toLowerCase());

      if (!name) {
        throw new Error(`Unexpected kemantren name: ${rawName}`);
      }

      return {
        type: 'Feature',
        properties: {
          name,
          kode: feature.properties.CC_3,
          source: 'GADM level 3 via indonesia-geojson-archive',
        },
        geometry: cleanGeometry(feature.geometry),
      };
    })
    .sort(
      (a, b) =>
        EXPECTED_NAMES.indexOf(a.properties.name) -
        EXPECTED_NAMES.indexOf(b.properties.name),
    );

  if (features.length !== EXPECTED_NAMES.length) {
    throw new Error(`Expected ${EXPECTED_NAMES.length} features, got ${features.length}`);
  }

  const missing = EXPECTED_NAMES.filter(
    (name) => !features.some((feature) => feature.properties.name === name),
  );
  if (missing.length > 0) {
    throw new Error(`Missing kemantren: ${missing.join(', ')}`);
  }

  const output = {
    type: 'FeatureCollection',
    schematic: false,
    source: {
      repo: SOURCE.repo,
      file: SOURCE.file,
      license: SOURCE.license,
      licenseUrl: SOURCE.licenseUrl,
      note: 'GADM level 3 sub-district boundaries, already generalized; coordinates rounded to 5 decimals.',
    },
    features,
  };

  await fs.writeFile(OUTPUT, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  const stats = await fs.stat(OUTPUT);
  console.log(`Wrote ${OUTPUT} (${features.length} features, ${stats.size} bytes)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
