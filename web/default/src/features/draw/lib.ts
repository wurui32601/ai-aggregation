/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { DRAW_STORAGE_KEY } from './constants'
import type { DrawConfig, DrawResult, ImageGenerationResponse } from './types'

export function loadDrawConfig(): Partial<DrawConfig> | null {
  try {
    const saved = window.localStorage.getItem(DRAW_STORAGE_KEY)
    return saved ? (JSON.parse(saved) as Partial<DrawConfig>) : null
  } catch {
    return null
  }
}

export function saveDrawConfig(config: DrawConfig) {
  try {
    window.localStorage.setItem(DRAW_STORAGE_KEY, JSON.stringify(config))
  } catch {
    // Ignore storage failures.
  }
}

export function toDataUrl(base64: string) {
  return `data:image/png;base64,${base64}`
}

export function normalizeGeneratedImages(
  response: ImageGenerationResponse
): DrawResult[] {
  return response.data
    .map((item, index) => {
      const imageUrl = item.url || (item.b64_json ? toDataUrl(item.b64_json) : '')
      if (!imageUrl) return null

      return {
        id: `${response.created}-${index}`,
        imageUrl,
        revisedPrompt: item.revised_prompt,
      } satisfies DrawResult
    })
    .filter(Boolean) as DrawResult[]
}
