// src/components/products/ProductVariantCard.tsx
'use client'

import { useState, useEffect, useCallback } from 'react'
import { useToast } from '@/components/ui/Toast'
import { ProductVariant } from '@/types'
import { createMovement } from '@/lib/actions/movements'
import { deleteVariant } from '@/lib/actions/variants'
import { getVariantStock } from '@/lib/actions/movements'
import { Edit2, Trash2, Plus, Minus, Package, Hash, AlertCircle } from 'lucide-react'
import { EditVariantModal } from './EditVariantModal'

interface ProductVariantCardProps {
  variant: ProductVariant
  productName: string
  onMovement: (variantId: string, variantName: string) => void
  onUpdate: () => void
}

export function ProductVariantCard({ variant, productName, onMovement, onUpdate }: ProductVariantCardProps) {
  const [loading, setLoading] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [stock, setStock] = useState<number | null>(null)
  const [currentPrice, setCurrentPrice] = useState<{ amount: number; currency: string } | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const { showToast } = useToast()

  const loadStockAndPrice = useCallback(async () => {
    const stockValue = await getVariantStock(variant.id)
    setStock(stockValue)
    
    const salePrice = variant.prices?.find(p => p.type === 'sale')
    if (salePrice) {
      setCurrentPrice({ amount: salePrice.amount, currency: salePrice.currency })
    }
  }, [variant.id, variant.prices])

  useEffect(() => {
    loadStockAndPrice()
  }, [loadStockAndPrice])

  const handleMovement = async (type: 'purchase' | 'sale' | 'adjustment' | 'loss' | 'return') => {
    if (loading) return
    
    setLoading(true)
    try {
      await createMovement({
        variant_id: variant.id,
        type,
        quantity
      })

      const messages = {
        purchase: `+${quantity} ${variant.name} ajouté(s) au stock`,
        sale: `-${quantity} ${variant.name} vendu(s)`,
        adjustment: `${quantity} ${variant.name} ajusté(s)`,
        loss: `${quantity} ${variant.name} marqué(s) comme perte`,
        return: `+${quantity} ${variant.name} retourné(s)`
      }
      
      showToast({
        type: 'success',
        title: 'Mouvement enregistré',
        message: messages[type]
      })

      await loadStockAndPrice()
      onUpdate()
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: error instanceof Error ? error.message : 'Impossible d\'enregistrer le mouvement'
      })
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (confirm(`Supprimer la variante "${variant.name}" ?`)) {
      try {
        await deleteVariant(variant.id)
        showToast({
          type: 'success',
          title: 'Variante supprimée',
          message: `${variant.name} a été supprimée`
        })
        onUpdate()
      } catch (error) {
        showToast({
          type: 'error',
          title: 'Erreur',
          message: 'Impossible de supprimer la variante'+error
        })
      }
    }
  }

  const isLowStock = stock !== null && stock > 0 && stock <= 5
  const isOutOfStock = stock !== null && stock === 0

  const getStockColor = () => {
    if (isOutOfStock) return 'text-[var(--error)] bg-[var(--error-light)]'
    if (isLowStock) return 'text-[var(--warning)] bg-[var(--warning-light)]'
    return 'text-[var(--success)] bg-[var(--success-light)]'
  }

  const getMovementButtonClass = (type: string) => {
    const classes: Record<string, string> = {
      purchase: 'bg-[var(--success)] hover:bg-[var(--success)]/80',
      sale: 'bg-[var(--error)] hover:bg-[var(--error)]/80',
      adjustment: 'bg-[var(--warning)] hover:bg-[var(--warning)]/80',
      loss: 'bg-[var(--error)] hover:bg-[var(--error)]/80',
      return: 'bg-[var(--info)] hover:bg-[var(--info)]/80'
    }
    return classes[type] || 'bg-[var(--primary)] hover:bg-[var(--primary-hover)]'
  }

  return (
    <>
      <div className="bg-[var(--bg-secondary)] rounded-xl border border-[var(--border)] shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] transition-all duration-300">
        <div className="p-4">
          {/* Header */}
          <div className="flex justify-between items-start mb-3">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-[var(--text-primary)] truncate">{variant.name}</h3>
              {variant.sku && (
                <div className="flex items-center gap-1 mt-1">
                  <Hash className="h-3 w-3 text-[var(--text-muted)]" />
                  <span className="text-xs text-[var(--text-muted)] font-mono">{variant.sku}</span>
                </div>
              )}
              <p className="text-xs text-[var(--text-muted)] mt-1">de {productName}</p>
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => setShowEditModal(true)}
                className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--primary)] rounded-lg hover:bg-[var(--primary-light)] transition-colors"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                onClick={handleDelete}
                className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--error)] rounded-lg hover:bg-[var(--error-light)] transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Price */}
          <div className="mb-3">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold text-[var(--text-primary)]">
                {currentPrice 
                  ? `${currentPrice.amount.toLocaleString()} ${currentPrice.currency}` 
                  : 'Prix non défini'}
              </span>
            </div>
          </div>

          {/* Stock Status */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-[var(--text-muted)]" />
                <span className="text-sm font-medium text-[var(--text-secondary)]">Stock:</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getStockColor()}`}>
                {stock !== null ? stock : 'Chargement...'}
              </span>
            </div>
            {isLowStock && !isOutOfStock && (
              <p className="text-xs text-[var(--warning)] flex items-center gap-1">
                <AlertCircle className="h-3 w-3" /> Stock faible
              </p>
            )}
            {isOutOfStock && (
              <p className="text-xs text-[var(--error)] flex items-center gap-1">
                <AlertCircle className="h-3 w-3" /> Rupture de stock
              </p>
            )}
          </div>

          {/* Attributes */}
          {variant.attributes && Object.keys(variant.attributes).length > 0 && (
            <div className="mb-4 p-2 bg-[var(--bg-tertiary)] rounded-lg">
              <div className="flex flex-wrap gap-2">
                {Object.entries(variant.attributes).map(([key, value]) => (
                  <span key={key} className="text-xs bg-[var(--bg-secondary)] px-2 py-1 rounded border border-[var(--border)]">
                    <span className="font-medium text-[var(--text-secondary)]">{key}:</span>{' '}
                    <span className="text-[var(--text-primary)]">{String(value)}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Movement Actions - Responsive */}
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-20 px-2 py-2 border border-[var(--border)] rounded-xl text-center focus:outline-none focus:ring-2 focus:ring-[var(--primary)] bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                />
                <button
                  onClick={() => handleMovement('purchase')}
                  disabled={loading}
                  className="flex-1 bg-[var(--success)] text-white px-3 py-2 rounded-xl hover:bg-[var(--success)]/80 disabled:opacity-50 flex items-center justify-center gap-1 text-sm transition-colors"
                >
                  <Plus className="h-4 w-4" /> Achat
                </button>
                <button
                  onClick={() => handleMovement('sale')}
                  disabled={loading || stock === 0}
                  className="flex-1 bg-[var(--error)] text-white px-3 py-2 rounded-xl hover:bg-[var(--error)]/80 disabled:opacity-50 flex items-center justify-center gap-1 text-sm transition-colors"
                >
                  <Minus className="h-4 w-4" /> Vente
                </button>
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => handleMovement('adjustment')}
                disabled={loading}
                className={`${getMovementButtonClass('adjustment')} text-white px-2 py-1.5 rounded-xl disabled:opacity-50 text-xs transition-colors`}
              >
                Ajustement
              </button>
              <button
                onClick={() => handleMovement('loss')}
                disabled={loading || stock === 0}
                className={`${getMovementButtonClass('loss')} text-white px-2 py-1.5 rounded-xl disabled:opacity-50 text-xs transition-colors`}
              >
                Perte
              </button>
              <button
                onClick={() => handleMovement('return')}
                disabled={loading}
                className={`${getMovementButtonClass('return')} text-white px-2 py-1.5 rounded-xl disabled:opacity-50 text-xs transition-colors`}
              >
                Retour
              </button>
            </div>
          </div>

          {/* Quick movement button */}
          <button
            onClick={() => onMovement(variant.id, variant.name)}
            className="w-full mt-3 text-xs text-[var(--primary)] hover:text-[var(--primary-hover)] font-medium py-1"
          >
            Voir tous les mouvements →
          </button>
        </div>
      </div>

      {/* Edit Modal */}
      <EditVariantModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        variant={variant}
        onSuccess={onUpdate}
      />
    </>
  )
}