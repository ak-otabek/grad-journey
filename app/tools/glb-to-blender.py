import bpy
from pathlib import Path
import sys
root = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / "KFUPM-Campus-and-Stadium.glb"), import_pack_images=True)
scene = bpy.context.scene
scene.name = "KFUPM Campus and Stadium"
scene.unit_settings.system = "METRIC"
scene["Spatial accuracy"] = "Illustrative registration. Heights, entrances and grades remain subject to survey."
scene["Source"] = "Organizer S-1 / A1 / A5. Campus footprints © OpenStreetMap contributors (ODbL)."
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.clip_end = 2500
        area.spaces.active.region_3d.view_distance = 255
        area.spaces.active.region_3d.view_location = (25, 0, 2)
        area.spaces.active.shading.color_type = "MATERIAL"
bpy.ops.wm.save_as_mainfile(filepath=str(root / "KFUPM-Campus-and-Stadium.blend"))
print("Imported object count:", len(scene.objects))
