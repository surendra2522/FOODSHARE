/**
 * Client-side image compression & resizing utility for FoodShareAI.
 * Resizes images to max 1280px width/height and compresses to ~0.75 JPEG quality.
 * Reduces 5MB+ high-resolution camera photos to ~100-200KB before uploading to Firebase Storage.
 */
export async function compressImage(file, maxWidth = 1280, maxHeight = 1280, quality = 0.75) {
  if (!file || !(file instanceof Blob || file instanceof File)) {
    return file;
  }

  // Only compress raster images
  if (file.type && !file.type.startsWith('image/')) {
    return file;
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Skip compression if already small enough
        if (width <= maxWidth && height <= maxHeight && file.size <= 250 * 1024) {
          return resolve(file);
        }

        // Calculate aspect-ratio scaling
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              return resolve(file);
            }
            const safeName = (file.name || 'food_photo.jpg').replace(/\.[^/.]+$/, '') + '.jpg';
            const compressedFile = new File([blob], safeName, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = event.target.result;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}
