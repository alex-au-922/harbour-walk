const icons: Record<string, string> = {
  map:'<path d="M3 7l8-4 10 4 8-4v22l-8 4-10-4-8 4ZM11 3v22M21 7v22"/>',
  overhead:'<path d="m16 3 14 7-14 7-14-7ZM2 16l14 7 14-7M2 22l14 7 14-7"/>',
  sun:'<circle cx="16" cy="16" r="6.25"/><path d="M16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3m0-20-3 3M9 23l-3 3"/>',
  moon:'<path d="M28 21A13 13 0 1 1 11 4a13 13 0 0 0 17 17ZM22 3v9m-4-4h8"/>',
  search:'<circle cx="13.5" cy="13.5" r="9.5"/><path d="m21 21 8 8"/>',
  wardrobe: '<path d="M11 5q5 6 10 0l9 5-4 7-4-2v12H10V15l-4 2-4-7z"/><path d="M16 8v19"/>',
  peace: '<path d="M9 19 5 7q-.8-3.5 2.4-3.4Q9 3.5 10 6l5 10 5-12q1-2.7 3.5-1.5 1.8 1 .9 3.8l-3.1 10.4Q28 14.5 27 20l-2 5q-1.9 5-9 5-7-.6-9-6l-2-4q-1.2-3.5 1.7-3.8 2.3-.1 5.4 5M15 16q1-2 3-1l4 2.4q2.5 2-1 4L18 21q1.6 2.4.8 4"/>',
  point: '<path d="M4 16V8h3m0 8v10H4m3-10c0-2 3-5 5-7h14q5 0 2 4l-8 1 2 2v2l-1 2v2l-1 2c0 2-1 3-4 3H9L7 25M15 14h5"/>',
  heart: '<path d="M16 28S3 20 3 11a7 7 0 0 1 13-3 7 7 0 0 1 13 3c0 9-13 17-13 17Z"/>',
  bow: '<circle cx="24" cy="13" r="4"/><path d="M4 29 7 12q1-4 5-3l6 2m-5 3 3 9 7 1M7 18l4 11M21 3l-4 1m11 0 1 3"/>',
  cheer: '<circle cx="16" cy="10" r="4"/><path d="M4 4c1 10 6 13 12 13S27 14 28 4M11 16v13m10-13v13M7 6l2 3M25 6l-2 3"/>',
  dance: '<circle cx="16" cy="6" r="3"/><path d="m4 10 10 3 8-1 5-8M16 13l-2 7 7 3 1 6M14 20l-3 6-6-2M3 16l4 1m17 1 4-2"/>',
  clap: '<path d="m6 25-3-10q-.3-3 2.4-2l3.3 4.4L10 8q1.6-3 3.5-.8L13 16l5-7q3.5-2 3 1.7l-5 9 4.8-1q3 0 2.2 2.5L15 29l-5 1zM23 12l4-2 1 2-2 4 2 1q2 1.5 0 4l-7 7M4 6l-2-2m14 0 1-2M6 10H3"/>',
  ahead:'<path d="m13 6 10 10-10 10"/>',
  back:'<path d="M5 16h22M15 6 5 16l10 10"/>',
  north:'<path d="M16 2 28 29l-12-6-12 6Z"/><path fill="currentColor" d="M16 2v21L4 29Z"/>',
  pin:'<path d="M16 30c11-10 11-16 11-17a11 11 0 1 0-22 0c0 4 4 11 11 17Z"/><circle cx="16" cy="13" r="3.8"/>',
  boat:'<path d="M6 15V9h20v6M12 9V4h8v5M7 24l-4-7 13-5 13 5-4 7M16 13v10M2 27q3 3 7 0 4-3 7 0t7 0q3-3 7 0"/>',
  fir: '<path d="M16 2 8.7 12h3.4L5 19.5h4.7l-6 7h24.6l-6-7H27L19.9 12h3.4L16 2ZM16 26.5v4M10 16.4q4.2 1 10.6-3.7M20.3 19.6q-4.5 3-10 3"/>',
  star: '<path d="m16 1 2.9 6.4 7 .6-5.3 4.8 1.7 6.7L16 16l-6.3 3.5 1.7-6.7L6.1 8l7-.6Z M1.6 22q3.3 3.8 8 1t8 0 7.7.2L30 21M1.6 27.6q3.3 3.8 8 1t8 0 7.7.2L30 26.6"/>',
  person: '<circle cx="12" cy="9" r="5.3"/><path d="M2 27v-3c0-8 20-8 20 0v3ZM26 9v12m-5.5-6h11"/>',
  camera:
    '<path d="M3 9h5l2.7-4h10.6l2.5 4H29a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2Z"/><circle cx="16" cy="17" r="6.1"/>',
  muted: '<path d="M2.5 10.5h6L16 4v24l-7.5-6.5h-6ZM22 12l8 8m-8 0 8-8"/>',
  sound: '<path d="M2.5 10.5h6L16 4v24l-7.5-6.5h-6ZM21 10q6 6 0 12m4-17q10 11 0 22"/>',
  help: '<path stroke-width="3" d="M9 10c0-9 14-10 14-1 0 6-7 6-7 11"/><circle cx="16" cy="27" r="1.2" fill="currentColor"/>',
  mouse: '<rect x="6.4" y="1.7" width="19.2" height="28.6" rx="9.6"/><path d="M16 2v11m-9 0h18"/>',
  close: '<path d="m7 7 18 18M7 25 25 7"/>',
  jump: '<path d="M6 15 16 5l10 10M16 5v18M5 27h22"/>',
  eye: '<path d="M2 16Q16-4 30 16Q16 36 2 16Z"/><circle cx="16" cy="16" r="5"/>',
  wave: '<g stroke-width="1.6"><path d="M8 16l2-11c.5-3 4-2.4 3.7.4L13 13l3-10c1-3 4-2 3.6.9L17.4 14l3.9-7c1.6-2.5 4.5-1 3.3 2l-4 9 4-3c3-2 5 .3 2.8 3L20 27C15 33 6 30 4.5 23L2 12.5c-.7-3.4 2.7-4 3.8-1.1L8 16Z" transform="rotate(16 16 16) scale(.9) translate(1 3)"/><path d="M23 2q6 1 7 7M24 5q2 .5 3 3M1 22q1 6 6 8"/></g>',
  spark:
    '<g stroke-width="1.5"><path d="M16 12Q16 5 12 2M12 13Q8 8 2 9M11 17Q4 17 2 22m10-2q-3 3-3 8m7-8 1 10m2-11q4 1 7 7m-5-10q5-2 9 2M20 12q2-5 7-6"/><path d="M6 4 7 5m13-3-.5 2M29 11h1M4 15H3m19 13 .5 1m6-8 .8.6M5 25 4 26"/></g>',
}
export function icon(id: string) {
  return (
    '<svg viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    icons[id] +
    '</svg>'
  )
}
export function drawIcons() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) el.innerHTML = icon(el.dataset.icon!)
}
