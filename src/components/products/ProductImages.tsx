// src/components/products/ProductImages.tsx
'use client'

import { useState } from 'react'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { ProductImage } from '@/types'
import { ImagePlus, X, Star, Trash2, Upload, Loader2 } from 'lucide-react'

interface ProductImagesProps {
  productId: string
  images: ProductImage[]
  onUpdate: () => void
}

export function ProductImages({ productId, images, onUpdate }: ProductImagesProps) {
  const [uploading, setUploading] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const supabase = createClient()

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleUpload = async () => {
    if (!selectedFile) return

    setUploading(true)
    try {
      const fileExt = selectedFile.name.split('.').pop()
      const fileName = `${productId}/${Date.now()}.${fileExt}`
      const filePath = `product-images/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from('products')
        .upload(filePath, selectedFile)

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('products')
        .getPublicUrl(filePath)

      const { error: dbError } = await supabase
        .from('product_images')
        .insert({
          product_id: productId,
          url: publicUrl,
          position: images.length,
          is_main: images.length === 0
        })

      if (dbError) throw dbError

      setShowUploadModal(false)
      setSelectedFile(null)
      setPreview(null)
      onUpdate()
    } catch (error) {
      console.error('Error uploading image:', error)
      alert('Erreur lors de l\'upload')
    } finally {
      setUploading(false)
    }
  }

  const handleSetMain = async (imageId: string) => {
    await supabase
      .from('product_images')
      .update({ is_main: false })
      .eq('product_id', productId)

    const { error } = await supabase
      .from('product_images')
      .update({ is_main: true })
      .eq('id', imageId)

    if (!error) onUpdate()
  }

  const handleDeleteImage = async (imageId: string) => {
    if (confirm('Supprimer cette image ?')) {
      const { error } = await supabase
        .from('product_images')
        .delete()
        .eq('id', imageId)

      if (!error) onUpdate()
    }
  }

  const mainImage = images.find(img => img.is_main)
  const otherImages = images.filter(img => !img.is_main)

  return (
    <>
      <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] p-4 md:p-5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Images du produit</h2>
          <button
            onClick={() => setShowUploadModal(true)}
            className="text-[var(--primary)] hover:text-[var(--primary-hover)] flex items-center gap-2 text-sm transition-colors"
          >
            <ImagePlus className="h-4 w-4" />
            Ajouter
          </button>
        </div>

        {images.length === 0 ? (
          <div className="text-center py-8 md:py-12 border-2 border-dashed border-[var(--border)] rounded-xl">
            <ImagePlus className="h-10 w-10 md:h-12 md:w-12 text-[var(--text-muted)] mx-auto mb-3" />
            <p className="text-[var(--text-secondary)] text-sm">Aucune image</p>
            <button
              onClick={() => setShowUploadModal(true)}
              className="mt-2 text-[var(--primary)] hover:text-[var(--primary-hover)] text-sm"
            >
              Uploader votre première image
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Main Image */}
            {mainImage && (
              <div>
                <p className="text-xs text-[var(--text-muted)] mb-2">Image principale</p>
                <div className="relative group">
                  <Image
                    src={mainImage.url}
                    alt="Image principale"
                    width={800}
                    height={400}
                    className="w-full h-48 md:h-64 object-cover rounded-xl border border-[var(--border)]"
                  />
                  <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleDeleteImage(mainImage.id)}
                      className="p-1.5 bg-[var(--error)] text-white rounded-lg hover:bg-[var(--error)]/80 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="absolute bottom-2 left-2 bg-[var(--warning)] text-white px-2 py-1 rounded-lg text-xs flex items-center gap-1">
                    <Star className="h-3 w-3" /> Principale
                  </div>
                </div>
              </div>
            )}

            {/* Other Images */}
            {otherImages.length > 0 && (
              <div>
                <p className="text-xs text-[var(--text-muted)] mb-2">Autres images ({otherImages.length})</p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 md:gap-3">
                  {otherImages.map((image) => (
                    <div key={image.id} className="relative group">
                      <Image
                        src={image.url}
                        alt="Image produit"
                        width={200}
                        height={96}
                        className="w-full h-20 md:h-24 object-cover rounded-lg border border-[var(--border)]"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleSetMain(image.id)}
                          className="p-1.5 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors"
                          title="Définir comme principale"
                        >
                          <Star className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => handleDeleteImage(image.id)}
                          className="p-1.5 bg-[var(--error)] text-white rounded-lg hover:bg-[var(--error)]/80 transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--bg-secondary)] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-fade-in-up">
            <div className="border-b border-[var(--border)] px-4 md:px-6 py-4 flex justify-between items-center">
              <h2 className="text-lg md:text-xl font-bold text-[var(--text-primary)]">Uploader une image</h2>
              <button
                onClick={() => {
                  setShowUploadModal(false)
                  setSelectedFile(null)
                  setPreview(null)
                }}
                className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 md:p-6">
              {!preview ? (
                <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-[var(--border)] rounded-xl cursor-pointer hover:bg-[var(--bg-tertiary)] transition-colors">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="h-10 w-10 text-[var(--text-muted)] mb-3" />
                    <p className="mb-2 text-sm text-[var(--text-secondary)]">
                      <span className="font-semibold">Cliquez pour uploader</span>
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">PNG, JPG, GIF jusqu&apos;à 10MB</p>
                  </div>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={handleFileSelect}
                  />
                </label>
              ) : (
                <div className="space-y-4">
                  <Image
                    src={preview}
                    alt="Aperçu"
                    width={400}
                    height={300}
                    className="w-full h-48 object-cover rounded-xl"
                  />
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setSelectedFile(null)
                        setPreview(null)
                      }}
                      className="flex-1 px-4 py-2 border border-[var(--border)] rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all"
                    >
                      Changer
                    </button>
                    <button
                      onClick={handleUpload}
                      disabled={uploading}
                      className="flex-1 bg-[var(--primary)] text-white px-4 py-2 rounded-xl hover:bg-[var(--primary-hover)] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                    >
                      {uploading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Upload...
                        </>
                      ) : (
                        'Uploader'
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}