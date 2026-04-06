// src/components/products/AddProductModal.tsx
'use client'

import { useState, useEffect, useCallback } from 'react'
import { useToast } from '@/components/ui/Toast'
import { createProduct, updateProduct } from '@/lib/actions/products'
import { createClient } from '@/lib/supabase/client'
import { Category } from '@/types'
import { Package, FolderTree, Loader2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'

interface AddProductModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  initialData?: {
    id?: string
    name: string
  }
}

export function AddProductModal({ isOpen, onClose, onSuccess, initialData }: AddProductModalProps) {
  const [name, setName] = useState(initialData?.name || '')
  const [categoryId, setCategoryId] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingCategories, setLoadingCategories] = useState(true)
  const { showToast } = useToast()
  
  const supabase = createClient()

  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true)
    const { data } = await supabase
      .from('categories')
      .select('*')
      .order('name')
    
    if (data) setCategories(data)
    setLoadingCategories(false)
  }, [supabase])

  const loadProductCategory = useCallback(async () => {
    if (!initialData?.id) return
    const { data } = await supabase
      .from('products')
      .select('category_id')
      .eq('id', initialData.id)
      .single()
    if (data?.category_id) {
      setCategoryId(data.category_id)
    }
  }, [supabase, initialData?.id])

  useEffect(() => {
    if (isOpen) {
      fetchCategories()
      if (initialData?.id) {
        loadProductCategory()
      } else {
        setCategoryId('')
      }
    }
  }, [isOpen, fetchCategories, loadProductCategory, initialData?.id])

  useEffect(() => {
    if (isOpen && initialData) {
      setName(initialData.name)
    } else if (isOpen && !initialData) {
      setName('')
      setCategoryId('')
    }
  }, [isOpen, initialData])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      if (!initialData?.id) {
        await createProduct({ 
          name, 
          category_id: categoryId || undefined
        })
        showToast({
          type: 'success',
          title: 'Produit créé',
          message: `"${name}" a été ajouté avec succès`
        })
      } else {
        await updateProduct(initialData.id, {
          name,
          category_id: categoryId || undefined
        })
        showToast({
          type: 'success',
          title: 'Produit modifié',
          message: `"${name}" a été mis à jour`
        })
      }
      onSuccess()
      onClose()
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: error instanceof Error ? error.message : 'Impossible de sauvegarder le produit'
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData?.id ? 'Modifier le produit' : 'Ajouter un produit'}
      icon={<Package className="h-5 w-5 text-[var(--primary)]" />}
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Nom du produit *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all"
            placeholder="Ex: T-Shirt, Laptop, Café"
            autoFocus
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Catégorie (optionnel)
          </label>
          <div className="relative">
            <FolderTree className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] appearance-none"
              disabled={loadingCategories}
            >
              <option value="">Aucune catégorie</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-[var(--border)] rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-[var(--primary)] text-white px-4 py-2.5 rounded-xl hover:bg-[var(--primary-hover)] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sauvegarde...
              </>
            ) : (
              initialData?.id ? 'Modifier' : 'Créer'
            )}
          </button>
        </div>
      </form>
    </Modal>
  )
}