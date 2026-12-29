# f96 provinces check
Done 2026-12-29. No changes to cities_tr.json (supabase/functions/_shared/cities_tr.json).
Source: OpenStreetMap, Overpass API, admin_centre node of each admin_level=4 relation in TR. ODbL. Read 29 Dec 2026 (OSM base 15:44Z).
Result: all 81 within 1.9 km (max Mersin 1.9, Muş 1.9, Afyon 1.7, Adana 1.6, Ankara 1.5, Antalya 1.5; rest < 1.5). Elazığ 0.6, Hakkari 0.3 (OSM spells Elâzığ/Hakkâri).
Cache by coordinates: none found (weather rows keyed by province in 0009_reference.sql).
Test: supabase/tests/cities.test.ts already checks 81 names in plate order, bbox, unique. Passes.
Checklist line ticked.
