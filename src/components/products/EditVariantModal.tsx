// src/components/products/EditVariantModal.tsx
'use client'

import { useState, useEffect, useCallback } from 'react'
import { updateVariant } from '@/lib/actions/variants'
import { ProductVariant } from '@/types'
import { createClient } from '@/lib/supabase/client'
import { X, Plus, Trash2, DollarSign, Package, Hash, Tag, Save, Loader2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'

interface EditVariantModalProps {
  isOpen: boolean
  onClose: () => void
  variant: ProductVariant
  onSuccess: () => void
}

interface Attribute {
  key: string
  value: string
}

export function EditVariantModal({ isOpen, onClose, variant, onSuccess }: EditVariantModalProps) {
  const { showToast } = useToast()
  const [name, setName] = useState(variant.name)
  const [sku, setSku] = useState(variant.sku || '')
  const [salePrice, setSalePrice] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [currency, setCurrency] = useState('MGA')
  const [attributes, setAttributes] = useState<Attribute[]>(() => {
    if (variant.attributes) {
      return Object.entries(variant.attributes).map(([key, value]) => ({
        key,
        value: String(value)
      }))
    }
    return [{ key: '', value: '' }]
  })
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const loadPrices = useCallback(async () => {
    const { data: saleData } = await supabase
      .from('prices')
      .select('amount, currency')
      .eq('variant_id', variant.id)
      .eq('type', 'sale')
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    const { data: purchaseData } = await supabase
      .from('prices')
      .select('amount, currency')
      .eq('variant_id', variant.id)
      .eq('type', 'purchase')
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (saleData) {
      setSalePrice(saleData.amount.toString())
      setCurrency(saleData.currency)
    }
    if (purchaseData) {
      setPurchasePrice(purchaseData.amount.toString())
    }
  }, [supabase, variant.id])

  useEffect(() => {
    if (isOpen && variant.id) {
      loadPrices()
    }
  }, [isOpen, variant.id, loadPrices])

  if (!isOpen) return null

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const salePriceNum = salePrice ? parseFloat(salePrice) : undefined
      const purchasePriceNum = purchasePrice ? parseFloat(purchasePrice) : undefined

      if (salePriceNum !== undefined && (isNaN(salePriceNum) || salePriceNum < 0)) {
        throw new Error('Prix de vente invalide')
      }
      if (purchasePriceNum !== undefined && (isNaN(purchasePriceNum) || purchasePriceNum < 0)) {
        throw new Error("Prix d'achat invalide")
      }

      const validAttributes: Record<string, string | number> = {}
      attributes.forEach((attr) => {
        if (attr.key.trim() && attr.value.trim()) {
          validAttributes[attr.key.trim()] = attr.value.trim()
        }
      })

      await updateVariant(variant.id, {
        name,
        sku: sku || undefined,
        attributes: Object.keys(validAttributes).length > 0 ? validAttributes : undefined,
        sale_price: salePriceNum,
        purchase_price: purchasePriceNum,
        currency
      })

      showToast({
        type: 'success',
        title: 'Variante modifiée',
        message: `"${name}" a été mis à jour avec succès`
      })

      onSuccess()
      onClose()
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: error instanceof Error ? error.message : 'Impossible de modifier la variante'
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--bg-secondary)] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl animate-fade-in-up">
        <div className="sticky top-0 bg-[var(--bg-secondary)] border-b border-[var(--border)] px-4 md:px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[var(--primary-light)]">
              <Package className="h-5 w-5 text-[var(--primary)]" />
            </div>
            <h2 className="text-lg md:text-xl font-bold text-[var(--text-primary)]">Modifier la variante</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 md:p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-80px)]">
          {/* Basic Info */}
          <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 space-y-4">
            <h3 className="font-medium text-[var(--text-primary)] flex items-center gap-2 text-sm">
              <Tag className="h-4 w-4 text-[var(--primary)]" />
              Informations de base
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  SKU
                </label>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  Prix de vente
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
                  Prix d&apos;achat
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
            </div>
          </div>

          {/* Attributes */}
          <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-medium text-[var(--text-primary)] flex items-center gap-2 text-sm">
                <Tag className="h-4 w-4 text-[var(--primary)]" />
                Attributs
              </h3>
              <button
                type="button"
                onClick={addAttribute}
                className="text-sm text-[var(--primary)] hover:text-[var(--primary-hover)] flex items-center gap-1 transition-colors"
              >
                <Plus className="h-4 w-4" /> Ajouter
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
                      <Trash2 className="h-5 w-5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-[var(--border)] rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-[var(--primary)] text-white px-4 py-2 rounded-xl hover:bg-[var(--primary-hover)] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sauvegarde...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Sauvegarder
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}