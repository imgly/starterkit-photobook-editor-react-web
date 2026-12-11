/**
 * Design Validation Utilities
 *
 */

import type CreativeEditorSDK from '@cesdk/cesdk-js';

import type { BoundingBox } from './validation-types';
import { frameOf, getPageLocalBoundingBox, getParentPage } from './block-utils';
import {
  getPhotoURI,
  isPhotoBlock,
  isUnfilledImageSlot,
  getPhotoFill
} from './placeholders';
import { fetchImageResolution } from './photos';
import { PAGE_SLICE_TYPE } from './constants';
import { getBookPages, type BookPage } from './spreads';

type CreativeEngine = CreativeEditorSDK['engine'];

/**
 * Calculates the overlap of two elements as percentage of the first element.
 */
function getElementOverlap(
  [aX1, aY1, aX2, aY2]: BoundingBox,
  [bX1, bY1, bX2, bY2]: BoundingBox
): number {
  const overlapWidth = Math.max(0, Math.min(aX2, bX2) - Math.max(aX1, bX1));
  const overlapHeight = Math.max(0, Math.min(aY2, bY2) - Math.max(aY1, bY1));
  const areaA = (aX2 - aX1) * (aY2 - aY1);
  return areaA > 0 ? (overlapWidth * overlapHeight) / areaA : 0;
}

function getElementBoundingBox(
  engine: CreativeEngine,
  blockId: number
): BoundingBox {
  const x = engine.block.getGlobalBoundingBoxX(blockId);
  const y = engine.block.getGlobalBoundingBoxY(blockId);
  const width = engine.block.getGlobalBoundingBoxWidth(blockId);
  const height = engine.block.getGlobalBoundingBoxHeight(blockId);
  return [x, y, x + width, y + height];
}

/**
 * How much of a block may sit outside its page before it counts as
 * protruding. A full-bleed photo is deliberately larger than the page, and
 * effects grow the measured box further, so the check only reports a block
 * that leaves a tenth of itself outside.
 */
const PAGE_OVERLAP_EPSILON = 0.9;

/** Every block that holds a photo, wherever it sits in the scene. */
export function getPhotoBlocks(engine: CreativeEngine): number[] {
  return engine.block
    .findByType('graphic')
    .filter((blockId) => isPhotoBlock(engine, blockId));
}

function getRelevantBlocks(engine: CreativeEngine): number[] {
  return [
    ...engine.block.findByType('text'),
    ...engine.block.findByType('graphic')
  ];
}

/**
 * Computes each block's overlap with its own parent page. The page bounding
 * boxes are computed once per call, not once per block.
 */
function getOverlapWithParentPage(engine: CreativeEngine): Map<number, number> {
  const pageBoundingBoxes = new Map<number, BoundingBox>();
  const overlaps = new Map<number, number>();

  getRelevantBlocks(engine).forEach((blockId) => {
    const page = getParentPage(engine, blockId);
    if (page == null) return;
    let pageBoundingBox = pageBoundingBoxes.get(page);
    if (pageBoundingBox == null) {
      const pageFrame = frameOf(engine, page);
      if (pageFrame == null) return;
      pageBoundingBox = [0, 0, pageFrame.width, pageFrame.height];
      pageBoundingBoxes.set(page, pageBoundingBox);
    }

    const blockBoundingBox = getPageLocalBoundingBox(engine, blockId, page);
    if (blockBoundingBox == null) return;
    overlaps.set(blockId, getElementOverlap(blockBoundingBox, pageBoundingBox));
  });

  return overlaps;
}
/**
 * Returns blocks that are completely outside their page.
 */
export function getOutsideBlocks(engine: CreativeEngine): number[] {
  return [...getOverlapWithParentPage(engine)]
    .filter(([, overlap]) => overlap === 0)
    .map(([blockId]) => blockId);
}

/** Returns blocks that leave a meaningful part of themselves off the page. */
export function getProtrudingBlocks(engine: CreativeEngine): number[] {
  return [...getOverlapWithParentPage(engine)]
    .filter(([, overlap]) => overlap > 0 && overlap < PAGE_OVERLAP_EPSILON)
    .map(([blockId]) => blockId);
}

/**
 * Returns image blocks on bleed-enabled pages that touch a page edge but
 * stop short of running that edge's margin into the bleed. Pages without
 * enabled margins are skipped.
 */
export function getBleedShortfallBlocks(engine: CreativeEngine): number[] {
  const EDGE_EPSILON = 1;
  interface PageMargins {
    box: BoundingBox;
    margins: [number, number, number, number]; // left, top, right, bottom
  }
  const pages = new Map<number, PageMargins>();
  engine.scene.getPages().forEach((page) => {
    if (!engine.block.getBool(page, 'page/marginEnabled')) return;
    const margins: PageMargins['margins'] = [
      engine.block.getFloat(page, 'page/margin/left'),
      engine.block.getFloat(page, 'page/margin/top'),
      engine.block.getFloat(page, 'page/margin/right'),
      engine.block.getFloat(page, 'page/margin/bottom')
    ];
    if (Math.max(...margins) <= 0) return;
    pages.set(page, { box: getElementBoundingBox(engine, page), margins });
  });
  if (pages.size === 0) return [];

  const results: number[] = [];
  getRelevantBlocks(engine).forEach((blockId) => {
    if (!isPhotoBlock(engine, blockId)) return;
    const page = getParentPage(engine, blockId);
    const entry = page != null ? pages.get(page) : undefined;
    if (entry == null) return;

    const box = getElementBoundingBox(engine, blockId);
    const { box: pageBox, margins } = entry;
    // Per edge: the block touches the page edge but does not run that
    // edge's margin into the bleed. `sign` points out of the page.
    const edges: [number, number, number, number][] = [
      [box[0], pageBox[0], margins[0], -1],
      [box[1], pageBox[1], margins[1], -1],
      [box[2], pageBox[2], margins[2], 1],
      [box[3], pageBox[3], margins[3], 1]
    ];
    const short = edges.some(([value, pageEdge, margin, sign]) => {
      if (margin <= 0) return false;
      const outward = (value - pageEdge) * sign;
      return outward >= -EDGE_EPSILON && outward < margin - EDGE_EPSILON;
    });
    if (short) results.push(blockId);
  });
  return results;
}

/** Returns image blocks that share any photo URI with another block. */
export function getDuplicateImageBlocks(engine: CreativeEngine): number[] {
  const blocksByURI = new Map<string, number[]>();
  const urisByBlock = new Map<number, string[]>();
  getPhotoBlocks(engine).forEach((blockId) => {
    // Unfilled slots share the template's default image; the placeholder
    // check reports them instead.
    if (isUnfilledImageSlot(engine, blockId)) return;
    const photo = getPhotoFill(engine, blockId);
    const uris = [
      ...new Set(
        [
          photo.imageFileURI,
          ...photo.sourceSet.map((source) => source.uri)
        ].filter((uri) => uri !== '')
      )
    ];
    if (uris.length === 0) return;
    urisByBlock.set(blockId, uris);
    uris.forEach((uri) => {
      blocksByURI.set(uri, [...(blocksByURI.get(uri) ?? []), blockId]);
    });
  });
  const sharedURIs = new Set(
    [...blocksByURI.entries()]
      .filter(([, blocks]) => blocks.length > 1)
      .map(([uri]) => uri)
  );
  return [...urisByBlock.entries()]
    .filter(([, uris]) => uris.some((uri) => sharedURIs.has(uri)))
    .map(([blockId]) => blockId);
}

/**
 * How far a block must reach into a page of the book to cover it, in design
 * units. A layout block cut at the fold can end a rounding error past it.
 */
const COVER_TOLERANCE = 0.01;

/** Whether a block overlaps a page of the book. */
function coversBookPage(
  engine: CreativeEngine,
  blockId: number,
  { page, rect }: BookPage
): boolean {
  const box = getPageLocalBoundingBox(engine, blockId, page);
  if (box == null) return false;
  const pageBox: BoundingBox = [
    rect.x + COVER_TOLERANCE,
    rect.y + COVER_TOLERANCE,
    rect.x + rect.width - COVER_TOLERANCE,
    rect.y + rect.height - COVER_TOLERANCE
  ];
  return getElementOverlap(pageBox, box) > 0;
}

/**
 * Returns the pages of the book that hold no block: a page slice of a
 * spread, or a page without page slices. A block is on a page when the page
 * owns it or when it overlaps the page. The engine gives a block that
 * crosses the fold to one page only, so the facing page needs the overlap.
 */
export function getEmptyPages(engine: CreativeEngine): number[] {
  return getBookPages(engine)
    .filter((bookPage) => {
      const isOnPage = (blockId: number) =>
        engine.block.getOwningPageSlice(blockId) === bookPage.pageSlice ||
        coversBookPage(engine, blockId, bookPage);
      return !engine.block
        .getChildren(bookPage.page)
        .filter((child) => engine.block.getType(child) !== PAGE_SLICE_TYPE)
        .some(isOnPage);
    })
    .map((bookPage) => bookPage.pageSlice ?? bookPage.page);
}

/** Returns image slots that hold no photo yet. */
export function getPlaceholderImageBlocks(engine: CreativeEngine): number[] {
  return getPhotoBlocks(engine).filter((blockId) =>
    isUnfilledImageSlot(engine, blockId)
  );
}
function transformToPixel(
  fromUnit: string,
  fromValue: number,
  dpi: number
): number {
  if (fromUnit === 'Pixel') {
    return fromValue;
  }
  if (fromUnit === 'Millimeter') {
    return (fromValue * dpi) / 25.4;
  }
  // Inch
  return fromValue * dpi;
}

/**
 * Gets the image quality for a block.
 * Returns a value where < 0.7 is failed, 0.7-1 is warning, >= 1 is success.
 */
export async function getImageBlockQuality(
  engine: CreativeEngine,
  imageId: number
): Promise<number> {
  const frame = frameOf(engine, imageId);
  if (frame == null) return 1;
  const frameWidthDesignUnit = frame.width;
  const frameHeightDesignUnit = frame.height;

  const scene = engine.scene.get();
  if (scene == null) return 1;

  const pageUnit = engine.block.getEnum(scene, 'scene/designUnit');
  const pageDPI = engine.block.getFloat(scene, 'scene/dpi');

  const frameWidth = transformToPixel(pageUnit, frameWidthDesignUnit, pageDPI);
  const frameHeight = transformToPixel(
    pageUnit,
    frameHeightDesignUnit,
    pageDPI
  );

  const imageURI = getPhotoURI(engine, imageId);
  if (!imageURI) return 1;
  if (!/^(https?:|blob:|data:)/.test(imageURI)) return 1;

  try {
    const { width, height } = await fetchImageResolution(imageURI);
    const scaleX = engine.block.getCropScaleX(imageId) || 1;
    const scaleY = engine.block.getCropScaleY(imageId) || 1;

    const originalRatios = {
      width: frameWidth / (width / scaleX),
      height: frameHeight / (height / scaleY)
    };
    const coverRatio = Math.max(originalRatios.width, originalRatios.height);
    return 1 / coverRatio;
  } catch (error) {
    // An unloadable image cannot be measured and passes this check.
    console.warn('Measuring an image resolution failed:', error);
    return 1;
  }
}
