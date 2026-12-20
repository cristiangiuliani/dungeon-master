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

/**
 * Copies text to the clipboard. The clipboard API needs a secure page (https or localhost), and the
 * tablet opens the dev server by its LAN address over http, so an old-style copy is the fallback.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (window.isSecureContext && navigator.clipboard) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall back below
  }
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
  }
}
