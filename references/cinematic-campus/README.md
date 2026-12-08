# KFUPM cinematic campus review sources

The existing, Git-ignored local-inputs/kfupm-tour-references collection holds the original organizer files, screenshots and motion studies. The preview serves the app folder only. The evidence gallery for this pass is in the Codex output folder.

| Reference | Location | Application |
| --- | --- | --- |
| Approved photo redraw with newer stadium geometry | Port 4197 at /scene-review.html?view=overhead. Editable source under 2026-12-07/kfupm-3d-tour-parallel-build/outputs/campus-journey. | app/redraw holds the editable SVG and model. Water tower, Building 54 and Building 68 roof detail, and raised stadium bank geometry register into the walkthrough scene. |
| 4032 × 3024 campus illustration | local-inputs/kfupm-tour-references/01-visual-references/native-campus/native-photo.png. The Blender and GLB originals and source comparison are in 2026-12-07/kfupm-campus-detail-pass/outputs. | Campus perimeter and landmark identity cross-check. The oblique illustration distorts ground distances. |
| Local walkthrough | Port 4762, 2026-12-08/kfupm-visual-rebuild/outputs/campus-journey. Port 4760 preserves the earlier build. | Mapped footprints, approach assets, stage and seats, camera rails, controls, language and presenter modes. |
| User-supplied showreel | gc_showreel.mp4 in the contributor's local Downloads folder. SHA-256 31b8b9a74ef39602b4e68838326fabbf1dfcf0c8e83b8be2e5e490b887c1d1f7. 1920 × 1080, 534 frames at 60 fps, 8.900 s. | Frame-by-frame exposure and color metrics for all 534 source frames. The 7.58 s intro was assessed against 26 native timestamps from frames 0–454. |
| User-supplied lockup | Main Lockup.webp in the contributor's local Downloads folder. SHA-256 a157dc1e6319306b2a671d72ba6ff20b893af4a6674f2f421a9a0c42a39af302. | app/assets/main-lockup.webp. The browser uses the original alpha and renders the mark white. |
| User-supplied city route and wireframe route | local-inputs/kfupm-tour-references/01-visual-references/user-frames. | Condition each visual review target with its corresponding reference still and original KFUPM browser capture. |
| Organizer requirements and demo fixtures | [Organizer sources](../../docs/SOURCES.md). Raw pack under local-inputs/kfupm-tour-references/02-organizer-materials. | Graduate names, station schedule, assembly, gate, seating, procession and departure instructions. |
| Satellite raster and mapped geography | [Campus imagery and source notes](../../app/CAMPUS-SOURCES.md). | EOxCloudless satellite layers and OpenStreetMap footprints, roads, and land cover with live attribution. |
| Earlier motion studies | [Praxis](https://www.ordinaryfolk.co/project/praxis-the-redemptive-frame), [Google Visitor Experience](https://www.awwwards.com/inspiration/interactive-google-map-google-visitor-experience), [Outcrowd Delight](https://ca.pinterest.com/pin/412079434663076660/), [Ethereally](https://motionimo.xyz/video/ethereally-personal-project). | Earlier recorded timecodes are in the ignored collection under 04-motion-references. Restricted playback stays outside the executable app and Git history. |

## Showreel checkpoints

| Time and native frames | KFUPM shot |
| --- | --- |
| 0.000–0.400 s · 0–24 | Pull rapidly from the globe surface to Earth in space. |
| 0.400–3.167 s · 24–190 | Hold Earth behind the white lockup. |
| 3.600–4.200 s · 216–252 | Accelerate toward the Gulf. |
| 4.400–5.217 s · 264–313 | Resolve the Dhahran satellite layer. |
| 5.217–6.100 s · 313–366 | Crossfade into live campus geometry and tilt toward the oblique map camera. |
| 6.100–7.567 s · 366–454 | Settle into the overview and fade the lockup. |

The comparison reports matched times, color, luminance, apparent image change over time, and live campus-camera displacement. The source film omits camera telemetry. Dhahran’s terrain, angle and source resolution produce visible differences from the original scene.

## Scene registration

Stadium 36 retains the walkthrough’s live V5/A5 bowl frame, stage, seating and entrances. The source’s raised north and south banks register onto the matching upper parapets. The reconstructed East Gate 3 landmark uses the organizer plans and the walkthrough’s crossing position. Its illustration establishes identity and visual composition.

The water tower’s illustrated shaft and tank use the mapped tower position. SVG roof detail fits inside the mapped Building 54 and Building 68 footprints. The rest of campus follows the mapped academic-belt and sports area layout. The same scene projects landmarks, the optional device fix and the preview camera position.

Terrain heights, stadium apertures, parking arrangements, gate architecture and event routes contain schematic details. Physical access, measured site geometry and on-device GPS reception remain unverified.

## Tour frame review

Five matched visual cues cover the personalized dashboard, Start Tour expansion, East Gate 3, mid-walk, and the stadium entrance. Each received a built-in ImageGen pass with the prompt below and two inputs, the matching supplied reference and a real browser render. A separate pass reduced the stylization of the mid-walk frame. The visual review gallery pairs those targets with the running app and links the recorded timecodes.

The attached Earth lockup frame sets the live palette. Near-black space, navy surfaces, cool rim light and white type carry from sign-in through the dashboard and the 3D tour. Campus materials and the globe keep their natural hues, with warm terrain and practical lighting set against the blue shadows. The live campus model renders with a transparent silhouette directly on the dashboard background. The intro blends into that integrated map before the controls become interactive. Tour entry requires Start Tour or another explicit navigation action.

## Earlier image generation prompt

Study the provided reference images closely and redesign the interface using a **cinematic spatial UI** aesthetic, combining immersive 3D environments, genuine frosted-glass glassmorphism, Google Maps-inspired navigation, and floating AR HUD elements, including a 3D minimap, current-position indicator, spatial destination markers, and ground-projected directional arrows. Apply cinematic post-processing with foreground bokeh, shallow depth of field, subtle chromatic aberration, ambient occlusion, controlled bloom, atmospheric haze, soft vignette, and filmic color grading to create realistic depth and immersion. Maintain a professional, restrained color palette of charcoal, graphite, muted environmental tones, and selective green, amber, and orange accents, avoiding dominant blues, excessive neon, opaque UI panels, and generic gaming aesthetics.
