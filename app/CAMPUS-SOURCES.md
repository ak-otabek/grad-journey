# Dhahran campus imagery and geometry

The scene uses an offline EOxCloudless satellite image beneath OpenStreetMap building footprints, roads, surface parking, paths, and sports and landscaped areas. The stadium, East Gate 3 and ceremony configuration follow the organizer material. The official campus map confirms building identities and campus context.

## Imagery

EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017). The 2016 release is distributed under CC BY 4.0. The preview displays this credit wherever it shows the imagery. The app adjusts the ground color and adds procedural surface grain for close views. [Provider license](https://cloudless.eox.at/license-non-commercial) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

| Asset | Projection and coverage |
| --- | --- |
| `assets/dhahran-sentinel.jpg` | EPSG:4326. West 50.087°, south 26.248°, east 50.215°, north 26.368°. 1,536 × 1,536 pixels. |
| `assets/dhahran-region.jpg` | EPSG:4326 regional transition image. West 49.7°, south 25.8°, east 50.8°, north 26.8°. |

The roughly 10 m source pixels reveal large-scale land cover and street patterns. Individual sidewalks, road lanes, parking bays and facade details come from vector data and illustrative 3D assets. An OpenAerialMap catalog query returned zero images for the campus and its immediate surroundings. [Campus image request](https://tiles.maps.eox.at/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=s2cloudless&STYLES=&SRS=EPSG:4326&BBOX=50.087,26.248,50.215,26.368&WIDTH=1536&HEIGHT=1536&FORMAT=image/jpeg) · [OpenAerialMap result](https://api.openaerialmap.org/meta?bbox=50.10%2C26.25%2C50.21%2C26.35)

Google's Earth output rules restrict reconstruction of 3D content. Google Maps Platform offers live Satellite Tiles and Photorealistic 3D Tiles for supported custom visualizations, with a billed API project, authentication, and on-screen Google and provider attribution. This workspace has no authorized credentials for that integration, and the Map Tiles terms restrict local storage and offline use. [Google Earth geo guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/) · [Map Tiles API setup](https://developers.google.com/maps/documentation/tile/get-api-key) · [Map Tiles policies](https://developers.google.com/maps/documentation/tile/policies)

## Coordinate registration

The local projection in `campus-geo.mjs` starts at 26.307641° N, 50.151721° E on the stadium. It converts longitudes and latitudes to approximate east and south metres, rotates by 0.56 radians to align with the stadium, and uses 0.97 scene units per metre. The inverse transform sets the satellite UV coordinates. Building footprints and road and path shapes use the same forward transform, including the Building 54 and Building 68 landmarks.

© OpenStreetMap contributors. The original and supplemental footprint and hardscape data are available under ODbL 1.0. The local editable extracts are `assets/approach-footprints.mjs` and `assets/dhahran-osm.mjs`. To regenerate the supplemental extract, save the cited OSM bounding-box response as `campus.osm`, then run `python tools/prepare-campus-map.py campus.osm assets/approach-footprints.mjs assets/dhahran-osm.mjs` from the app folder. [OpenStreetMap attribution](https://www.openstreetmap.org/copyright) · [Supplemental bounding-box source](https://api.openstreetmap.org/api/0.6/map?bbox=50.128,26.296,50.164,26.324) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

## Photo-derived overview

The dashboard and expanded campus map use the approved 4197 redraw. The editable trace in `redraw/assets/campus-ink.svg` supplies the cutout boundary, building forms and heights, numbered roofs, athletics grounds and traced circulation. The redraw's stadium pitch fixes the scale and orientation of that model in the same scene frame as the existing organizer-plan stadium. The approach card, its expansion and the route through the bowl use the existing high-detail stadium and street scene.

The dashboard profile header uses `assets/ceremony-profile.webp`, a resized and desaturated copy of the organizer pack’s historical Cohort 55 stadium photograph (`2 الاستاد والجلوس/صورة الاستاد ليلة حفل الدفعة 55.png`). The source photograph is in the local organizer materials.

`campus-registration.mjs` records the points matched between the mapped and traced campuses. These cover the Academic Belt, numbered buildings, Water Tower, parking and the Stadium 36 approaches. A continuous piecewise affine transform keeps the close stadium and gate approach fixed while fitting mapped roads and paths to the parts of the photo with local distortion. GPS uses the unwarped geographic frame for location and the forward transform to place the same fix in the overview. The inverse is covered by control-point and round-trip tests. Traced playing surfaces and parking markings take precedence where the sources differ. The registration is illustrative and has no on-site survey or GPS reception validation.

## Detail and limits

OpenStreetMap supplies outline and centerline positions. The campus slope, untagged building heights, road widths, facade styling, pickup-area furnishing, curb cuts and individual parking stalls are approximate. Enter Building 54 or Building 68 as directed by the organizer and on-site signs. The walking views illustrate the ceremony approach, including the East Gate 3 crossing and Building 36 entry.

Organizer fixtures supply the assigned seating zone, row and seat label. The available historic stadium plan supplies the modeled chair positions and section access. The sources provide no verified link from a fixture's seat label to a specific chair in that plan. Assigned guidance ends at the group aisle. The practice-chair view is labeled separately.

The campus ground extends 6.7 km in scene coordinates. Fog blends the distant terrain into the sky, and the atmosphere draws behind the terrain so it does not obscure objects outside its sphere. A browser pass confirmed the raster and vector assets loaded locally. The camera clearance check sampled all 151 organizer demo profiles against the venue and campus meshes and found zero warnings within 0.34 scene units.

Sources for factual geography and visual context include the official campus map, the KFUPM sustainability campus plan and the Building 54 competition and events listing. [Official KFUPM campus map](https://hr.kfupm.edu.sa/docs/default-source/default-document-library/onboarding_manual_employee.pdf#page=6) · [Campus site plan](https://sustainability.kfupm.edu.sa/documents/60/KFUPM_Sustainability_Presentation_HOK.pdf#page=46) · [KFUPM Building 54 location](https://events.kfupm.edu.sa/event/256/page/387-location-map)

## Sports venues

The numbered KFUPM campus map identifies Building 36 as the Stadium, Building 39 as the Physical Education Complex, and Building 11 as the Gymnasium. The faculty handbook describes the outdoor pitches and courts around Building 39 and the indoor sports facilities in Building 11 on the Jebel. The approved campus redraw contains separate roofs numbered 39 and 11 and traces the outdoor pitches and courts. The organizer's stadium, seating and gate plans concern Building 36. [KFUPM sports facilities handbook section](https://dad.kfupm.edu.sa/documents/27/fhb.pdf#page=182) · [Numbered campus map](https://dad.kfupm.edu.sa/documents/27/fhb.pdf#page=189) · [Physical Education Department’s Building 39 page](https://pe.kfupm.edu.sa/home/building-39)

The source OpenStreetMap extract names way 700962218 “Building 39” and records KFUPM as its operator. The map extract also supplies the Building 11 footprint and the adjacent outdoor sports grounds. [Building 39 footprint](https://www.openstreetmap.org/way/700962218) · [Building 11 footprint](https://www.openstreetmap.org/way/638821082)
