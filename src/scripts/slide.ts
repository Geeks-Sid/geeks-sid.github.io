import OpenSeadragon from 'openseadragon'
import { SLIDE } from '../data/slide'

export function openSlide(element: HTMLElement, interactive: boolean) {
  return OpenSeadragon({
    element,
    drawer: 'canvas',
    showNavigationControl: false,
    mouseNavEnabled: interactive,
    keyboardNavEnabled: interactive,
    tabIndex: interactive ? 0 : -1,
    gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true },
    animationTime: interactive ? 0.7 : 0.01,
    visibilityRatio: interactive ? 0.4 : 0,
    minZoomImageRatio: interactive ? 0.8 : 0.01,
    maxZoomPixelRatio: 3,
    imageLoaderLimit: 8,
    tileSources: {
      width: SLIDE.width, height: SLIDE.height, tileSize: SLIDE.tileSize, tileOverlap: SLIDE.tileOverlap,
      minLevel: SLIDE.minLevel, maxLevel: SLIDE.maxLevel,
      getTileUrl: (level: number, x: number, y: number) => `/slide/slide_files/${level}/${x}_${y}.webp`,
    } as unknown as OpenSeadragon.TileSourceOptions,
  })
}

/** Centres the view on (x, y) and shows w across. All in slide widths. */
export function look(viewer: OpenSeadragon.Viewer, x: number, y: number, w: number) {
  viewer.viewport.fitBounds(new OpenSeadragon.Rect(x - w / 2, y - w / 2, w, w), true)
}
