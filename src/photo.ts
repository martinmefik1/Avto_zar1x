export async function resizePhoto(file: File, type: 'car' | 'avatar') {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15_000_000) throw Error()
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const avatar = type === 'avatar'
    const side = Math.min(bitmap.width, bitmap.height)
    const width = avatar ? side : bitmap.width
    const height = avatar ? side : bitmap.height
    const ratio = avatar ? Math.min(1, 256 / side) : Math.min(1, 1600 / width, 1000 / height)
    canvas.width = Math.max(1, Math.round(width * ratio))
    canvas.height = Math.max(1, Math.round(height * ratio))
    canvas
      .getContext('2d')!
      .drawImage(
        bitmap,
        (bitmap.width - width) / 2,
        (bitmap.height - height) / 2,
        width,
        height,
        0,
        0,
        canvas.width,
        canvas.height,
      )
    for (const quality of [0.86, 0.7, 0.5, 0.3]) {
      // Some Safari versions return a PNG when asked to encode WebP.
      let url = canvas.toDataURL('image/webp', quality)
      if (url.startsWith('data:image/png')) url = canvas.toDataURL('image/jpeg', quality)
      if (url.length <= (avatar ? 120000 : 380000)) return url
    }
    throw Error()
  } finally {
    bitmap.close()
  }
}
