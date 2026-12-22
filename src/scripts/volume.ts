/** A 3D scan, stored as a grid of 8-bit axial slices in one image. */
export interface Atlas { url: string; size: readonly [number, number, number]; cols: number; colour?: boolean }

/** Downloads a scan and takes the slices out of the grid. Runs in a worker where it can, so that the page never waits for it. */
export async function unpack({ url, size: [X, Y, Z], cols, colour }: Atlas) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  const image = await createImageBitmap(await res.blob())
  const canvas = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }) : new OffscreenCanvas(image.width, image.height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D
  ctx.drawImage(image, 0, 0)
  image.close()
  const data = new Uint8Array(X * Y * Z * (colour ? 4 : 1))
  for (let z = 0, i = 0; z < Z; z++) {
    const px = ctx.getImageData((z % cols) * X, Math.floor(z / cols) * Y, X, Y).data
    if (colour) data.set(px, z * px.length)
    else for (let p = 0; p < px.length; p += 4) data[i++] = px[p]
  }
  return data
}

// In the worker: one message in, one out.
if (typeof document === 'undefined') {
  const worker = globalThis as unknown as Worker
  worker.onmessage = async (e: MessageEvent<Atlas>) => {
    try {
      const data = await unpack(e.data)
      worker.postMessage(data, [data.buffer])
    } catch (error) {
      worker.postMessage(String(error))
    }
  }
}
