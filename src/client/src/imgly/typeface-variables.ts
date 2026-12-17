/**
 * CE.SDK Photobook Editor - Shared Typefaces
 */

import type CreativeEditorSDK from '@cesdk/cesdk-js';

type CreativeEngine = CreativeEditorSDK['engine'];

const TEXT_TYPE = '//ly.img.ubq/text';
const TYPEFACE_PROPERTY = 'text/typeface';
const VARIABLE_PREFIX = 'photobook/typeface/';

export const TYPEFACE_LIBRARY_PANEL_ID = 'ly.img.panel.variableLibrary';

/**
 * The key keeps the typeface name the book was made with, so a layout text in
 * that typeface joins its group after the reader picked another typeface.
 */
export function typefaceVariableKey(name: string): string {
  return `${VARIABLE_PREFIX}${name}`;
}

export function getTypefaceVariable(
  engine: CreativeEngine,
  block: number
): string | null {
  if (engine.block.getType(block) !== TEXT_TYPE) return null;
  return engine.block.getVariableBinding(block, TYPEFACE_PROPERTY);
}

/**
 * Binds each text to the variable of its typeface. A bound typeface sets the
 * whole text, so a text in more than one typeface stays unbound and keeps its
 * typefaces. So does a text whose typeface the engine cannot read.
 */
export function bindTextTypefaces(
  engine: CreativeEngine,
  blocks: number[] = engine.block.findByType(TEXT_TYPE)
): void {
  blocks.forEach((block) => {
    if (engine.block.getType(block) !== TEXT_TYPE) return;
    if (getTypefaceVariable(engine, block) != null) return;
    try {
      if (engine.block.getTypefaces(block).length > 1) return;
      const typeface = engine.block.getTypeface(block);
      const key = typefaceVariableKey(typeface.name);
      if (!engine.variable.findAllOfType('Typeface').includes(key)) {
        engine.variable.setTypeface(key, typeface);
      }
      engine.block.setVariableBinding(block, TYPEFACE_PROPERTY, key);
    } catch (error) {
      console.warn('Binding the text typeface failed:', error);
    }
  });
}

/**
 * The library sets the variable it was opened for, so it must follow the
 * selection, otherwise a pick changes the previously selected text.
 *
 * @returns The function that stops following the selection.
 */
export function followSelectionWithTypefaceLibrary(
  cesdk: CreativeEditorSDK
): () => void {
  const { engine } = cesdk;
  return engine.block.onSelectionChanged(() => {
    const state = cesdk.panels.getState(TYPEFACE_LIBRARY_PANEL_ID);
    if (state.status === 'closed') return;
    const selection = engine.block.findAllSelected();
    const [selected] = selection;
    const variable =
      selection.length === 1 && selected != null
        ? getTypefaceVariable(engine, selected)
        : null;
    if (variable == null) {
      cesdk.panels.close(TYPEFACE_LIBRARY_PANEL_ID);
    } else if (variable !== state.payload?.variable) {
      cesdk.panels.open(TYPEFACE_LIBRARY_PANEL_ID, { payload: { variable } });
    }
  });
}
