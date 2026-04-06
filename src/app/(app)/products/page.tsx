// src/app/(app)/products/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Product, ProductVariant, Price } from '@/types'
import { AddProductModal } from '@/components/products/AddProductModal'
import { ProductCard } from '@/components/products/ProductCard'
import { Plus, Package, Grid, List, Eye, Edit2, Trash2, Search, Filter, X } from 'lucide-react'
import Link from 'next/link'
import { deleteProduct } from '@/lib/actions/products'
import { useToast } from '@/components/ui/Toast'
import { useResponsive } from '@/hooks/useResponsive'

interface ProductWithDetails extends Product {
  variants: (ProductVariant & { prices?: Price[]; stock?: number })[]
}

export default function ProductsPage() {
  useResponsive()
  const [products, setProducts] = useState<ProductWithDetails[]>([])
  const [filteredProducts, setFilteredProducts] = useState<ProductWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [stockFilter, setStockFilter] = useState<'all' | 'inStock' | 'lowStock' | 'outOfStock'>('all')
  const { showToast } = useToast()
  
  const supabase = createClient()

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('products')
      .select(`
        *,
        variants:product_variants(
          *,
          prices(*)
        )
      `)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false })

    if (!error && data) {
      for (const product of data) {
        if (product.variants) {
          for (const variant of product.variants) {
            const { data: movements } = await supabase
              .from('stock_movements')
              .select('type, quantity')
              .eq('variant_id', variant.id)
            
            const stock = movements?.reduce((sum, m) => {
              if (m.type === 'sale' || m.type === 'loss') {
                return sum - m.quantity
              }
              return sum + m.quantity
            }, 0) || 0
            
            variant.stock = stock
          }
        }
      }
      setProducts(data)
      setFilteredProducts(data)
    }
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchProducts()

    const channel = supabase
      .channel('products_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'products' },
        () => fetchProducts()
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'product_variants' },
        () => fetchProducts()
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'stock_movements' },
        () => fetchProducts()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchProducts, supabase])

  // Filtrer les produits
  useEffect(() => {
    let filtered = [...products]
    
    // Recherche par nom
    if (searchQuery) {
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }
    
    // Filtre par stock
    if (stockFilter !== 'all') {
      filtered = filtered.filter(product => {
        const totalStock = product.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0
        if (stockFilter === 'inStock') return totalStock > 5
        if (stockFilter === 'lowStock') return totalStock > 0 && totalStock <= 5
        if (stockFilter === 'outOfStock') return totalStock === 0
        return true
      })
    }
    
    setFilteredProducts(filtered)
  }, [searchQuery, stockFilter, products])

  const handleDeleteProduct = async (id: string) => {
    if (confirm('Êtes-vous sûr de vouloir supprimer ce produit ?')) {
      try {
        await deleteProduct(id)
        showToast({
          type: 'success',
          title: 'Produit supprimé',
          message: 'Le produit a été supprimé avec succès'
        })
        await fetchProducts()
      } catch (error) {
        showToast({
          type: 'error',
          title: 'Erreur',
          message: 'Impossible de supprimer le produit'+error
        })
      }
    }
  }

  const getTotalStock = (product: ProductWithDetails) => {
    return product.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0
  }

  const resetFilters = () => {
    setSearchQuery('')
    setStockFilter('all')
    setShowFilters(false)
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[var(--primary)]"></div>
      </div>
    )
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">Produits</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {filteredProducts.length} produit{filteredProducts.length !== 1 ? 's' : ''} • 
            {products.reduce((sum, p) => sum + (p.variants?.length || 0), 0)} variantes
          </p>
        </div>
        <div className="flex gap-2">
          {/* Vue grille/liste */}
          <div className="flex border border-[var(--border)] rounded-xl overflow-hidden">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 transition-colors ${viewMode === 'grid' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'}`}
            >
              <Grid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 transition-colors ${viewMode === 'list' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
          
          <button
            onClick={() => {
              setEditingProduct(null)
              setIsModalOpen(true)
            }}
            className="bg-[var(--primary)] text-white px-3 md:px-4 py-2 rounded-xl flex items-center gap-2 hover:bg-[var(--primary-hover)] transition-all text-sm md:text-base"
          >
            <Plus className="h-4 w-4" /> 
            <span className="hidden sm:inline">Ajouter</span>
          </button>
        </div>
      </div>

      {/* Barre de recherche et filtres */}
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Rechercher un produit..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 rounded-xl border transition-all flex items-center gap-2 ${showFilters ? 'bg-[var(--primary-light)] border-[var(--primary)] text-[var(--primary)]' : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'}`}
          >
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline text-sm">Filtres</span>
          </button>
          {(searchQuery || stockFilter !== 'all') && (
            <button
              onClick={resetFilters}
              className="px-3 py-2 rounded-xl border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        
        {/* Filtres déroulants */}
        {showFilters && (
          <div className="bg-[var(--bg-secondary)] rounded-xl border border-[var(--border)] p-4 animate-fade-in-up">
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-[150px]">
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 block">État du stock</label>
                <select
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value as 'all' | 'inStock' | 'lowStock' | 'outOfStock')}
                  className="w-full px-3 py-2 bg-[var(--bg-tertiary)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                >
                  <option value="all">Tous</option>
                  <option value="inStock">En stock (&gt;5)</option>
                  <option value="lowStock">Stock faible (1-5)</option>
                  <option value="outOfStock">Rupture (0)</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Liste des produits */}
      {filteredProducts.length === 0 ? (
        <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] p-8 md:p-12 text-center">
          <Package className="h-12 w-12 md:h-16 md:w-16 text-[var(--text-muted)] mx-auto mb-4" />
          <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">Aucun produit</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-4">Commencez par créer votre premier produit</p>
          <button
            onClick={() => {
              setEditingProduct(null)
              setIsModalOpen(true)
            }}
            className="bg-[var(--primary)] text-white px-4 py-2 rounded-xl hover:bg-[var(--primary-hover)] transition-all"
          >
            + Ajouter un produit
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        // Vue grille responsive
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onEdit={(p) => {
                setEditingProduct(p)
                setIsModalOpen(true)
              }}
              onDelete={handleDeleteProduct}
            />
          ))}
        </div>
      ) : (
        // Vue liste responsive
        <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[var(--bg-tertiary)]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">Produit</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase hidden sm:table-cell">Variantes</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">Stock</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase hidden md:table-cell">Prix</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredProducts.map((product) => {
                  const totalStock = getTotalStock(product)
                  const variantCount = product.variants?.length || 0
                  const defaultVariant = product.variants?.find(v => v.name === 'Default') || product.variants?.[0]
                  const salePrice = defaultVariant?.prices?.find(p => p.type === 'sale')
                  
                  return (
                    <tr key={product.id} className="hover:bg-[var(--bg-tertiary)] transition-colors">
                      <td className="px-4 py-3">
                        <Link href={`/products/${product.id}`} className="font-medium text-[var(--text-primary)] hover:text-[var(--primary)] transition-colors">
                          {product.name}
                        </Link>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          {new Date(product.created_at).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--text-secondary)] hidden sm:table-cell">
                        {variantCount} variante{variantCount !== 1 ? 's' : ''}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`font-semibold text-sm ${
                          totalStock === 0 ? 'text-[var(--error)]' : totalStock <= 5 ? 'text-[var(--warning)]' : 'text-[var(--success)]'
                        }`}>
                          {totalStock}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--text-primary)] hidden md:table-cell">
                        {salePrice ? `${salePrice.amount.toLocaleString()} ${salePrice.currency}` : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <Link
                            href={`/products/${product.id}`}
                            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--primary)] rounded-lg hover:bg-[var(--primary-light)] transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            onClick={() => {
                              setEditingProduct(product)
                              setIsModalOpen(true)
                            }}
                            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--primary)] rounded-lg hover:bg-[var(--primary-light)] transition-colors"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(product.id)}
                            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--error)] rounded-lg hover:bg-[var(--error-light)] transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      <AddProductModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingProduct(null)
        }}
        onSuccess={fetchProducts}
        initialData={editingProduct || undefined}
      />
    </div>
  )
}