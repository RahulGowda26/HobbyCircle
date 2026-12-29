// scripts/test-map-styles.mjs
// Automated verification test suite for HobbyCircle Map Styles
// Tests registry definitions, style JSON specifications, HTTP tile accessibility, and fallbacks.

import https from 'node:https';

console.log('──────────────────────────────────────────────────────────');
console.log('🧪 HobbyCircle — Map Styles Verification Suite');
console.log('──────────────────────────────────────────────────────────');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    process.exitCode = 1;
  }
}

function checkUrl(url) {
  return new Promise((resolve) => {
    const formattedUrl = url.replace('{z}', '12').replace('{x}', '1841').replace('{y}', '2360');
    https
      .get(formattedUrl, { timeout: 8000 }, (res) => {
        resolve({ statusCode: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 400 });
      })
      .on('error', (err) => {
        resolve({ statusCode: null, error: err.message, ok: false });
      });
  });
}

async function runTests() {
  console.log('\n[1] Verifying Map Style Registry Definitions...');

  const {
    MAP_STYLE_REGISTRY,
    DEFAULT_MAP_STYLE_ID,
    OUTDOOR_MAPLIBRE_STYLE_SPEC,
    SATELLITE_HYBRID_MAPLIBRE_STYLE_SPEC,
  } = await import('../src/services/map-style-registry.service.ts');

  assert(DEFAULT_MAP_STYLE_ID === 'dark_streets', 'Default map style is dark_streets');

  const styleKeys = Object.keys(MAP_STYLE_REGISTRY);
  assert(styleKeys.length === 4, `4 map styles registered (found: ${styleKeys.length})`);
  assert(styleKeys.includes('dark_streets'), 'Dark Streets style exists');
  assert(styleKeys.includes('light_streets'), 'Light Streets style exists');
  assert(styleKeys.includes('outdoor'), 'Outdoor style exists');
  assert(styleKeys.includes('satellite'), 'Satellite style exists');

  console.log('\n[2] Verifying Style Specs & Contrast Colors...');
  for (const [id, def] of Object.entries(MAP_STYLE_REGISTRY)) {
    assert(def.id === id, `Style ${id} has matching ID property`);
    assert(def.name && def.name.length > 0, `Style ${id} has display name: "${def.name}"`);
    assert(def.description && def.description.length > 15, `Style ${id} has descriptive summary`);
    assert(def.attribution && def.attribution.length > 5, `Style ${id} has legal attribution`);
    assert(typeof def.routeColor === 'string' && def.routeColor.startsWith('#'), `Style ${id} has routeColor: ${def.routeColor}`);
    assert(typeof def.casingColor === 'string' && def.casingColor.startsWith('#'), `Style ${id} has casingColor: ${def.casingColor}`);
    assert(def.previewTheme && typeof def.previewTheme === 'object', `Style ${id} has visual thumbnail previewTheme`);
  }

  console.log('\n[3] Verifying MapLibre v8 Raster Specifications...');
  // Outdoor
  assert(OUTDOOR_MAPLIBRE_STYLE_SPEC.version === 8, 'Outdoor style spec is MapLibre v8');
  assert(OUTDOOR_MAPLIBRE_STYLE_SPEC.sources['opentopomap-raster'].type === 'raster', 'Outdoor source is raster');
  assert(OUTDOOR_MAPLIBRE_STYLE_SPEC.layers.length > 0, 'Outdoor has raster layer');

  // Satellite
  assert(SATELLITE_HYBRID_MAPLIBRE_STYLE_SPEC.version === 8, 'Satellite style spec is MapLibre v8');
  assert(SATELLITE_HYBRID_MAPLIBRE_STYLE_SPEC.sources['esri-satellite-imagery'].type === 'raster', 'Satellite imagery source is raster');
  assert(SATELLITE_HYBRID_MAPLIBRE_STYLE_SPEC.sources['esri-reference-labels'].type === 'raster', 'Satellite hybrid labels source is raster');
  assert(SATELLITE_HYBRID_MAPLIBRE_STYLE_SPEC.layers.length === 2, 'Satellite has both imagery and reference label layers');

  console.log('\n[4] Verifying Real HTTP Reachability of Tile Providers...');
  const endpoints = [
    { name: 'OpenFreeMap Dark Style Spec', url: 'https://tiles.openfreemap.org/styles/dark' },
    { name: 'OpenFreeMap Liberty Style Spec', url: 'https://tiles.openfreemap.org/styles/liberty' },
    { name: 'OpenTopoMap Raster Tiles', url: 'https://a.tile.opentopomap.org/12/2930/1908.png' },
    { name: 'Esri World Imagery Raster Tiles', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/12/1841/2360' },
    { name: 'Esri Reference Labels Tiles', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/12/1841/2360' },
  ];

  for (const ep of endpoints) {
    const res = await checkUrl(ep.url);
    assert(res.ok, `${ep.name} returns HTTP ${res.statusCode}`);
  }

  console.log('\n[5] Verifying Service Persistence, Event Subscription & Fallbacks...');
  const { mapStyleRegistry } = await import('../src/services/map-style-registry.service.ts');

  // Initial state check
  const initialId = mapStyleRegistry.getCurrentStyleId();
  assert(initialId === 'dark_streets', 'Initial current style is dark_streets');

  // Subscription listener test
  let notifiedStyleId = null;
  const unsubscribe = mapStyleRegistry.subscribe((id) => {
    notifiedStyleId = id;
  });

  await mapStyleRegistry.setPreferredStyle('satellite');
  assert(mapStyleRegistry.getCurrentStyleId() === 'satellite', 'Current style switched to satellite');
  assert(notifiedStyleId === 'satellite', 'Style change listener notified with satellite');

  const savedId = await mapStyleRegistry.getSavedStyleId();
  assert(savedId === 'satellite', 'Saved style ID is persisted as satellite');

  // Fallback test
  const fallbackDef = mapStyleRegistry.getStyleDefinition('invalid_style_id_xyz');
  assert(fallbackDef.id === 'dark_streets', 'Unknown style ID gracefully falls back to dark_streets');

  // Revert back to default
  await mapStyleRegistry.setPreferredStyle('dark_streets');
  assert(mapStyleRegistry.getCurrentStyleId() === 'dark_streets', 'Reverted back to dark_streets');
  unsubscribe();

  console.log('\n──────────────────────────────────────────────────────────');
  console.log(`Results: ${passedTests}/${totalTests} tests passed`);
  console.log('──────────────────────────────────────────────────────────');

  if (passedTests === totalTests) {
    console.log('🎉 ALL MAP STYLE TESTS PASSED!\n');
  } else {
    console.error('💥 Some tests failed.\n');
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Unexpected error running tests:', err);
  process.exit(1);
});
