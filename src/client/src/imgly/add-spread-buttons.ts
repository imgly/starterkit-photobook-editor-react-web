/**
 * CE.SDK Photobook Editor - Add Spread Buttons
 *
 * What the "Add Spread" button under each spread shows and does, without
 * its rendering. The kit renders the buttons with React in
 * `app/AddSpreadButtons`.
 */

import type CreativeEditorSDK from '@cesdk/cesdk-js';

import { addBookSpread } from './add-spread';
import type { AnchorPoint } from './screen-anchors';
import { isJacket } from './spreads';

type CreativeEngine = CreativeEditorSDK['engine'];

export const ADD_SPREAD_ANCHOR: AnchorPoint = { x: 0, y: 1, offsetY: 24 };

export interface AddSpreadButton {
  spread: number;
  label: string;
}

export function getAddSpreadButtons(
  cesdk: CreativeEditorSDK
): AddSpreadButton[] {
  let number = 0;
  return cesdk.engine.scene.getPages().map((spread) => {
    if (isJacket(cesdk.engine, spread)) {
      return {
        spread,
        label: cesdk.i18n.translate('photobook.spread.addAfterCover')
      };
    }
    number += 1;
    return {
      spread,
      label: cesdk.i18n.translate('photobook.spread.addAfter', { number })
    };
  });
}

export function onSpreadsChanged(
  engine: CreativeEngine,
  onChange: () => void
): () => void {
  let spreads = engine.scene.getPages().join();
  return engine.event.subscribe([], () => {
    const next = engine.scene.getPages().join();
    if (next === spreads) return;
    spreads = next;
    onChange();
  });
}

export function addSpreadAfter(
  cesdk: CreativeEditorSDK,
  spread: number
): Promise<number> {
  const { engine } = cesdk;
  return addBookSpread(
    engine,
    (index) => cesdk.actions.run('page.addSpread', { index }),
    engine.scene.getPages().indexOf(spread) + 1
  );
}
