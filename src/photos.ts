import { type Square } from './model'
import { $, all, dialog } from './ui'
import { card, hooks } from './store'
import { icon } from './art'

function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const db = indexedDB.open('daub-photos', 1)
    db.onupgradeneeded = () => db.result.createObjectStore('images')
    db.onsuccess = () => resolve(db.result)
    db.onerror = () => reject(db.error)
  })
}
export async function photo(key: string, data?: string) {
  const db = await database()
  try {
    return await new Promise<string>((resolve, reject) => {
      const tx = db.transaction('images', data ? 'readwrite' : 'readonly')
      const store = tx.objectStore('images')
      const request = data ? store.put(data, key) : store.get(key)
      tx.oncomplete = () => resolve(data || request.result)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
export function photoPanel(t: Square) {
  const el = $('#photo-controls')
  el.innerHTML = `<label class="box image-label">${icon('photo')} ${t.photo ? 'Replace' : 'Add'} photo<input type="file" accept="image/png,image/jpeg,image/webp,image/avif"></label><button type="button" class="plain" id="remove-photo" ${t.photo ? '' : 'hidden'}>Remove photo</button><p class="note">Photos stay on this device.</p>`
  const input = $<HTMLInputElement>('input', el),
    btn = $<HTMLButtonElement>('form .push', dialog)
  const status = $('.note', el)
  $('#remove-photo').onclick = () => {
    delete t.photo
    photoPanel(t)
  }
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    btn.disabled = true
    try {
      if (file.size > 20_000_000 || !/^image\/(png|jpeg|webp|avif)$/.test(file.type)) throw Error()
      const img = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 600
      const d = Math.min(img.width, img.height)
      canvas
        .getContext('2d')!
        .drawImage(img, (img.width - d) / 2, (img.height - d) / 2, d, d, 0, 0, 600, 600)
      img.close()
      const key = crypto.randomUUID()
      await photo(key, canvas.toDataURL('image/webp', 0.87))
      t.photo = key
      status.textContent = 'Photo ready. Save this square to keep it.'
      $('#remove-photo', el).hidden = false
    } catch {
      status.textContent = 'Use a JPG, PNG, AVIF or WebP under 20 MB. Check device storage.'
    } finally {
      btn.disabled = false
    }
  }
}
export function loadPhotos() {
  hooks.photos = () => {
    all('#card .square').forEach(async (el, i) => {
      const key = card.cells[i]?.photo
      if (!key) return
      const src = await photo(key).catch(() => null)
      if (!src || !el.isConnected) return
      const img = new Image()
      img.src = src
      img.alt = ''
      el.prepend(img)
      el.classList.add('with-image')
    })
  }
  hooks.photos()
}
