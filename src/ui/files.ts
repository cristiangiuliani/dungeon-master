/** Saves a text file in the device's downloads. */
export function downloadFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

/** The files chosen in a file input, each with its text; the input is cleared for the next choice. */
export async function chosenFiles(input: HTMLInputElement): Promise<{ name: string; text: string }[]> {
  const files = [...(input.files ?? [])]
  input.value = ''
  return Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text() })))
}
