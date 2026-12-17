/**
 * CE.SDK Photobook Editor - Color Schemes
 */

import type CreativeEditorSDK from '@cesdk/cesdk-js';

type CreativeEngine = CreativeEditorSDK['engine'];

/**
 * Activates the value set at `index` and then detaches every color variable,
 * because a bound color locks its color picker.
 */
export function applyColorScheme(engine: CreativeEngine, index: number): void {
  const set = engine.variable.findAllValueSets()[index];
  if (set != null) engine.variable.setActiveValueSet(set);
  for (const key of engine.variable.findAllOfType('Color')) {
    engine.variable.detachUses(key);
  }
}
