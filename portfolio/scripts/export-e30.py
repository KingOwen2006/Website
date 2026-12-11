"""Export a web copy of the E30; never save changes to the source blend file."""
import bpy
import sys
from pathlib import Path

output = Path(sys.argv[sys.argv.index('--') + 1])
output.parent.mkdir(parents=True, exist_ok=True)
for material in bpy.data.materials:
    if not material.use_nodes:
        continue
    images = [node.image for node in material.node_tree.nodes if node.type == 'TEX_IMAGE' and node.image]
    image = next((item for item in images if 'light' in item.name.lower() or 'color' in item.name.lower()), images[0] if images else None)
    if material.name in ['Material', 'Outline']:
        continue
    tree = material.node_tree
    tree.nodes.clear()
    surface = tree.nodes.new('ShaderNodeBsdfPrincipled')
    surface.inputs['Roughness'].default_value = .85
    surface.inputs['Base Color'].default_value = (.075, .09, .12, 1) if material.name == 'Windows' else (.25, .25, .25, 1)
    if material.name == 'Lights':
        surface.inputs['Base Color'].default_value = (.65, .55, .08, 1)
    elif image:
        texture = tree.nodes.new('ShaderNodeTexImage')
        texture.image = image
        tree.links.new(texture.outputs['Color'], surface.inputs['Base Color'])
    target = tree.nodes.new('ShaderNodeOutputMaterial')
    tree.links.new(surface.outputs['BSDF'], target.inputs['Surface'])

bpy.ops.object.select_all(action='DESELECT')
for obj in bpy.context.scene.objects:
    if obj.type == 'MESH' and obj.name != 'Cube' and not obj.hide_render:
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', use_selection=True,
    export_apply=True, export_animations=False, export_cameras=False, export_lights=False)
print('WEB_MODEL', str(output), output.stat().st_size)
