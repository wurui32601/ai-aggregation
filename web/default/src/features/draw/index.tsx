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
import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  Box,
  Download,
  Image as ImageIcon,
  ImagePlus,
  LoaderCircle,
  Ratio,
  SendHorizontal,
  Sparkles,
  Settings2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ModelGroupSelector } from '@/components/model-group-selector'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Textarea } from '@/components/ui/textarea'
import { generateImage, getDrawGroups, getDrawModels } from './api'
import {
  buildDrawSize,
  DEFAULT_DRAW_CONFIG,
  DRAW_ASPECT_RATIOS,
  DRAW_IMAGE_SIZES,
  DRAW_RESOLUTIONS,
} from './constants'
import { loadDrawConfig, normalizeGeneratedImages, saveDrawConfig } from './lib'
import type { DrawConfig, DrawResult } from './types'

function downloadImage(imageUrl: string, filename: string) {
  const link = document.createElement('a')
  link.href = imageUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

function formatAspectLabel(value: string, t: (key: string) => string) {
  return value === 'smart' ? t('Smart') : value
}

function formatImageSizeLabel(value: string, t: (key: string) => string) {
  switch (value) {
    case 'small':
      return t('Small')
    case 'medium':
      return t('Medium')
    case 'large':
      return t('Large')
    default:
      return value
  }
}

function formatResolutionLabel(value: string) {
  if (value === '2K') return '高清 2K'
  if (value === '4K') return '超清 4K'
  return value
}

export function DrawPage() {
  const { t } = useTranslation()
  const [config, setConfig] = useState<DrawConfig>(() => {
    const saved = loadDrawConfig()
    return { ...DEFAULT_DRAW_CONFIG, ...saved }
  })
  const [results, setResults] = useState<DrawResult[]>([])
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [referenceImage, setReferenceImage] = useState<{
    name: string
    previewUrl: string
    mimeType: string
    base64Data: string
  } | null>(null)

  const { data: models = [], isLoading: isLoadingModels } = useQuery({
    queryKey: ['draw-models'],
    queryFn: getDrawModels,
  })

  const { data: groups = [] } = useQuery({
    queryKey: ['draw-groups'],
    queryFn: getDrawGroups,
  })

  useEffect(() => {
    if (models.length === 0) return
    const hasCurrentModel = models.some((model) => model.value === config.model)
    if (!hasCurrentModel) {
      const preferred =
        models.find((model) =>
          /gpt-image|imagen|dall-e|seedream|flux/i.test(model.value)
        )?.value ?? models[0].value
      setConfig((prev) => {
        const next = { ...prev, model: preferred }
        saveDrawConfig(next)
        return next
      })
    }
  }, [models, config.model])

  useEffect(() => {
    if (groups.length === 0) return
    const hasCurrentGroup = groups.some((group) => group.value === config.group)
    if (!hasCurrentGroup) {
      const preferred =
        groups.find((group) => group.value === 'default')?.value ??
        groups[0].value
      setConfig((prev) => {
        const next = { ...prev, group: preferred }
        saveDrawConfig(next)
        return next
      })
    }
  }, [groups, config.group])

  useEffect(() => {
    const nextSize = buildDrawSize(
      config.aspectRatio,
      config.imageSize,
      config.resolution
    )
    if (nextSize !== config.size) {
      setConfig((prev) => {
        const updated = { ...prev, size: nextSize }
        saveDrawConfig(updated)
        return updated
      })
    }
  }, [
    config.aspectRatio,
    config.imageSize,
    config.resolution,
    config.size,
  ])

  const canGenerate = useMemo(
    () => Boolean(config.model && config.prompt.trim()),
    [config.model, config.prompt]
  )

  const imageMutation = useMutation({
    mutationFn: async () =>
      generateImage({
        model: config.model,
        prompt: config.prompt.trim(),
        size: config.size,
        quality: config.quality,
        n: config.n,
        images: referenceImage
          ? [
              `data:${referenceImage.mimeType};base64,${referenceImage.base64Data}`,
            ]
          : undefined,
      }),
    onSuccess: (response) => {
      const normalized = normalizeGeneratedImages(response)
      setResults(normalized)
      if (normalized.length === 0) {
        toast.error(t('No data available'))
        return
      }
      toast.success(t('Image Generation'))
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : t('Request error occurred')
      toast.error(message)
    },
  })

  const updateConfig = <K extends keyof DrawConfig>(
    key: K,
    value: DrawConfig[K]
  ) => {
    setConfig((prev) => {
      const next = { ...prev, [key]: value }
      saveDrawConfig(next)
      return next
    })
  }

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('Failed to read image file'))
      reader.readAsDataURL(file)
    })

  const handleReferenceImageChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error(t('Upload photo'))
      return
    }

    try {
      const dataUrl = await readFileAsDataUrl(file)
      const commaIndex = dataUrl.indexOf(',')
      const base64Data = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : ''
      const previewUrl = URL.createObjectURL(file)

      setReferenceImage((prev) => {
        if (prev?.previewUrl) {
          URL.revokeObjectURL(prev.previewUrl)
        }
        return {
          name: file.name,
          previewUrl,
          mimeType: file.type,
          base64Data,
        }
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : t('Request error occurred')
      toast.error(message)
    } finally {
      event.target.value = ''
    }
  }

  const currentAspectLabel = formatAspectLabel(config.aspectRatio, t)
  const currentResolutionLabel = formatResolutionLabel(config.resolution)

  const renderChoiceButtons = (
    values: readonly string[],
    currentValue: string,
    onSelect: (value: string) => void,
    getLabel: (value: string) => string,
    className: string
  ) => (
    <div className={className}>
      {values.map((value) => {
        const active = currentValue === value
        return (
          <button
            className={[
              'rounded-2xl border text-slate-700 transition',
              active
                ? 'border-slate-300 bg-white shadow-sm'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100',
            ].join(' ')}
            key={value}
            onClick={() => onSelect(value)}
            type='button'
          >
            {getLabel(value)}
          </button>
        )
      })}
    </div>
  )

  return (
    <div className='flex min-h-full flex-col bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.08),_transparent_40%),linear-gradient(180deg,_#f8fafc,_#ffffff)]'>
      <div className='mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 md:px-6 md:py-10'>
        <div className='mb-8 space-y-2 text-center'>
          <div className='inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/80 px-3 py-1 text-xs text-sky-700'>
            <Sparkles className='size-3.5' />
            {t('Draw')}
          </div>
          <h1 className='text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl'>
            你好，想创作什么？
          </h1>
        </div>

        <div className='space-y-6'>
          <Card className='overflow-visible rounded-[32px] border border-slate-200/80 bg-white/90 shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur'>
            <CardContent className='p-6 md:p-7'>
              <div className='flex gap-5'>
                <label className='mt-1 block h-32 w-16 shrink-0 cursor-pointer'>
                  <input
                    accept='image/*'
                    className='hidden'
                    onChange={handleReferenceImageChange}
                    type='file'
                  />
                  <div className='flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-slate-400 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-500'>
                    {referenceImage ? (
                      <img
                        alt={referenceImage.name}
                        className='size-full object-cover'
                        src={referenceImage.previewUrl}
                      />
                    ) : (
                      <ImagePlus className='size-7' />
                    )}
                  </div>
                </label>

                <div className='flex min-w-0 flex-1 flex-col'>
                  <Textarea
                    className='min-h-32 resize-none border-0 bg-transparent px-0 py-0 text-base leading-7 text-slate-800 shadow-none focus-visible:ring-0'
                    placeholder='上传参考图、输入文字，描述你想生成的图片。'
                    value={config.prompt}
                    onChange={(event) =>
                      updateConfig('prompt', event.target.value)
                    }
                  />

                  {referenceImage ? (
                    <div className='mt-3 flex items-center gap-2 text-xs text-slate-500'>
                      <span className='max-w-[220px] truncate rounded-full border border-slate-200 bg-slate-50 px-2 py-1'>
                        {referenceImage.name}
                      </span>
                      <button
                        className='rounded-full border border-slate-200 px-2 py-1 transition hover:bg-slate-50'
                        onClick={() => {
                          setReferenceImage((prev) => {
                            if (prev?.previewUrl) {
                              URL.revokeObjectURL(prev.previewUrl)
                            }
                            return null
                          })
                        }}
                        type='button'
                      >
                        移除
                      </button>
                    </div>
                  ) : null}

                  <div className='mt-5 flex flex-wrap items-center gap-2'>
                    <Button
                      className='gap-2 rounded-2xl border-sky-200 text-sky-600 hover:bg-sky-50'
                      type='button'
                      variant='outline'
                    >
                      <ImageIcon className='size-4' />
                      图片生成
                    </Button>

                    <div className='rounded-2xl border border-slate-200 bg-white px-3 py-1.5'>
                      <ModelGroupSelector
                        disabled={imageMutation.isPending || isLoadingModels}
                        groups={groups}
                        models={models}
                        onGroupChange={(value) => updateConfig('group', value)}
                        onModelChange={(value) => updateConfig('model', value)}
                        selectedGroup={config.group}
                        selectedModel={config.model}
                      />
                    </div>

                    <Popover open={showAdvanced} onOpenChange={setShowAdvanced}>
                      <PopoverTrigger
                        render={
                          <Button
                            className='gap-2 rounded-2xl border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            type='button'
                            variant='outline'
                          >
                            <Ratio className='size-4' />
                            {currentAspectLabel}
                            <span className='text-slate-400'>·</span>
                            {currentResolutionLabel}
                          </Button>
                        }
                      />
                      <PopoverContent
                        align='center'
                        className='w-[650px] rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_80px_rgba(15,23,42,0.08)]'
                        sideOffset={14}
                      >
                        <div className='space-y-6'>
                          <div className='space-y-3'>
                            <div className='text-sm font-medium text-slate-500'>
                              选择比例
                            </div>
                            {renderChoiceButtons(
                              DRAW_ASPECT_RATIOS,
                              config.aspectRatio,
                              (value) => updateConfig('aspectRatio', value),
                              (ratio) => formatAspectLabel(ratio, t),
                              'grid w-full grid-cols-5 gap-2 md:grid-cols-9 [&>button]:h-20 [&>button]:px-2 [&>button]:text-sm'
                            )}
                          </div>

                          <div className='space-y-3'>
                            <div className='text-sm font-medium text-slate-500'>
                              选择分辨率
                            </div>
                            {renderChoiceButtons(
                              DRAW_RESOLUTIONS,
                              config.resolution,
                              (value) => updateConfig('resolution', value),
                              (resolution) =>
                                formatResolutionLabel(resolution),
                              'grid w-full grid-cols-2 gap-3 [&>button]:h-14 [&>button]:px-3 [&>button]:text-base'
                            )}
                          </div>

                          <div className='space-y-3'>
                            <div className='text-sm font-medium text-slate-500'>
                              尺寸
                            </div>
                            <div className='grid gap-3 md:grid-cols-[1fr_auto_1fr_auto] md:items-center'>
                              <div className='flex h-16 items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-5 text-slate-700'>
                                <span className='text-lg font-medium text-slate-400'>
                                  W
                                </span>
                                <span className='text-2xl font-semibold tracking-tight'>
                                  {config.size.split('x')[0]}
                                </span>
                              </div>
                              <div className='flex items-center justify-center text-slate-400'>
                                <Box className='size-5 rotate-45' />
                              </div>
                              <div className='flex h-16 items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-5 text-slate-700'>
                                <span className='text-lg font-medium text-slate-400'>
                                  H
                                </span>
                                <span className='text-2xl font-semibold tracking-tight'>
                                  {config.size.split('x')[1]}
                                </span>
                              </div>
                              <div className='text-right text-xl font-medium text-slate-500'>
                                PX
                              </div>
                            </div>
                          </div>

                          <div className='space-y-3'>
                            <div className='text-sm font-medium text-slate-500'>
                              {t('Output image size')}
                            </div>
                            {renderChoiceButtons(
                              DRAW_IMAGE_SIZES,
                              config.imageSize,
                              (value) => updateConfig('imageSize', value),
                              (imageSize) =>
                                formatImageSizeLabel(imageSize, t),
                              'grid w-full grid-cols-3 gap-2 [&>button]:h-12 [&>button]:px-3 [&>button]:text-sm'
                            )}
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>

                    <Button
                      className='gap-2 rounded-2xl border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      type='button'
                      variant='outline'
                    >
                      <Settings2 className='size-4' />
                    </Button>

                    <div className='ml-auto flex items-center gap-4'>
                      <div className='flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600'>
                        <span className='text-slate-400'>✦</span>
                        <input
                          className='w-10 border-0 bg-transparent text-center outline-none'
                          max={4}
                          min={1}
                          onChange={(event) =>
                            updateConfig(
                              'n',
                              Math.max(
                                1,
                                Math.min(4, Number(event.target.value) || 1)
                              )
                            )
                          }
                          type='number'
                          value={config.n}
                        />
                        <span>/ 张</span>
                      </div>

                      <button
                        className='flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:bg-slate-800 disabled:bg-slate-300'
                        disabled={!canGenerate || imageMutation.isPending}
                        onClick={() => imageMutation.mutate()}
                        type='button'
                      >
                        {imageMutation.isPending ? (
                          <LoaderCircle className='size-5 animate-spin' />
                        ) : (
                          <SendHorizontal className='size-5' />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className='border-slate-200/80 bg-white/80 shadow-sm backdrop-blur'>
            <CardHeader className='border-b border-slate-100'>
              <CardTitle className='text-base'>{t('Results')}</CardTitle>
              <CardDescription>{t('Generated image')}</CardDescription>
            </CardHeader>
            <CardContent className='pt-5'>
              {imageMutation.isPending ? (
                <div className='grid min-h-[420px] place-items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70'>
                  <div className='flex flex-col items-center gap-3 text-center'>
                    <LoaderCircle className='size-8 animate-spin text-sky-600' />
                    <div className='space-y-1'>
                      <div className='text-sm font-medium text-slate-700'>
                        {t('Generating...')}
                      </div>
                      <div className='text-xs text-slate-500'>
                        {config.size} · {currentAspectLabel} ·{' '}
                        {currentResolutionLabel}
                      </div>
                    </div>
                  </div>
                </div>
              ) : results.length === 0 ? (
                <div className='grid min-h-[420px] place-items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70'>
                  <div className='flex max-w-sm flex-col items-center gap-3 text-center'>
                    <div className='rounded-2xl bg-sky-100 p-4 text-sky-700'>
                      <ImageIcon className='size-8' />
                    </div>
                    <div className='space-y-1'>
                      <div className='text-sm font-medium text-slate-700'>
                        {t('Generated image')}
                      </div>
                      <div className='text-xs text-slate-500'>
                        上传参考图、输入文字，描述你想生成的图片。
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
                  {results.map((result, index) => (
                    <div
                      className='overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm'
                      key={result.id}
                    >
                      <div className='aspect-square overflow-hidden bg-slate-100'>
                        <img
                          alt={
                            result.revisedPrompt ||
                            config.prompt ||
                            `image-${index + 1}`
                          }
                          className='size-full object-cover'
                          src={result.imageUrl}
                        />
                      </div>
                      <div className='space-y-3 p-4'>
                        <div className='flex items-center justify-between text-[11px] text-slate-500'>
                          <span>{config.size}</span>
                          <span>
                            {currentAspectLabel} · {currentResolutionLabel}
                          </span>
                        </div>
                        <p className='line-clamp-3 text-xs leading-5 text-slate-600'>
                          {result.revisedPrompt || config.prompt}
                        </p>
                        <Button
                          className='w-full gap-2 rounded-xl'
                          onClick={() =>
                            downloadImage(
                              result.imageUrl,
                              `draw-${index + 1}.png`
                            )
                          }
                          variant='outline'
                        >
                          <Download className='size-4' />
                          {t('Download')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
