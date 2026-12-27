// Simple line icons, drawn with the same thick black stroke as the borders.
export const ICONS = {
  back: '<path d="M20 12H5M11 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  next: '<path d="M4 12h15M13 5l7 7-7 7"/>',
  replay: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 3v5h5"/>',
  sound:
    '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-6h4v6"/>',
  pencil: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13.5 6.5l4 4"/>',
  brush:
    '<path d="M20.5 3.5L12 12"/><path d="M12 11.5c-3.5-1.5-6 .5-6 3.5 0 2.5-1.5 3.5-3 4 3.5 2.5 9.5 2 10.5-2.5.4-2-.1-4-1.5-5z" fill="currentColor"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  stop: '<rect x="6" y="6" width="12" height="12" fill="currentColor"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="1.5"/><path d="M6 10h1M10 10h1M14 10h1M18 10h0M7 14h10"/>',
  math: '<path d="M7 3.5v7M3.5 7h7M13.5 7h7M5 15.5l4 4M9 15.5l-4 4M13.5 15.5h7M13.5 19.5h7"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>',
};

export type IconName = keyof typeof ICONS;
