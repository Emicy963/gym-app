const MAX_SIDE = 1280

/** O tamanho final, sem nunca aumentar a foto. */
export function fitWithin(width: number, height: number, max = MAX_SIDE): [number, number] {
  const scale = Math.min(1, max / Math.max(width, height))
  return [Math.round(width * scale), Math.round(height * scale)]
}

/**
 * Reduz a foto e devolve-a como JPEG em base64. Desenhá-la de novo também deita fora os metadados
 * do ficheiro, incluindo a localização, que assim nunca saem do telemóvel.
 */
export async function shrinkPhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = fitWithin(image.width, image.height)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas.toDataURL('image/jpeg', 0.82).split(',')[1]
}
