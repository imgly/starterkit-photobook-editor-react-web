/**
 * CE.SDK Photobook Editor - Canvas Anchors
 *
 * Places React elements over the canvas at points of blocks, with the
 * screen anchors of `imgly/screen-anchors.ts`.
 *
 * @see https://img.ly/docs/cesdk/js/user-interface/ui-extensions/place-controls-on-canvas-fcafce/
 */

import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode
} from 'react';
import { createPortal } from 'react-dom';
import type CreativeEditorSDK from '@cesdk/cesdk-js';
import type { ScreenAnchorUpdate } from '@cesdk/engine';

import {
  createScreenAnchors,
  type AnchorPoint,
  type ScreenAnchors
} from '../../imgly/screen-anchors';
import layerStyles from './CanvasAnchors.css?inline';

type CreativeEngine = CreativeEditorSDK['engine'];

const ScreenAnchorsContext = createContext<ScreenAnchors | null>(null);

/**
 * Renders its children in a layer over the canvas. The layer sits right
 * after the canvas element, so the editor's menus and bars stay above it.
 */
export function CanvasAnchorLayer({
  engine,
  children
}: {
  engine: CreativeEngine;
  children: ReactNode;
}) {
  const [element] = useState(() => {
    const layer = document.createElement('div');
    layer.className = 'photobook-canvas-anchors';
    return layer;
  });
  const [anchors, setAnchors] = useState<ScreenAnchors | null>(null);

  // A layout effect, so that its cleanup runs before the editor component
  // disposes the engine in its own effect.
  useLayoutEffect(() => {
    // The editor moves the canvas element when it shows the scene, so attach
    // the layer again when it is no longer next to the canvas element.
    const attach = () => {
      const canvas = engine.element;
      if (canvas != null && element.previousElementSibling !== canvas) {
        canvas.after(element);
      }
    };
    attach();
    const created = createScreenAnchors(engine, attach);
    setAnchors(created);
    return () => {
      created.dispose();
      element.remove();
    };
  }, [engine, element]);

  if (anchors == null) return null;
  return createPortal(
    <ScreenAnchorsContext.Provider value={anchors}>
      <style>{layerStyles}</style>
      {children}
    </ScreenAnchorsContext.Provider>,
    element
  );
}

/**
 * Tracks a point of a block on screen, for an element inside a
 * `CanvasAnchorLayer`.
 *
 * `onUpdate` gets the position in the frame that the engine drew. Write it
 * to the element there, not through React state, otherwise the element moves
 * one frame after the canvas.
 */
export function useScreenAnchor(
  block: number,
  { x, y, offsetX = 0, offsetY = 0 }: AnchorPoint,
  onUpdate: (update: ScreenAnchorUpdate) => void
): void {
  const anchors = useContext(ScreenAnchorsContext);
  if (anchors == null) {
    throw new Error('useScreenAnchor needs a CanvasAnchorLayer above it.');
  }
  const latestOnUpdate = useRef(onUpdate);
  useLayoutEffect(() => {
    latestOnUpdate.current = onUpdate;
  });

  useLayoutEffect(
    () =>
      anchors.track(block, { x, y, offsetX, offsetY }, (update) =>
        latestOnUpdate.current(update)
      ),
    [anchors, block, x, y, offsetX, offsetY]
  );
}
