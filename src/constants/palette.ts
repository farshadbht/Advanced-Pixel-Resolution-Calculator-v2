// Classic 3x10 MS Paint color swatch grid (30 swatches)
export const CLASSIC_PAINT_PALETTE: string[] = [
  // Row 1: Primary & dark tones
  '#000000', '#7F7F7F', '#880015', '#ED1C24', '#FF7F27',
  '#FFF200', '#22B14C', '#00A2E8', '#3F48CC', '#A349A4',
  // Row 2: Light & pastel tones
  '#FFFFFF', '#C3C3C3', '#B97A57', '#FFAEC9', '#FFC90E',
  '#EFE4B0', '#B5E61D', '#99D9EA', '#7092BE', '#C8BFE7',
  // Row 3: Extended studio tones (matching 3x10 diagram)
  '#2F3640', '#57606F', '#B33939', '#FF5252', '#FF9F1A',
  '#FFD32A', '#05C46B', '#0FBcf9', '#3C40C6', '#8E44AD',
];

export interface ShortcutEntry {
  keys: string;
  action: string;
  category: string;
}

export const SHORTCUT_KEYS_LIST: ShortcutEntry[] = [
  { keys: 'Ctrl + N', action: 'Create a new canvas', category: 'File' },
  { keys: 'Ctrl + O', action: 'Open an existing image file', category: 'File' },
  { keys: 'Ctrl + S', action: 'Save the current image', category: 'File' },
  { keys: 'Ctrl + E', action: 'Open Canvas Properties', category: 'File' },
  { keys: 'Ctrl + Z', action: 'Undo the last action', category: 'Editing' },
  { keys: 'Ctrl + Y', action: 'Redo the previously undone action', category: 'Editing' },
  { keys: 'Ctrl + X', action: 'Cut the active selection', category: 'Clipboard' },
  { keys: 'Ctrl + C', action: 'Copy the active selection', category: 'Clipboard' },
  { keys: 'Ctrl + V', action: 'Paste from clipboard', category: 'Clipboard' },
  { keys: 'Ctrl + A', action: 'Select the entire canvas', category: 'Selection' },
  { keys: 'Delete', action: 'Delete the active selection', category: 'Selection' },
  { keys: 'Enter', action: 'Commit Select by Resolution preview (or Polygon)', category: 'Select by Resolution' },
  { keys: 'Esc', action: 'Cancel Select by Resolution preview / active menu', category: 'Select by Resolution' },
  { keys: 'Arrow Keys', action: 'Nudge Select by Resolution box or selection by 1px', category: 'Select by Resolution' },
  { keys: 'Ctrl + W', action: 'Open Resize modal', category: 'Image' },
  { keys: 'Ctrl + R', action: 'Toggle Rulers', category: 'View' },
  { keys: 'Ctrl + G', action: 'Toggle Gridlines', category: 'View' },
  { keys: 'F11', action: 'Toggle Full screen mode', category: 'View' },
];
