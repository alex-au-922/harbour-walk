// A caption travels with the PNG without drawing a watermark over the view.
// Use ASCII for the PNG tEXt chunk so simple file inspectors can read it.
export const photoCredit = [
  'Victoria Harbour Walk - interactive composite. Resized, reprojected, colour graded and blended.',
  'Night view of Hong Kong from Tsim Sha Tsui - Przemek Jaczewski, 2016, CC BY 3.0',
  'https://creativecommons.org/licenses/by/3.0/',
  'https://commons.wikimedia.org/wiki/File:Night_view_of_Hong_Kong_from_Tsim_Sha_Tsui.jpg',
  'View of Wan Chai from Tsim Sha Tsui at night and View of Central and Sheung Wan from Kowloon Public Pier at night 1 - Alexey Komarov, 2024, CC BY 4.0',
  'https://creativecommons.org/licenses/by/4.0/',
  'https://commons.wikimedia.org/wiki/File:2024-12-27_View_of_Wan_Chai_from_Tsim_Sha_Tsui_at_night.jpg',
  'https://commons.wikimedia.org/wiki/File:2024-12-27_View_of_Central_and_Sheung_Wan_from_Kowloon_Public_Pier_at_night_1.jpg',
].join('\n')

function caption(textCredit = photoCredit) {
  const text = new TextEncoder().encode('tEXtDescription\0' + textCredit)
  const bytes = new Uint8Array(text.length + 8)
  const header = new DataView(bytes.buffer)
  header.setUint32(0, text.length - 4)
  bytes.set(text, 4)
  let crc = 0xffffffff
  for (const b of text) {
    crc ^= b
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  header.setUint32(bytes.length - 4, crc ^ 0xffffffff)
  return bytes
}
const credit = caption()
// The browser's PNG encoder puts the 13-byte IHDR immediately after the signature.
export function postcard(blob: Blob, source?: string) {
  if (blob.type !== 'image/png' || blob.size < 45) return blob
  return new Blob([blob.slice(0, 33), source ? caption(source) : credit, blob.slice(33)], { type: blob.type })
}
