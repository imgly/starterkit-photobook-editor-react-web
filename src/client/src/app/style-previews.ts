/**
 * CE.SDK Photobook Editor - Style Previews
 */

import type { LayoutFormat, PhotobookStyleId } from '../imgly';
import { DEMO_ASSETS_URL } from '../imgly/demo-assets';

export type PreviewView = 'closed' | 'front' | 'open' | 'lying' | 'detail';

export interface PreviewScheme {
  name: string;
  accent: string;
}

/**
 * The index of a scheme names its stills and its value set in the style
 * scene, so the schemes keep the order of the scene's value sets.
 */
export interface StylePreviews {
  views: PreviewView[];
  books: Record<string, { schemes: PreviewScheme[] }>;
}

const book = (style: PhotobookStyleId, format: LayoutFormat) =>
  `${style}-${format}`;

export async function loadStylePreviews(): Promise<StylePreviews> {
  const response = await fetch(`${DEMO_ASSETS_URL}/previews.json`);
  if (!response.ok) {
    throw new Error(`The style previews did not load: ${response.status}`);
  }
  return (await response.json()) as StylePreviews;
}

export function stylePreviewSchemes(
  previews: StylePreviews,
  style: PhotobookStyleId,
  format: LayoutFormat
): PreviewScheme[] {
  return previews.books[book(style, format)]?.schemes ?? [];
}

export function stylePreviewURL(
  style: PhotobookStyleId,
  format: LayoutFormat,
  scheme: number,
  view: PreviewView
): string {
  return `${DEMO_ASSETS_URL}/previews/${book(
    style,
    format
  )}/${scheme}-${view}.webp`;
}
