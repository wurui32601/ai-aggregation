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
import type { DrawConfig } from './types'

export const DRAW_API_ENDPOINTS = {
  IMAGE_GENERATIONS: '/pg/images/generations',
  USER_MODELS: '/api/user/models',
  USER_GROUPS: '/api/user/self/groups',
} as const

export const DRAW_STORAGE_KEY = 'draw_config'

export const DEFAULT_DRAW_CONFIG: DrawConfig = {
  model: '',
  group: 'default',
  prompt: '',
  aspectRatio: '1:1',
  imageSize: 'medium',
  resolution: '2K',
  size: '1024x1024',
  quality: 'standard',
  n: 1,
}

export const DRAW_ASPECT_RATIOS = [
  'smart',
  '1:1',
  '21:9',
  '16:9',
  '3:2',
  '4:3',
  '3:4',
  '2:3',
  '9:16',
] as const

export const DRAW_IMAGE_SIZES = ['small', 'medium', 'large'] as const

export const DRAW_RESOLUTIONS = ['2K', '4K'] as const

export const DRAW_QUALITIES = ['standard', 'hd'] as const

const ASPECT_RATIO_VALUES: Record<string, number> = {
  smart: 1,
  '1:1': 1,
  '21:9': 21 / 9,
  '16:9': 16 / 9,
  '3:2': 3 / 2,
  '4:3': 4 / 3,
  '3:4': 3 / 4,
  '2:3': 2 / 3,
  '9:16': 9 / 16,
}

const RESOLUTION_BASE: Record<string, number> = {
  '2K': 1024,
  '4K': 2048,
}

const IMAGE_SIZE_SCALE: Record<string, number> = {
  small: 0.75,
  medium: 1,
  large: 1.25,
}

function roundToNearest16(value: number) {
  return Math.max(16, Math.round(value / 16) * 16)
}

export function buildDrawSize(
  aspectRatio: string,
  imageSize: string,
  resolution: string
) {
  const ratio = ASPECT_RATIO_VALUES[aspectRatio] ?? 1
  const resolutionBase = RESOLUTION_BASE[resolution] ?? 1024
  const scale = IMAGE_SIZE_SCALE[imageSize] ?? 1
  const shortestSide = resolutionBase * scale

  let width = shortestSide
  let height = shortestSide

  if (ratio >= 1) {
    width = shortestSide * ratio
    height = shortestSide
  } else {
    width = shortestSide
    height = shortestSide / ratio
  }

  const normalizedWidth = roundToNearest16(width)
  const normalizedHeight = roundToNearest16(height)

  return `${normalizedWidth}x${normalizedHeight}`
}
