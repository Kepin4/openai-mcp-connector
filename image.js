import sharp from 'sharp';
import { SIZE_LIMITS } from './openai.js';

export const MAX_PIXELS = 40_000_000;
const FORMATS = { png: 'png', jpeg: 'jpg', webp: 'webp' };

// Every file is decoded through here, so none can expand past MAX_PIXELS in memory.
const open = (bytes) => sharp(bytes, { limitInputPixels: MAX_PIXELS });
const dataUrl = (png) => `data:image/png;base64,${png.toString('base64')}`;

// The picture as it is displayed: a phone photo's EXIF rotation is applied.
export async function loadImage(bytes) {
  const { data, info } = await open(bytes).autoOrient().png().toBuffer({ resolveWithObject: true });
  return { png: data, width: info.width, height: info.height };
}

// Size to ask OpenAI for: the original's shape within its limits, sides in multiples of 16. null beyond 3:1.
export function workSize(width, height) {
  if (Math.max(width, height) > 3 * Math.min(width, height)) return null;
  const scale = Math.sqrt(Math.min(Math.max(width * height, SIZE_LIMITS.min), SIZE_LIMITS.max) / (width * height));
  let w = Math.round((width * scale) / 16) * 16;
  let h = Math.round((height * scale) / 16) * 16;
  // Rounding can leave the size just outside the limits: raise the short side or trim the long one.
  w = Math.max(w, Math.ceil(h / 48) * 16);
  h = Math.max(h, Math.ceil(w / 48) * 16);
  while (w * h > SIZE_LIMITS.max) if (w >= h) w -= 16; else h -= 16;
  while (w * h < SIZE_LIMITS.min) if (w <= h) w += 16; else h += 16;
  return { width: w, height: h };
}

// box is in percent from the top-left. The result covers it, in whole pixels.
export function boxPixels(box, width, height) {
  const left = Math.min(width - 1, Math.floor((box.x / 100) * width));
  const top = Math.min(height - 1, Math.floor((box.y / 100) * height));
  const right = Math.min(width, Math.ceil(((box.x + box.width) / 100) * width));
  const bottom = Math.min(height, Math.ceil(((box.y + box.height) / 100) * height));
  return { left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
}

export const resizeTo = (png, width, height) => open(png).resize(width, height, { fit: 'fill' }).png().toBuffer();

// The picture at the size OpenAI will work at and, with a box, a mask that is transparent inside it.
export async function editInputs(png, { width, height }, box) {
  const image = dataUrl(await resizeTo(png, width, height));
  if (!box) return { image };
  const rgba = Buffer.alloc(width * height * 4, 255);
  const rect = boxPixels(box, width, height);
  for (let y = rect.top; y < rect.top + rect.height; y++) {
    for (let x = rect.left; x < rect.left + rect.width; x++) rgba[(y * width + x) * 4 + 3] = 0;
  }
  const mask = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
  return { image, mask: dataUrl(mask) };
}

const rgba = (png) => open(png).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const fromRgba = (data, width, height) => sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();

// Only rect comes from the model's picture, and nothing outside it is touched. The model's tones never
// match exactly, so the patch fades in from the box edge, except where that edge is the picture's own.
export async function pasteBox(original, result, rect) {
  const base = await rgba(original);
  const { width, height } = base.info;
  const patch = await rgba(await resizeTo(result, width, height));
  const feather = Math.min(48, Math.round(Math.min(rect.width, rect.height) / 10));
  const right = rect.left + rect.width;
  const bottom = rect.top + rect.height;
  for (let y = rect.top; y < bottom; y++) {
    for (let x = rect.left; x < right; x++) {
      const inwards = Math.min(
        rect.left ? x - rect.left : Infinity,
        rect.top ? y - rect.top : Infinity,
        right < width ? right - 1 - x : Infinity,
        bottom < height ? bottom - 1 - y : Infinity,
      );
      const share = Math.min(1, (inwards + 1) / (feather + 1));
      for (let i = (y * width + x) * 4, k = 0; k < 4; k++, i++) {
        base.data[i] = Math.round(base.data[i] + (patch.data[i] - base.data[i]) * share);
      }
    }
  }
  return fromRgba(base.data, width, height);
}

// The model leaves the subject at alpha 253 and redraws it brighter. With the original, its size and
// colours are restored. The colour shift is global because the redraw sits a few pixels off.
export async function finishCutout(cut, original) {
  const base = original && (await rgba(original));
  const out = await rgba(base ? await resizeTo(cut, base.info.width, base.info.height) : cut);
  const { data, info } = out;
  for (let i = 3; i < data.length; i += 4) if (data[i] >= 250) data[i] = 255;
  for (let k = 0; base && k < 3; k++) {
    let n = 0, sumWas = 0, sumNow = 0, squareWas = 0, squareNow = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] !== 255) continue;
      const was = base.data[i + k];
      const now = data[i + k];
      n++;
      sumWas += was;
      sumNow += now;
      squareWas += was * was;
      squareNow += now * now;
    }
    if (!n) break;
    const meanWas = sumWas / n;
    const meanNow = sumNow / n;
    const spread = squareNow / n - meanNow ** 2;
    const gain = spread > 0 ? Math.sqrt(Math.max(0, squareWas / n - meanWas ** 2) / spread) : 1;
    for (let i = k; i < data.length; i += 4) data[i] = Math.max(0, Math.min(255, Math.round((data[i] - meanNow) * gain + meanWas)));
  }
  return fromRgba(data, info.width, info.height);
}

export async function convert(bytes, { width, height, fit = 'inside', format }) {
  const source = await loadImage(bytes);
  const ext = format ?? FORMATS[(await open(bytes).metadata()).format] ?? 'png';
  // With one side given the other follows, and can be far larger than the one asked for.
  const other = width ? (width * source.height) / source.width : (height * source.width) / source.height;
  if (Boolean(width) !== Boolean(height) && (width || height) * other > MAX_PIXELS) {
    throw new Error(`The result would be over ${MAX_PIXELS / 1e6} megapixels. Ask for a smaller size.`);
  }
  let image = open(source.png);
  if (width || height) image = image.resize({ width, height, fit });
  if (ext === 'jpg') image = image.flatten({ background: '#ffffff' });
  // No quality for png: sharp would reduce it to a colour palette.
  const { data, info } = await image
    .toFormat(ext === 'jpg' ? 'jpeg' : ext, ext === 'png' ? {} : { quality: 90 })
    .toBuffer({ resolveWithObject: true });
  return { bytes: data, ext, width: info.width, height: info.height };
}

// Small copy of an image, returned beside its link so Claude can see what it made.
export async function preview(bytes) {
  const small = await open(bytes).resize(512, 512, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  return small.toString('base64');
}
