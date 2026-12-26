# blender -b -P silk.py -- LOOK OUT WIDTH SAMPLES : satin folds made for the launcher's layout.
import bpy, sys, math, numpy as np
look, out, width, samples = sys.argv[sys.argv.index('--')+1:]; width=int(width); samples=int(samples)
FINE=[(58,.5,.9,.3,1.0),(66,1.15,.36,1.9,1.05),(61,2.3,.13,4.0,1.0),(70,4.6,.05,2.2,.9),(64,9,.016,.7,.8),(60,16,.006,1.7,.7)]
WIDE=[(118,.42,1.0,2.2,1.0),(108,.95,.42,.4,1.1),(114,2.1,.13,1.0,1.0),(104,4.4,.04,3.2,.9),(111,9.5,.012,.7,.8)]
LOOKS = {
 'night':   dict(k=1.0, w=FINE, cols=['#081458','#1636c8','#5a2be0','#b03ad0'], key='#dfe6ff', rim='#b27aff', fill='#1f4dff', s=(330,230,120)),
 'day':     dict(k=1.0, w=FINE, cols=['#063a8c','#0a78e0','#12b4e6','#4fe0d0'], key='#ffffff', rim='#9ff0ff', fill='#1a7bff', s=(430,300,170)),
 'dawn':    dict(k=1.0, w=FINE, cols=['#1c2f8c','#6a4bd6','#e0688e','#ffb27a'], key='#fff2e6', rim='#ffc08a', fill='#4a5cff', s=(400,290,140)),
 'evening': dict(k=1.0, w=FINE, cols=['#2a0f6e','#8a1fb4','#e8385a','#ff8a2a'], key='#ffeeda', rim='#ffa04a', fill='#6a2cff', s=(390,290,140)),
 'd': dict(k=1.0, w=FINE, cols=['#0a1a6e','#1d3fd0','#7a2be0','#e0348a'], key='#ffffff', rim='#ff7ab0', fill='#2a5bff', s=(420,300,120)),
 'e': dict(k=1.0, w=WIDE, cols=['#0a1a6e','#1d3fd0','#7a2be0','#e0348a'], key='#ffffff', rim='#ff7ab0', fill='#2a5bff', s=(420,300,120)),
 'f': dict(k=1.0, w=WIDE, cols=['#1a0a3c','#5b1fa8','#d23c5e','#ff9a4a'], key='#fff0e0', rim='#ff9a5a', fill='#5a3cff', s=(420,300,120)),
 'g': dict(k=1.6, w=FINE, cols=['#04121f','#06405c','#0a8a94','#37c9b0'], key='#eafcff', rim='#ffc27a', fill='#0b6cff', s=(420,260,110)),
 # shape seed, base colours along the cloth, key, rim, fill light colours, strengths
 'a': dict(k=1.0, cols=['#0a1a6e','#1d3fd0','#7a2be0','#e0348a'], key='#ffffff', rim='#ff7ab0', fill='#2a5bff', s=(420,300,90)),
 'b': dict(k=1.7, cols=['#04121f','#06405c','#0a8a94','#37c9b0'], key='#eafcff', rim='#ffc27a', fill='#0b6cff', s=(420,260,80)),
 'c': dict(k=.75, cols=['#1a0a3c','#5b1fa8','#d23c5e','#ff9a4a'], key='#fff0e0', rim='#ff9a5a', fill='#5a3cff', s=(420,300,90)),
}
L = LOOKS[look]
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
nx,ny=2200,1700
u=np.linspace(-13,13,nx); v=np.linspace(-7,13,ny); X,Y=np.meshgrid(u,v)
# slow bend of the whole sheet, so that folds fan out instead of running parallel
wx=X+.9*np.sin(.33*Y+.6)+.35*np.sin(.7*X-.5*Y); wy=Y+.8*np.sin(.27*X+1.1)+.25*np.sin(.62*X+.4)
PX,PY,Z=X.copy(),Y.copy(),np.zeros_like(X)
for ang,f,amp,ph,q in L.get('w') or [(62,.55,.95,.3,1.0),(74,1.05,.42,1.9,1.0),(50,1.75,.17,4.0,.9),(83,2.6,.075,2.2,.8),(66,4.3,.022,.7,.6)]:
    a=math.radians(ang); f*=L['k']**.5; amp/=L['k']**.4; t=f*(math.cos(a)*wx+math.sin(a)*wy)*1.25+ph+.5*np.sin(.41*wx-.3*wy)
    env=.65+.35*np.sin(.29*wx+.37*wy+ph)
    Z+=amp*env*np.sin(t); PX-=q*amp*env*math.cos(a)*np.cos(t)*.75; PY-=q*amp*env*math.sin(a)*np.cos(t)*.75
co=np.stack([PX,PY,Z],-1).reshape(-1,3).astype('f4')
i=np.arange(nx*ny).reshape(ny,nx); F=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4).astype('i4')
me=bpy.data.meshes.new('m'); me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel())
me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,4,dtype='i4'))
me.update(calc_edges=True); me.shade_smooth()
g=np.clip((X+7)/14*.75+(Y+4)/11.5*.25+.08*np.sin(1.1*wx+wy),0,1); cs=np.array([lin(c) for c in L['cols']]); xs=np.linspace(0,1,4)
col=np.stack([np.interp(g,xs,cs[:,j]) for j in range(3)]+[np.ones_like(g)],-1).reshape(-1,4).astype('f4')
at=me.color_attributes.new('c','FLOAT_COLOR','POINT'); at.data.foreach_set('color',col.ravel())
ob=bpy.data.objects.new('silk',me); sc.collection.objects.link(ob)
m=bpy.data.materials.new('s'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
ca=nt.nodes.new('ShaderNodeAttribute'); ca.attribute_name='c'; nt.links.new(ca.outputs['Color'],b.inputs['Base Color'])
for n,val in {'Metallic':.55,'Roughness':.36,'Anisotropic':.5,'Sheen Weight':.35,'Sheen Roughness':.35,'Coat Weight':.12,'Coat Roughness':.18}.items():
    if n in b.inputs: b.inputs[n].default_value=val
tn=nt.nodes.new('ShaderNodeCombineXYZ'); tn.inputs[0].default_value=-math.sin(math.radians(62)); tn.inputs[1].default_value=math.cos(math.radians(62)); nt.links.new(tn.outputs[0],b.inputs['Tangent'])
me.materials.append(m)
def area(loc,target,size,color,e,sy=None):
    l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=size; l.size_y=sy or size; l.color=lin(color); l.energy=e
    o=bpy.data.objects.new('l',l); o.location=loc; sc.collection.objects.link(o)
    from mathutils import Vector
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((5.5,7.5,3.2),(1.5,1,0),7,L['key'],L['s'][0],1.2)
area((8.5,-1,2.2),(2,1,0),1.2,L['rim'],L['s'][1],6)
area((-8,2,4.5),(-1,0,0),4,L['fill'],L['s'][2])
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.004,.006,.014,1)
cam=bpy.data.cameras.new('c'); co_=bpy.data.objects.new('c',cam); sc.collection.objects.link(co_); sc.camera=co_
from mathutils import Vector
co_.location=(0,-6.2,6.4); co_.rotation_euler=(Vector((0,.55,0))-co_.location).to_track_quat('-Z','Y').to_euler(); cam.lens=40
cam.dof.use_dof=True; cam.dof.focus_distance=(Vector((1.5,1.2,.4))-co_.location).length; cam.dof.aperture_fstop=L.get('dof',2.2)
sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=samples; cy.use_denoising=True; cy.max_bounces=6
p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
for d in p.devices: d.use=d.type=='METAL'
cy.device='GPU'
sc.render.resolution_x=width; sc.render.resolution_y=width*9//16; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_depth='16'; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
