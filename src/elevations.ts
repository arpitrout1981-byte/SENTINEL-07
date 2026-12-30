import * as T from 'three'
import { places } from './content'

// Architectural finishes shared by the accelerated and software views.
// One local image supplies the views behind the four glazed elevations.
export function elevations(atlas?: CanvasImageSource) {
  const textures = new Map<string, T.CanvasTexture>()
  const windows: ((image: CanvasImageSource) => void)[] = []
  if (!atlas && typeof Image !== 'undefined') {
    const image = new Image()
    image.onload = () => windows.forEach((draw) => draw(image))
    image.src = '/interiors.webp'
  }
  function finish(
    id: string,
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D, tex: T.CanvasTexture) => void,
  ) {
    let tex = textures.get(id)
    if (tex) return tex
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    draw(canvas.getContext('2d')!, tex)
    textures.set(id, tex)
    return tex
  }
  function room(row: number) {
    return finish('room' + row, 1248, 328, (c, tex) => {
      const draw = (image?: CanvasImageSource) => {
        c.fillStyle = '#19354a'
        c.fillRect(0, 0, 1248, 328)
        if (image)
          c.drawImage(image, 3, 314 * row + 5, 1248, 302, 0, 0, 1248, 328)
        const tint = c.createLinearGradient(0, 0, 0, 328)
        for (const [k, col] of [
          [0, '#040710b5'],
          [0.24, '#aecbdf15'],
          [0.47, '#ffffff02'],
          [0.9, '#160e1608'],
          [1, '#060d18ab'],
        ] as const)
          tint.addColorStop(k, col)
        c.fillStyle = tint
        c.fillRect(0, 0, 1248, 328)
        for (const x of [48, 729, 962]) {
          c.fillStyle = '#c8e9ff0c'
          c.beginPath()
          c.moveTo(x, 0)
          c.lineTo(x + 106, 0)
          c.lineTo(x - 47, 328)
          c.lineTo(x - 153, 328)
          c.fill()
        }
        // The slim door rails sit in front of the interior, beside the handles.
        for (const x of [0, 207, 416, 555, 693, 832, 1041, 1247]) {
          c.fillStyle = '#0c1721'
          c.fillRect(x - 4, 0, 8, 328)
          c.fillStyle = '#acb8b9'
          c.fillRect(x + 3, 0, 1.5, 328)
        }
        for (const x of [567, 679]) {
          c.fillStyle = '#40362f'
          c.fillRect(x - 2, 162, 9, 104)
          c.fillStyle = '#e8d5ba'
          c.fillRect(x, 161, 4, 100)
        }
        tex.needsUpdate = true
      }
      draw(atlas)
      if (!atlas) windows.push(draw)
    })
  }
  function fascia(i: number, light = false) {
    const name = places[i].name.toUpperCase()
    const accents = [
      '#a8ecfb',
      '#31edff',
      '#ffb141',
      '#ffb34c',
      '#ffdd93',
      '#ff643b',
      '#5ffff0',
    ]
    return finish(name + light, 1408, 160, (c) => {
      const grad = c.createLinearGradient(0, 0, 0, 160)
      grad.addColorStop(0, light ? '#b7aea1' : '#0e1822')
      grad.addColorStop(0.42, light ? '#f2e8d9' : '#233141')
      grad.addColorStop(1, light ? '#d7cfc0' : '#14202d')
      c.fillStyle = grad
      c.fillRect(0, 0, 1408, 160)
      for (let j = 0; j < 1408; j += 176) {
        c.fillStyle = '#0a172134'
        c.fillRect(j, 0, 1, 160)
      }
      c.fillStyle = light ? '#15202e' : '#f8f6ec'
      c.font = 'bold 88px "Space Grotesk Variable", "Nimbus Sans", sans-serif'
      c.textBaseline = 'middle'
      c.fillText(name, 167, 82, 1040)
      c.fillStyle = accents[i]
      if (i === 5) {
        for (let j = 0; j < 12; j++) {
          c.save()
          c.translate(87, 80)
          c.rotate((Math.PI * j) / 6)
          c.fillRect(-6, 13, 12, 39)
          c.restore()
        }
      } else {
        c.save()
        c.translate(61, 42)
        c.transform(1, 0, -0.32, 1, 0, 0)
        for (let j = 0; j < 3; j++) c.fillRect(j * 29, 0, 18, 76)
        c.restore()
      }
      c.fillStyle = light ? '#2340a1' : accents[i]
      c.font = 'bold 61px "Space Grotesk Variable", "Nimbus Sans", sans-serif'
      c.textAlign = 'right'
      c.fillText(i === 3 ? 'FPV' : '0' + (i + 1), 1361, 82)
    })
  }
  function cladding(i: number) {
    return finish('wall' + i, 640, 320, (c) => {
      const grad = c.createLinearGradient(0, 0, 0, 320)
      grad.addColorStop(0, '#121d2b')
      grad.addColorStop(0.1, i === 2 ? '#aeb6b8' : '#546374')
      grad.addColorStop(1, i === 2 ? '#576471' : '#1b2937')
      c.fillStyle = grad
      c.fillRect(0, 0, 640, 320)
      for (let x = 0; x < 640; x += i === 2 ? 10 : 40) {
        c.fillStyle = '#08162671'
        c.fillRect(x, 0, 3, 320)
        c.fillStyle = '#daebee45'
        c.fillRect(x + 3, 0, 1, 320)
      }
      if (i === 5) {
        // Screen-printed geometric mural, continuous around the studio.
        c.fillStyle = '#f3daba'
        c.fillRect(0, 0, 640, 320)
        for (let x = 0; x < 4; x++) {
          c.fillStyle = ['#273da1', '#ff663e', '#212b42', '#e25334'][x]
          c.beginPath()
          c.arc(160 * x + 80, x % 2 ? 240 : 80, 80, 0, Math.PI * 2)
          c.fill()
          c.fillStyle = x % 2 ? '#2546b1' : '#f76639'
          c.beginPath()
          c.moveTo(x * 160, x % 2 ? 0 : 320)
          c.arc(
            x * 160,
            x % 2 ? 0 : 320,
            160,
            x % 2 ? 0 : -Math.PI / 2,
            x % 2 ? Math.PI / 2 : 0,
          )
          c.fill()
        }
        for (let x = 0; x < 640; x += 32) {
          c.fillStyle = '#1f263525'
          c.fillRect(x, 0, 1.6, 320)
        }
      } else {
        const tint = c.createLinearGradient(0, 80, 0, 175)
        tint.addColorStop(0, '#132130')
        tint.addColorStop(0.67, i === 1 ? '#16809d' : '#7796a4')
        tint.addColorStop(1, '#2a4351')
        c.fillStyle = '#0e161f'
        c.fillRect(0, 67, 640, 125)
        for (let x = 0; x < 640; x += 80) {
          c.fillStyle = tint
          c.fillRect(x + 3, 75, 74, 104)
          c.fillStyle = i === 1 ? '#40dff8' : '#ffe0ab'
          if ((x / 80 + i) % 3 !== 0) c.fillRect(x + 10, 79, 60, 4)
          c.fillStyle = '#162432'
          c.fillRect(x, 102, 80, 4)
        }
        c.fillStyle = i === 1 ? '#62f6ff' : i === 2 ? '#ffae32' : '#fce0b0'
        c.fillRect(0, 278, 640, 6)
      }
    })
  }
  return { room, fascia, cladding }
}
