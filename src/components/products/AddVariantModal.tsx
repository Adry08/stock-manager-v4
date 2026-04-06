// src/components/products/AddVariantModal.tsx
'use client'

import { useState, useEffect, useCallback } from 'react'
import { createVariant } from '@/lib/actions/variants'
import { createClient } from '@/lib/supabase/client'
import { Plus, Trash2, DollarSign, Package, Hash, Tag, Loader2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import { Modal } from '@/components/ui/Modal'

interface AddVariantModalProps {
  isOpen: boolean
  onClose: () => void
  productId: string
  onSuccess: () => void
}

interface Attribute {
  key: string
  value: string
}

export function AddVariantModal({ isOpen, onClose, productId, onSuccess }: AddVariantModalProps) {
  const { showToast } = useToast()
  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [salePrice, setSalePrice] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [initialStock, setInitialStock] = useState('0')
  const [currency, setCurrency] = useState('MGA')
  const [attributes, setAttributes] = useState<Attribute[]>([{ key: '', value: '' }])
  const [loading, setLoading] = useState(false)
  const [productName, setProductName] = useState('')
  const supabase = createClient()

  const fetchProductName = useCallback(async () => {
    if (!productId) return
    const { data } = await supabase
      .from('products')
      .select('name')
      .eq('id', productId)
      .single()
    if (data) setProductName(data.name)
  }, [supabase, productId])

  useEffect(() => {
    if (isOpen && productId) {
      fetchProductName()
    }
  }, [isOpen, productId, fetchProductName])

  const addAttribute = () => {
    setAttributes([...attributes, { key: '', value: '' }])
  }

  const removeAttribute = (index: number) => {
    setAttributes(attributes.filter((_, i) => i !== index))
  }

  const updateAttribute = (index: number, field: 'key' | 'value', value: string) => {
    const newAttributes = [...attributes]
    newAttributes[index][field] = value
    setAttributes(newAttributes)
  }

  const resetForm = () => {
    setName('')
    setSku('')
    setSalePrice('')
    setPurchasePrice('')
    setInitialStock('0')
    setCurrency('MGA')
    setAttributes([{ key: '', value: '' }])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const salePriceNum = salePrice ? parseFloat(salePrice) : undefined
      const purchasePriceNum = purchasePrice ? parseFloat(purchasePrice) : undefined
      const initialStockNum = parseInt(initialStock)

      if (salePriceNum !== undefined && (isNaN(salePriceNum) || salePriceNum < 0)) {
        throw new Error('Prix de vente invalide')
      }
      if (purchasePriceNum !== undefined && (isNaN(purchasePriceNum) || purchasePriceNum < 0)) {
        throw new Error("Prix d'achat invalide")
      }
      if (isNaN(initialStockNum) || initialStockNum < 0) {
        throw new Error('Stock initial invalide')
      }

      const validAttributes: Record<string, string | number> = {}
      attributes.forEach((attr) => {
        if (attr.key.trim() && attr.value.trim()) {
          validAttributes[attr.key.trim()] = attr.value.trim()
        }
      })

      await createVariant({
        product_id: productId,
        name: name || 'Default',
        sku: sku || undefined,
        attributes: Object.keys(validAttributes).length > 0 ? validAttributes : undefined,
        sale_price: salePriceNum,
        purchase_price: purchasePriceNum,
        currency,
        initial_stock: initialStockNum
      })

      showToast({
        type: 'success',
        title: 'Variante créée',
        message: `"${name || 'Default'}" a été ajouté à "${productName}"`
      })

      onSuccess()
      onClose()
      resetForm()
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: error instanceof Error ? error.message : 'Impossible de créer la variante'
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ajouter une variante"
      icon={<Package className="h-5 w-5 text-[var(--primary)]" />}
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Basic Info */}
        <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 space-y-4">
          <h3 className="font-medium text-[var(--text-primary)] flex items-center gap-2 text-sm">
            <Tag className="h-4 w-4 text-[var(--primary)]" />
            Informations de base
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Nom de la variante *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                placeholder="Ex: Rouge, Large, 1kg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                SKU (optionnel)
              </label>
              <div className="relative">
                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  placeholder="Identifiant unique"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 space-y-4">
          <h3 className="font-medium text-[var(--text-primary)] flex items-center gap-2 text-sm">
            <DollarSign className="h-4 w-4 text-[var(--primary)]" />
            Prix
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Prix de vente (optionnel)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-sm">Ar</span>
                <input
                  type="number"
                  step="100"
                  min="0"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  placeholder="0"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Prix d&apos;achat (optionnel)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-sm">Ar</span>
                <input
                  type="number"
                  step="100"
                  min="0"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  placeholder="0"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Devise
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              >
                <option value="MGA">MGA - Ariary</option>
                <option value="USD">USD - Dollar</option>
                <option value="EUR">EUR - Euro</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Stock initial *
              </label>
              <input
                type="number"
                min="0"
                value={initialStock}
                onChange={(e) => setInitialStock(e.target.value)}
                required
                className="w-full px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>
          </div>
        </div>

        {/* Attributes */}
        <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-medium text-[var(--text-primary)] flex items-center gap-2 text-sm">
              <Tag className="h-4 w-4 text-[var(--primary)]" />
              Attributs (optionnel)
            </h3>
            <button
              type="button"
              onClick={addAttribute}
              className="text-sm text-[var(--primary)] hover:text-[var(--primary-hover)] flex items-center gap-1 transition-colors"
            >
              <Plus className="h-3 w-3" /> Ajouter
            </button>
          </div>
          <div className="space-y-2">
            {attributes.map((attr, index) => (
              <div key={index} className="flex gap-2">
                <input
                  type="text"
                  value={attr.key}
                  onChange={(e) => updateAttribute(index, 'key', e.target.value)}
                  className="flex-1 px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-sm"
                  placeholder="Ex: Couleur"
                />
                <input
                  type="text"
                  value={attr.value}
                  onChange={(e) => updateAttribute(index, 'value', e.target.value)}
                  className="flex-1 px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-sm"
                  placeholder="Ex: Rouge"
                />
                {attributes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeAttribute(index)}
                    className="p-2 text-[var(--error)] hover:bg-[var(--error-light)] rounded-xl transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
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
                Création...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Créer
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  )
}