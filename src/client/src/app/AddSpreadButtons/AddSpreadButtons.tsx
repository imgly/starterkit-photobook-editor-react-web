/**
 * CE.SDK Photobook Editor - Add Spread Buttons
 *
 * An "Add Spread" button under each spread of the book, as wide as the
 * spread. A click adds a spread of two empty pages after it. The button under
 * the jacket adds a spread before the first inside spread.
 *
 * @see https://img.ly/docs/cesdk/js/user-interface/ui-extensions/place-controls-on-canvas-fcafce/
 */

import { useLayoutEffect, useRef, useState } from 'react';
import type CreativeEditorSDK from '@cesdk/cesdk-js';

import {
  ADD_SPREAD_ANCHOR,
  addSpreadAfter,
  getAddSpreadButtons,
  onSpreadsChanged
} from '../../imgly/add-spread-buttons';
import {
  CanvasAnchorLayer,
  useScreenAnchor
} from '../CanvasAnchors/CanvasAnchors';
import buttonStyles from './AddSpreadButtons.css?inline';

/** The space around a spread that the canvas scrolls to, in screen pixels. */
const FOCUS_PADDING = 48;

/**
 * Shows an "Add Spread" button under each spread of the book. Unmount it
 * before the editor is disposed.
 */
export function AddSpreadButtons({ cesdk }: { cesdk: CreativeEditorSDK }) {
  const [buttons, setButtons] = useState(() => getAddSpreadButtons(cesdk));
  useLayoutEffect(
    () =>
      onSpreadsChanged(cesdk.engine, () =>
        setButtons(getAddSpreadButtons(cesdk))
      ),
    [cesdk]
  );

  return (
    <CanvasAnchorLayer engine={cesdk.engine}>
      <style>{buttonStyles}</style>
      {buttons.map(({ spread, label }) => (
        <AddSpreadButton
          key={spread}
          cesdk={cesdk}
          spread={spread}
          label={label}
        />
      ))}
    </CanvasAnchorLayer>
  );
}

function AddSpreadButton({
  cesdk,
  spread,
  label
}: {
  cesdk: CreativeEditorSDK;
  spread: number;
  label: string;
}) {
  const { engine } = cesdk;
  const ref = useRef<HTMLButtonElement>(null);

  useScreenAnchor(spread, ADD_SPREAD_ANCHOR, ({ x, y, rect, state }) => {
    const button = ref.current;
    if (button == null) return;
    button.hidden = state === 'Hidden' || state === 'Removed';
    button.style.transform = `translate3d(${x + rect[2] / 2}px, ${y}px, 0) translateX(-50%)`;
    button.style.width = `${rect[2]}px`;
  });

  // The keyboard focus can reach the button of a spread above or below the
  // canvas. Only the keyboard focus scrolls: a mouse click focuses the button
  // too, and a scroll between mousedown and mouseup would lose the click.
  const showFocusedSpread = (button: HTMLButtonElement) => {
    const layer = button.parentElement;
    if (layer == null || !button.matches(':focus-visible')) return;
    const shown = layer.getBoundingClientRect();
    const { top, bottom } = button.getBoundingClientRect();
    if (top < shown.top || bottom > shown.bottom) {
      void engine.scene.zoomToBlock(spread, {
        padding: FOCUS_PADDING,
        animate: false
      });
    }
  };

  return (
    // `hidden` holds until the first anchor update gives the position. The
    // updates set it from then on, and a render never writes it again.
    <button
      ref={ref}
      type="button"
      className="photobook-add-spread"
      hidden
      aria-label={label}
      onClick={() => void addSpreadAfter(cesdk, spread)}
      onFocus={(event) => showFocusedSpread(event.currentTarget)}
    >
      {/* The editor's own Plus icon. Its sprite sits in the editor's shadow
          root, next to the layer, so the reference resolves. */}
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
        <use href="#@imgly/Plus" width="16" height="16" />
      </svg>
      <span>{cesdk.i18n.translate('photobook.spread.add')}</span>
    </button>
  );
}
