/**
 * CE.SDK Photobook Editor - Screen Anchors
 *
 * Tracks points of blocks on screen with one screen anchor subscription,
 * and hands each update to the handler of its anchor. It draws nothing, so
 * every UI framework can place its own elements with it.
 *
 * @see https://img.ly/docs/cesdk/js/user-interface/ui-extensions/place-controls-on-canvas-fcafce/
 */

import type CreativeEditorSDK from '@cesdk/cesdk-js';
import type { ScreenAnchor, ScreenAnchorUpdate } from '@cesdk/engine';

type CreativeEngine = CreativeEditorSDK['engine'];

/** A point in the block frame from 0 to 1, with an offset in screen pixels. */
export interface AnchorPoint {
  x: number;
  y: number;
  offsetX?: number;
  offsetY?: number;
}

export interface ScreenAnchors {
  track(
    block: number,
    point: AnchorPoint,
    onUpdate: (update: ScreenAnchorUpdate) => void
  ): () => void;
  /** Stops the subscription. Call it before the editor is disposed. */
  dispose(): void;
}

export function createScreenAnchors(
  engine: CreativeEngine,
  beforeUpdates?: () => void
): ScreenAnchors {
  const handlers = new Map<
    ScreenAnchor,
    (update: ScreenAnchorUpdate) => void
  >();
  const unsubscribe = engine.block.onScreenAnchorsChanged((updates) => {
    beforeUpdates?.();
    // The updates hold the anchors of every subscriber, not only these.
    for (const update of updates) handlers.get(update.anchor)?.(update);
  });

  return {
    track(block, { x, y, offsetX = 0, offsetY = 0 }, onUpdate) {
      const anchor = engine.block.addScreenAnchor(
        block,
        x,
        y,
        offsetX,
        offsetY
      );
      // The engine ends an anchor itself after it sent `Removed`, and
      // removing it again throws.
      let ended = false;
      handlers.set(anchor, (update) => {
        if (update.state === 'Removed') ended = true;
        onUpdate(update);
      });
      return () => {
        handlers.delete(anchor);
        if (!ended) engine.block.removeScreenAnchor(anchor);
      };
    },
    dispose: unsubscribe
  };
}
