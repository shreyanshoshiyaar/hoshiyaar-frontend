// Lesson pictures uploaded as PNG are often full-size originals (some 6-7 MB). For students, ask Cloudinary for a
// light copy instead: best format for the phone (WebP/AVIF), auto quality, at most 1200 px wide. Transparent
// backgrounds stay transparent, and the original file is untouched (the admin Content Editor keeps original links).
// Only plain links (.../image/upload/v123/name.png) are changed: a link that already has Cloudinary settings
// (a crop, for example) is left as it is, because adding a resize in front would change what those settings do.
const PLAIN_PNG = /https:\/\/res\.cloudinary\.com\/([A-Za-z0-9_-]+)\/image\/upload\/(v\d+\/[^\s"'?#)\\]+\.png)(?![\w?#])/gi;
const LIGHT = 'f_auto,q_auto,w_1200,c_limit';

export const lightImageUrl = (url) =>
  typeof url === 'string' ? url.replace(PLAIN_PNG, (_, cloud, rest) => `https://res.cloudinary.com/${cloud}/image/upload/${LIGHT}/${rest}`) : url;

/** Any plain Cloudinary picture link (png, jpg, webp...) at most `width` px wide, best format, auto quality.
 *  Links that already carry Cloudinary settings, or that are not Cloudinary, are returned unchanged. */
export const sizedImageUrl = (url, width) => (typeof url === 'string'
  ? url.replace(/^https:\/\/res\.cloudinary\.com\/([A-Za-z0-9_-]+)\/image\/upload\/(v\d+\/[^\s"'?#]+\.(?:png|jpe?g|webp))$/i,
    (_, cloud, rest) => `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,w_${width},c_limit/${rest}`)
  : url);

/** The same lesson data with PNG picture links swapped for light copies (data from the server, so plain JSON) */
export const withLightImages = (data) => {
  if (!data || typeof data !== 'object') return data;
  const text = JSON.stringify(data);
  if (!/\.png/i.test(text)) return data;
  const swapped = lightImageUrl(text);
  return swapped === text ? data : JSON.parse(swapped);
};
