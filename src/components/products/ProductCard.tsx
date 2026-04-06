// src/components/products/ProductCard.tsx
'use client'

import Link from 'next/link'
import { Product, ProductVariant, Price } from '@/types'
import { Package, Eye, Edit2, Trash2, TrendingDown } from 'lucide-react'

interface ProductCardProps {
  product: Product & { 
    variants?: (ProductVariant & { prices?: Price[]; stock?: number })[]
  }
  onEdit: (product: Product) => void
  onDelete: (id: string) => void
}

export function ProductCard({ product, onEdit, onDelete }: ProductCardProps) {
  const variantCount = product.variants?.length || 0
  const defaultVariant = product.variants?.find(v => v.name === 'Default') || product.variants?.[0]
  const currentPrice = defaultVariant?.prices?.find(p => p.type === 'sale')
  const displayPrice = currentPrice?.amount || 0
  const currency = currentPrice?.currency || 'MGA'
  const totalStock = product.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0

  const isLowStock = totalStock > 0 && totalStock <= 5
  const isOutOfStock = totalStock === 0

  const getStockColor = () => {
    if (isOutOfStock) return 'text-[var(--error)] bg-[var(--error-light)]'
    if (isLowStock) return 'text-[var(--warning)] bg-[var(--warning-light)]'
    return 'text-[var(--success)] bg-[var(--success-light)]'
  }

  return (
    <div className="group bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] transition-all duration-300 hover:-translate-y-1 overflow-hidden">
      <div className="p-4 md:p-5">
        {/* En-tête */}
        <div className="flex justify-between items-start mb-3">
          <div className="flex-1 min-w-0">
            <Link href={`/products/${product.id}`}>
              <h3 className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors truncate">
                {product.name}
              </h3>
            </Link>
            {variantCount > 0 && (
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {variantCount} variante{variantCount !== 1 ? 's' : ''}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
              {displayPrice.toLocaleString()} {currency}
            </p>
          </div>
        </div>

        {/* État du stock */}
        <div className="mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-[var(--text-muted)]" />
              <span className="text-sm text-[var(--text-secondary)]">Stock total:</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getStockColor()}`}>
              {totalStock}
            </span>
          </div>
          {isLowStock && !isOutOfStock && (
            <p className="text-xs text-[var(--warning)] mt-2 flex items-center gap-1">
              <TrendingDown className="h-3 w-3" /> Stock faible
            </p>
          )}
          {isOutOfStock && (
            <p className="text-xs text-[var(--error)] mt-2 flex items-center gap-1">
              <TrendingDown className="h-3 w-3" /> Rupture de stock
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-3 border-t border-[var(--border)]">
          <Link
            href={`/products/${product.id}`}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-[var(--primary-light)] text-[var(--primary)] rounded-xl text-sm font-medium hover:bg-[var(--primary)] hover:text-white transition-all duration-200"
          >
            <Eye className="h-4 w-4" /> Détails
          </Link>
          <button
            onClick={() => onEdit(product)}
            className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--primary)] hover:bg-[var(--primary-light)] transition-all duration-200"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(product.id)}
            className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--error)] hover:bg-[var(--error-light)] transition-all duration-200"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}