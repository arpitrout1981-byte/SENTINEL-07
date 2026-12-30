import * as T from 'three'
import type { Simulation } from './sim'

function canvas(w: number, h: number) {
  const image = document.createElement('canvas')
  image.width = w
  image.height = h
  return image.getContext('2d')!
}
// Red channel holds fine grain for the bump map, green stores wet patches.
function asphalt() {
  const n = 512,
    ctx = canvas(n, n),
    data = ctx.createImageData(n, n)
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const tau = Math.PI * 2
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (x * tau) / n,
        b = (y * tau) / n,
        k = 4 * (y * n + x)
      const wet =
        Math.sin(3 * a + Math.cos(b * 4)) +
        Math.cos(7 * b + Math.sin(a * 4) * 1.7) +
        0.7 * Math.sin(14 * a + 23 * b)
      const grit = rand()
      data.data.set(
        [
          74 + grit * 132,
          Math.max(24, Math.min(255, 140 + wet * 65 + grit * 42)),
          0,
          255,
        ],
        k,
      )
    }
  ctx.putImageData(data, 0, 0)
  const tex = new T.CanvasTexture(ctx.canvas)
  tex.wrapT = tex.wrapS = T.RepeatWrapping
  tex.repeat.set(1, 10)
  tex.anisotropy = 4
  return tex
}
const sample = `
uniform sampler2D coast;
uniform float loaded;
vec3 horizon(vec3 d){
  float u=.5+atan(d.x,-d.z)/3.14159265;
  float v=.205+asin(clamp(d.y,-1.,1.))*.95;
  vec3 sky=texture2D(coast,vec2(u,clamp(v,0.,1.))).rgb;
  vec3 dusk=mix(vec3(.58,.23,.1),vec3(.016,.06,.12),smoothstep(0.,.5,d.y));
  return mix(mix(dusk,sky,loaded),vec3(.006,.017,.045),smoothstep(.82,1.3,v));
}`
export function scenery(
  root: T.Group,
  g: Simulation,
  low: boolean,
  runway: T.Mesh,
) {
  const coast = new T.Texture()
  coast.wrapS = T.MirroredRepeatWrapping
  coast.colorSpace = T.SRGBColorSpace
  const common = {
    uTime: { value: 0 },
    coast: { value: coast },
    loaded: { value: 0 },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(480, 36, 22),
    new T.ShaderMaterial({
      uniforms: common,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;
    ${sample}
    uniform float uTime;
    void main(){
      vec3 d=normalize(dir);
      vec3 colour=horizon(d);
      // Intersect an unbounded sea analytically. No finite water mesh can
      // expose a far edge when climbing above the pier or looking seaward.
      if(d.y<0.){
        float reach=(cameraPosition.y+3.)/max(.002,-d.y);
        vec2 p=cameraPosition.xz+d.xz*reach;
        float a=sin(p.y*1.8+.5*sin(p.x+uTime)+uTime*.9);
        float b=cos(p.x*.8+sin(p.y*4.2+uTime*.8)+p.y*.74);
        vec3 n=normalize(vec3(.026*a,1.,.034*(a+b)));
        vec3 ref=reflect(d,n);
        float rim=max(abs(p.x)-71.,abs(p.y+9.)-97.);
        float foam=exp(-.13*abs(rim-6.))*(.45+.27*a+.2*b);
        vec3 sea=mix(vec3(.005,.044,.070),horizon(ref),.1+.71*pow(1.-abs(d.y),4.));
        sea+=vec3(.065,.22,.23)*foam+vec3(.013,.023,.029)*(.8+a*.35+b*.44);
        sea+=vec3(.58,.22,.053)*pow(max(0.,dot(ref,normalize(vec3(.38,.057,-.92)))),96.)*(.6+.3*a);
        colour=mix(colour,sea,smoothstep(.0,.09,-d.y));
      }
      gl_FragColor=vec4(colour,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  sky.renderOrder = -5
  // Keep the underwater parts of the cliff meshes behind the sea without
  // imposing a finite edge on the water colour.
  const oceanDepth = new T.Mesh(
    new T.PlaneGeometry(820, 820),
    new T.MeshBasicMaterial({ colorWrite: false }),
  )
  oceanDepth.rotation.x = -Math.PI / 2
  oceanDepth.position.y = -3
  oceanDepth.renderOrder = -4
  oceanDepth.userData.substrate = true
  root.add(sky, oceanDepth)
  const road = runway.material as T.MeshStandardMaterial
  const noise = low ? null : asphalt()
  road.metalness = 0.38
  if (noise) {
    road.roughnessMap = road.bumpMap = noise
    road.bumpScale = 0.022
  }
  let env: T.CanvasTexture | undefined,
    disposed = false
  if (typeof Image !== 'undefined') {
    const image = new Image()
    image.onload = () => {
      if (disposed) return
      root.userData.backdrop = image
      coast.image = image
      coast.needsUpdate = true
      common.loaded.value = 1
      if (low) return
      const ctx = canvas(1024, 512)
      ctx.fillStyle = '#0e2238'
      ctx.fillRect(0, 0, 1024, 512)
      ctx.drawImage(image, 0, 120, 512, 171)
      ctx.translate(1024, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(image, 0, 120, 512, 171)
      env = new T.CanvasTexture(ctx.canvas)
      env.mapping = T.EquirectangularReflectionMapping
      env.colorSpace = T.SRGBColorSpace
    }
    image.src = '/coast.webp'
  }
  return {
    update(cam: T.Camera, scene?: T.Scene) {
      sky.position.copy(cam.position)
      common.uTime.value = g.settings.motion ? 0 : g.time
      road.roughness = g.settings.effects ? 0.73 : 1
      if (scene) scene.environment = g.settings.effects && env ? env : null
    },
    dispose() {
      disposed = true
      env?.dispose()
      coast.dispose()
      noise?.dispose()
    },
  }
}
export function runwayLights(root: T.Group) {
  const ctx = canvas(64, 64)
  const beam = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  beam.addColorStop(0, '#fff')
  beam.addColorStop(0.2, '#ffffff90')
  beam.addColorStop(0.49, '#ffffff33')
  beam.addColorStop(1, '#ffffff00')
  ctx.fillStyle = beam
  ctx.fillRect(0, 0, 64, 64)
  const map = new T.CanvasTexture(ctx.canvas)
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    124,
  )
  const dummy = new T.Object3D()
  dummy.rotation.x = -Math.PI / 2
  let i = 0
  for (const side of [-1, 1])
    for (let z = -78; z < 74; z += 5) {
      for (const streak of [true, false]) {
        dummy.position.set(side * 6.55, 0.078, z + (streak ? 1.25 : 0))
        dummy.scale.set(streak ? 0.53 : 2, streak ? 4.8 : 2, 1)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        mesh.setColorAt(i++, new T.Color(z % 3 === 0 ? '#ff953b' : '#17dbff'))
      }
    }
  mesh.count = i
  root.add(mesh)
  return mesh
}
