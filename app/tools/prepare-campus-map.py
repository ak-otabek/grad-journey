import json
import math
import re
import sys
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET

osm_path, footprints_path, output_path = map(Path, sys.argv[1:])
root = ET.parse(osm_path).getroot()
coordinates = {
    node.get("id"): (
        round((float(node.get("lon")) - 50.151721) * 99751, 1),
        round((26.307641 - float(node.get("lat"))) * 110797, 1),
    ) for node in root.iter("node")
}
original_buildings = set(map(int, re.findall(r"\[(\d{5,}),", footprints_path.read_text(encoding="utf-8"))))
streets, surfaces, buildings, tree_rows = [], [], [], []
road_widths = {
    "motorway": 9.8, "motorway_link": 5.6,
    "primary": 9.0, "primary_link": 5.5, "secondary": 8.4, "secondary_link": 5.3,
    "tertiary": 7.8, "tertiary_link": 5, "residential": 5.6, "unclassified": 5.5,
    "service": 4.3, "pedestrian": 3, "footway": 1.7, "path": 1.3, "steps": 1.6,
}
for way in root.iter("way"):
    tags = {tag.get("k"): tag.get("v") for tag in way.findall("tag")}
    way_id = int(way.get("id"))
    refs = [node.get("ref") for node in way.findall("nd")]
    if any(ref not in coordinates for ref in refs):
        continue
    points = [coordinates[ref] for ref in refs]
    if len(points) < 2:
        continue
    center = [sum(point[axis] for point in points) / len(points) for axis in (0, 1)]
    distance = math.hypot(*center)
    road = tags.get("highway")
    if road in road_widths and tags.get("tunnel") != "yes" and tags.get("indoor") != "yes":
        kind = "walk" if road in {"footway", "path", "pedestrian", "steps"} else "road"
        width = 3.3 if tags.get("service") == "parking_aisle" else road_widths[road]
        if road != "steps":
            streets.append([way_id, kind, width, points])
    if tags.get("natural") == "tree_row" and distance < 780:
        tree_rows.append([way_id, points])
    if len(points) < 4 or refs[0] != refs[-1]:
        continue
    ring = points[:-1]
    sport = tags.get("sport")
    kind = None
    if tags.get("amenity") == "parking" and tags.get("parking") in {None, "surface", "street_side"}:
        kind = "parking"
    if tags.get("natural") in {"grassland", "wood"} or tags.get("landuse") in {"grass", "meadow"} or tags.get("leisure") in {"garden", "park"}:
        kind = "planted"
    if tags.get("leisure") == "pitch":
        kind = "field" if sport in {"soccer", "football", "rugby", "multi"} else "court"
    if kind:
        surfaces.append([way_id, kind, ring])
    if "building" in tags and tags["building"] != "no" and way_id not in original_buildings and 250 < distance < 1550:
        area = abs(sum(x * ring[i - 1][1] - z * ring[i - 1][0] for i, (x, z) in enumerate(ring))) / 2
        if area >= 40:
            try:
                height = min(30, max(3, float(tags.get("height") or float(tags.get("building:levels", 0)) * 3.4 or (4 + way_id % 5))))
            except ValueError:
                height = 5
            buildings.append((distance, [way_id, height, ring]))
buildings.sort(key=lambda item: item[0])
data = {"streets": streets, "surfaces": surfaces, "buildings": [part for _, part in buildings[:410]], "treeRows": tree_rows}
output_path.write_text(
    "// OpenStreetMap contributors (ODbL). Points are local east/south metres. See CAMPUS-SOURCES.md.\n"
    + "".join(f"export const {key} = [\n"
              + "".join("  " + json.dumps(row, separators=(",",":")) + ",\n" for row in rows)
              + "];\n" for key, rows in data.items()),
    encoding="utf-8",
)
print({key: len(rows) for key, rows in data.items()})
print(Counter(row[1] for row in surfaces))
