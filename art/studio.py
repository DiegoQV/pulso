"""PULSO / model and animation. Run in Blender in background or with Python + bpy."""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
work = ROOT / ".shots" / "frames-v2"
work.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.cycles.seed = 37
scene.render.film_transparent = True
scene.render.use_persistent_data = True
scene.render.resolution_percentage = 100
scene.render.resolution_x, scene.render.resolution_y = 800, 320
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, 102
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("Blue cyclorama")
scene.world.color = (.13, .18, .30)
scene.unit_settings.scale_length = .01

def material(name, color, metal=0, rough=.3, glow=0, coat=0):
    m = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0):
        m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    for key, value in {"Base Color":(*color,1), "Metallic":metal,
                       "Roughness":rough, "Coat Weight":coat, "Coat Roughness":.09,
                       "Emission Color":(*color,1), "Emission Strength":glow}.items():
        p.inputs[key].default_value = value
    return m

alloy = material("Brushed titanium blue", (.45,.55,.67), .92,.25)
alloy.node_tree.nodes.get("Principled BSDF").inputs["Anisotropic"].default_value=.48
bright = material("Diamond cut aluminium", (.61,.73,.85), .94,.16)
edge = material("Anodised edge", (.035,.095,.2), .82,.22)
black = material("Graphite", (.012,.017,.027), .58,.33)
rubber = material("Polymer seal", (.002,.003,.006), .06,.48)
glass = material("Coated cover glass", (.008,.041,.125), .57,.24,coat=.23)
oled = material("OLED", (.007,.018,.044), .55,.21,coat=.48)
silicon = material("Silicon", (.025,.058,.092), .76,.25)
pcb = material("Petrol solder mask", (.009,.235,.19), .32,.34,.26)
gold = material("Gold contacts", (.86,.40,.087), .83,.28)
copper = material("Flex copper", (.89,.29,.065), .76,.28,.16)
ice = material("Blue light guide", (.005,.29,1), .52,.16,1.2)
lens = material("Lens AR", (.017,.13,.39), .58,.11,coat=.85)

foil = material("Graphite battery foil",(.104,.146,.2),.54,.39,.07)
die = material("Etched nickel",(.45,.6,.73),.79,.24,.13)
enamel = material("Copper mask",(.92,.4,.13),.67,.35,.24)
# Fine rolled metal finish with an anisotropic micro-normal.
nodes = alloy.node_tree.nodes
links = alloy.node_tree.links
coords = nodes.new("ShaderNodeTexCoord")
grain = nodes.new("ShaderNodeTexNoise")
stretch = nodes.new("ShaderNodeVectorMath")
stretch.operation = "MULTIPLY"
stretch.inputs[1].default_value = (1,18,75)
grain.inputs["Scale"].default_value = 24
bump = nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = .12
bump.inputs["Distance"].default_value = .007
links.new(coords.outputs["Generated"],stretch.inputs[0])
links.new(stretch.outputs[0],grain.inputs["Vector"])
links.new(grain.outputs["Fac"],bump.inputs["Height"])
links.new(bump.outputs["Normal"],nodes.get("Principled BSDF").inputs["Normal"])

def group(name, displacement, first, last):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    # Close in reverse layer order, settle briefly, then open with a longer ease.
    for frame in range(1, 103):
        phase = 58 - 46 * min(1, (frame-1)/30) if frame <= 31 else frame - 30
        t = min(1, max(0, (phase-first)/(last-first)))
        t = t*t*(3-2*t)
        dx,dy,dz = displacement
        # Separate the planes before translating them sideways.
        slide = t*t*(2-t)
        obj.location = Vector((dx*slide,dy*slide,dz*t))
        obj.keyframe_insert(data_path="location",frame=frame)
    return obj

def finish(obj, mat, parent, bevel):
    obj.parent = parent
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Machined fillet","BEVEL")
        mod.width, mod.segments, mod.harden_normals = bevel, 4, True
        obj.modifiers.new("Polished normals","WEIGHTED_NORMAL")
    return obj

# Rounded milled shells with optional hollow center.
def plate(parent, name, x, y, z, w, d, h, r, mat, bevel=.012, wall=0):
    points, faces = [], []
    def loop(w,d,r,z):
        ids = []
        for j,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            for k in range(13):
                a = (j+k/12)*math.pi/2
                ids.append(len(points))
                points.append((sx*(w/2-r)+r*math.cos(a),sy*(d/2-r)+r*math.sin(a),z))
        return ids
    def bridge(a,b):
        for j in range(len(a)):
            faces.append((a[j-1],a[j],b[j],b[j-1]))
    lo,hi = [loop(w,d,r,v*h/2) for v in [-1,1]]
    bridge(lo,hi)
    if wall:
        p,q = [loop(w-2*wall,d-2*wall,r-wall,v*h/2) for v in [-1,1]]
        bridge(hi,q)
        bridge(q,p)
        bridge(p,lo)
    else:
        faces.extend([tuple(reversed(lo)),tuple(hi)])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.location = x,y,z
    return finish(obj,mat,parent,min(bevel,h*.4))

def disc(parent,name,x,y,z,r,h,m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=56,radius=r,depth=h,location=(x,y,z))
    obj = bpy.context.object
    obj.name = name
    return finish(obj,m,parent,min(h*.22,.028))

def trace(parent, points, width, mat):
    c = bpy.data.curves.new("Route","CURVE")
    c.dimensions = "3D"
    c.bevel_depth = width
    c.bevel_resolution = 2
    spline = c.splines.new("POLY")
    spline.points.add(len(points)-1)
    for p,co in zip(spline.points,points):
        p.co = (*co,1)
    obj = bpy.data.objects.new("Route",c)
    scene.collection.objects.link(obj)
    return finish(obj,mat,parent,0)

back = group("01 / Ceramic rear",(-2.75,-.22,-1.58),16,56)
body = group("02 / Midframe",(-1.49,0,-.78),16,47)
board = group("03 / Logic and power",(0,-.22,.19),14,44)
display = group("04 / OLED",(2.1,.29,1.38),14,49)
cover = group("05 / Glass",(3.65,.45,2.29),12,58)
plate(back,"Rear housing",0,0,-.38,15.92,7.47,.21,1.15,alloy,.075)
plate(back,"Rear graphite liner",0,0,-.26,15.58,7.16,.044,1.06,black)
disc(back,"Charging pad",.68,0,-.225,2.79,.022,edge)
for i in range(7):
    bpy.ops.mesh.primitive_torus_add(major_radius=2.2+i*.075,minor_radius=.023,location=(.68,0,-.204))
    finish(bpy.context.object,copper,back,0)
plate(body,"Unibody rim",0,0,.018,16,7.55,.59,1.16,alloy,.068,.31)
plate(body,"Upper lip",0,0,.31,15.92,7.47,.038,1.12,bright,.012,.09)
plate(body,"Carrier",0,0,-.211,15.47,7.02,.07,.92,edge)
for x in [-6.12,5.82]:
    plate(body,"Antenna",x,-3.77,.015,.09,.042,.48,.02,black)
for x,w in [(-4.21,1.15),(-2.93,1.15),(.24,1.86)]:
    plate(body,"Side key",x,-3.8,.018,w,.14,.19,.06,bright,.052)
plate(body,"USB-C",7.99,0,.02,.044,1.16,.29,.021,rubber)
for i in [-1,1]:
    for j in range(5):
        hole=disc(body,"Grille",8,i*(1+j*.262),.02,.084,.035,black)
        hole.rotation_euler[1]=math.pi/2

plate(board,"PCB",0,0,-.11,15.22,6.86,.126,.88,pcb,.032)
plate(board,"Battery",1.45,.52,.089,7.44,5.32,.284,.34,black,.08)
plate(board,"Cell foil",1.45,.52,.232,7.12,5.08,.028,.29,foil)
# Battery tabs and insulated power ribbon feeding the daughterboard.
for j in range(3):
    x=3.41+j*.33
    plate(board,"Battery contact",x,-1.87,.266,.19,.66,.026,.04,enamel)
plate(board,"Terminal block",3.74,-1.25,.269,1.09,.34,.053,.06,rubber)
for y in [-1.74,2.74]:
    plate(board,"Seal",1.45,y,.256,6.86,.10,.015,.04,edge)
for x,y in [(-6.31,-1.70),(-6.31,1.34),(-4.26,1.34)]:
    plate(board,"Optical cage",x,y,.043,2.02,2.04,.17,.36,black)
    for z,r,h,m in [(.151,.959,.118,alloy),(.226,.82,.048,bright),(.261,.753,.041,rubber),(.285,.554,.024,lens),(.303,.356,.016,oled),(.316,.206,.012,lens)]:
        disc(board,"Optics",x,y,z,r,h,m)
    disc(board,"Lens glint",x-.14,y-.08,.33,.076,.007,ice)
    arc = [(x+.65*math.cos(t/10),y+.65*math.sin(t/10),.285) for t in range(32,48)]
    trace(board,arc,.024,bright)
plate(board,"SoC lid",-3.83,-1.55,.053,2.23,2.21,.16,.17,bright)
plate(board,"SoC",-3.83,-1.55,.165,2.0,1.98,.108,.14,die)
plate(board,"Die",-3.83,-1.55,.227,1.54,1.54,.038,.08,ice)
plate(board,"Die surface",-3.83,-1.55,.253,1.38,1.38,.02,.06,silicon)
for i in range(4):
    x=-4.32+i*.26
    plate(board,"Die lane",x,-1.55,.275,.15,.8,.012,.04,die)
for j in range(3):
    plate(board,"RF shield",6.3,1.9-j*1.87,.087,1.77,1.50,.25,.14,alloy,.036)
    plate(board,"RF IC",6.3,1.9-j*1.87,.235,1.36,1.18,.059,.08,silicon)
for j in range(28):
    x=-2.21+j*.27
    plate(board,"SMD",x,-2.92,.058,.165,.33,.153,.035,enamel if j%6<2 else silicon)
for j in range(5):
    y=-2.26-j*.088
    trace(board,[(-2.78,y-.36,.025),(-2.39,y,.025),(4.91,y,.025),(5.48,y+.55,.025)],.027,copper if j%2 else enamel)
for j in range(4):
    y=-.16+j*.16
    trace(board,[(-5.45,y,.035),(-3.57,y,.035),(-3.30,y+.27,.035),(-2.3,y+.27,.035)],.036,enamel)
for x in [-5.15,-2.61,5.38,7.03]:
    disc(board,"Grounded fastener",x,-2.89,.079,.147,.122,bright)
    disc(board,"Recess",x,-2.89,.146,.069,.016,black)
for i in range(19):
    pulse=material("Pulse %02d"%i,(.005,.4,1),.35,.19)
    p=pulse.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"]
    for f,value in [(69+i*.59,0),(71+i*.59,18),(75+i*.59,0)]:
        p.default_value=value
        p.keyframe_insert(data_path="default_value",frame=f)
    x=-2.52+i*.424
    trace(board,[(x,-3.18,.07),(x+.422,-3.18,.07)],.047,pulse)
for i in range(10):
    plate(board,"Flex contact",-4.65+i*.18,-2.88,.017,.11,.33,.107,.04,gold)
plate(display,"OLED substrate",0,0,.355,15.82,7.37,.076,1.10,black,.026)
plate(display,"Panel perimeter",0,0,.403,15.72,7.27,.027,1.08,ice,.01)
plate(display,"OLED polarizer",0,0,.427,15.61,7.16,.029,1.03,oled)
plate(cover,"Optical glass",0,0,.498,15.96,7.51,.107,1.15,glass,.044)
plate(cover,"Polished perimeter",0,0,.524,15.94,7.49,.038,1.14,bright,.01,.046)
plate(cover,"Sensor array",-7.17,0,.554,.41,1.72,.024,.196,rubber)
disc(cover,"Selfie lens",-7.17,-.53,.575,.116,.019,lens)
plate(cover,"Earpiece",-7.71,0,.554,.065,1.49,.012,.031,black)

def aim(obj,point=(0,0,0)):
    obj.rotation_euler=(Vector(point)-obj.location).to_track_quat("-Z","Y").to_euler()
def softbox(name, pos, color, power, width, height):
    l=bpy.data.lights.new(name,"AREA")
    l.energy,l.color,l.shape,l.size,l.size_y=power,color,"RECTANGLE",width,height
    obj=bpy.data.objects.new(name,l)
    scene.collection.objects.link(obj)
    obj.location=pos
    aim(obj)

softbox("Key",(-8,-7,15),(.76,.88,1),2300,11,6)
softbox("Bounce",(8,-12,5),(.28,.58,1),870,8,4)
softbox("Rim",(-5,10,7),(.018,.19,1),1600,16,2)
softbox("Cyan strip",(12,4,2),(.018,.72,1),880,8,1)
softbox("Strip reflection",(8,10,4),(.25,.55,1),110,1.2,15)
softbox("Front strip",(-5,-12,-2),(.26,.54,1),730,8,1)
softbox("Board",(-8,-6,3),(.58,.8,1),595,4,2)
softbox("Under glass reflector",(1,-7,1.75),(1,.86,.68),210,7,.52)
softbox("Lens softbox",(-11,-5,7),(.52,.85,1),340,2,6)
bpy.ops.object.camera_add(location=(-10,-32,9.1))
cam=scene.camera
if cam is None:
    cam=bpy.context.object
    scene.camera=cam
aim(cam,(.45,0,.28))
cam.data.type="ORTHO"
cam.data.ortho_scale=24.7

def render(f, name):
    scene.frame_set(f)
    scene.render.filepath = str(work / (name+".png"))
    bpy.ops.render.render(write_still=True)

if "preview" in sys.argv:
    render(102,"preview")
else:
    scene.frame_set(102)
    scene.render.filepath="//../.shots/frames-v2/"
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "art" / "Pulso.blend"),compress=True)
    if "movie" in sys.argv:
        for frame in [*range(1,32), *range(43,89)]:
            dst="%03d"%frame
            if not (work / (dst+".png")).exists():
                render(frame,dst)
    scene.render.resolution_x,scene.render.resolution_y=1600,640
    scene.cycles.samples=32
    render(102,"master")
