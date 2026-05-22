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
import { api } from '@/lib/api'
import { DRAW_API_ENDPOINTS } from './constants'
import type {
  GroupOption,
  ImageGenerationRequest,
  ImageGenerationResponse,
  ModelOption,
} from './types'

const IMAGE_MODEL_PATTERN =
  /gpt-image|imagen|dall-e|seedream|flux|recraft|sdxl|stable-diffusion|sd3|qwen-image|cogview|janus|kolors|playground|midjourney/i

function resolveDrawApiBaseUrl() {
  if (typeof window === 'undefined') {
    return undefined
  }

  const configuredBaseUrl =
    typeof import.meta !== 'undefined'
      ? (import.meta as ImportMeta & {
          env?: { VITE_REACT_APP_SERVER_URL?: string }
        }).env?.VITE_REACT_APP_SERVER_URL
      : undefined

  if (configuredBaseUrl) {
    return configuredBaseUrl
  }

  const { protocol, hostname, port } = window.location
  if (
    (hostname === 'localhost' || hostname === '127.0.0.1') &&
    (port === '3000' || port === '3001')
  ) {
    return `${protocol}//${hostname}:3008`
  }

  return undefined
}

function getDrawRequestConfig() {
  const baseURL = resolveDrawApiBaseUrl()
  return baseURL ? ({ baseURL } as Record<string, unknown>) : {}
}

export async function getDrawModels(): Promise<ModelOption[]> {
  const res = await api.get(
    DRAW_API_ENDPOINTS.USER_MODELS,
    getDrawRequestConfig()
  )
  const { data } = res

  if (!data.success || !Array.isArray(data.data)) {
    return []
  }

  const imageModels = data.data.filter((model: string) =>
    IMAGE_MODEL_PATTERN.test(model)
  )
  const models = imageModels.length > 0 ? imageModels : data.data

  return models.map((model: string) => ({
    label: model,
    value: model,
  }))
}

export async function getDrawGroups(): Promise<GroupOption[]> {
  const res = await api.get(
    DRAW_API_ENDPOINTS.USER_GROUPS,
    getDrawRequestConfig()
  )
  const { data } = res

  if (!data.success || !data.data) {
    return []
  }

  const groupData = data.data as Record<string, { desc: string; ratio: number }>
  return Object.entries(groupData).map(([group, info]) => ({
    label: group,
    value: group,
    ratio: info.ratio,
    desc: info.desc,
  }))
}

export async function generateImage(
  payload: ImageGenerationRequest
): Promise<ImageGenerationResponse> {
  const res = await api.post(
    DRAW_API_ENDPOINTS.IMAGE_GENERATIONS,
    payload,
    {
      ...getDrawRequestConfig(),
      skipErrorHandler: true,
    } as Record<string, unknown>
  )

  const raw = res.data as
    | Partial<ImageGenerationResponse>
    | {
        success?: boolean
        message?: string
        data?: Partial<ImageGenerationResponse>
        error?: { message?: string }
      }
    | undefined

  if (
    raw &&
    typeof raw === 'object' &&
    'error' in raw &&
    raw.error &&
    typeof raw.error === 'object' &&
    'message' in raw.error &&
    raw.error.message
  ) {
    throw new Error(String(raw.error.message))
  }

  if (raw && Array.isArray((raw as Partial<ImageGenerationResponse>).data)) {
    return raw as ImageGenerationResponse
  }

  if (
    raw &&
    typeof raw === 'object' &&
    'data' in raw &&
    raw.data &&
    Array.isArray((raw.data as Partial<ImageGenerationResponse>).data)
  ) {
    return raw.data as ImageGenerationResponse
  }

  if (raw && typeof raw === 'object' && 'message' in raw && raw.message) {
    throw new Error(raw.message)
  }

  throw new Error('Image generation returned an unexpected response.')
}
