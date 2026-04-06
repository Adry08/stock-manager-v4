// src/app/(app)/products/[id]/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ProductVariant, Price, ProductImage } from '@/types'
import { ProductVariantCard } from '@/components/products/ProductVariantCard'
import { AddVariantModal } from '@/components/products/AddVariantModal'
import { MovementModal } from '@/components/products/MovementModal'
import { ProductImages } from '@/components/products/ProductImages'
import { deleteProduct } from '@/lib/actions/products'
import { Package, Plus, ArrowLeft, Trash2, Edit2, TrendingUp, TrendingDown, AlertCircle, CheckCircle } from 'lucide-react'
import Link from 'next/link'
import { AddProductModal } from '@/components/products/AddProductModal'
import { useResponsive } from '@/hooks/useResponsive'
import { useToast } from '@/components/ui/Toast'

interface ProductCategory {
  id: string
  name: string
  slug: string
}

interface ProductWithDetails {
  id: string
  name: string
  category_id: string | null
  is_deleted: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  category: ProductCategory | null
  variants: (ProductVariant & { 
    prices?: Price[] 
    stock?: number
    images?: ProductImage[]
  })[]
  images?: ProductImage[]
}

interface MovementWithDetails {
  id: string
  variant_id: string
  user_id: string | null
  type: 'purchase' | 'sale' | 'adjustment' | 'loss' | 'return'
  quantity: number
  reference_type: string | null
  reference_id: string | null
  created_at: string
  variant: {
    name: string
    sku: string | null
  } | null
  user: {
    email: string
  } | null
}

export default function ProductDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { showToast } = useToast()
  const { isMobile } = useResponsive()
  const productId = params.id as string
  
  const [product, setProduct] = useState<ProductWithDetails | null>(null)
  const [variants, setVariants] = useState<ProductWithDetails['variants']>([])
  const [images, setImages] = useState<ProductImage[]>([])
  const [movements, setMovements] = useState<MovementWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [showVariantModal, setShowVariantModal] = useState(false)
  const [showEditProductModal, setShowEditProductModal] = useState(false)
  const [showMovementModal, setShowMovementModal] = useState<{
    variantId?: string
    variantName?: string
  } | null>(null)
  
  const supabase = createClient()

  const calculateVariantStock = useCallback(async (variantId: string): Promise<number> => {
    const { data: movements } = await supabase
      .from('stock_movements')
      .select('type, quantity')
      .eq('variant_id', variantId)
    
    const stock = movements?.reduce((sum, m) => {
      if (m.type === 'sale' || m.type === 'loss') {
        return sum - m.quantity
      }
      return sum + m.quantity
    }, 0) || 0
    
    return stock
  }, [supabase])

  const fetchProductData = useCallback(async () => {
    setLoading(true)

    const { data: productData } = await supabase
      .from('products')
      .select(`
        *,
        category:categories(id, name, slug),
        variants:product_variants(
          *,
          prices(*),
          images:product_images(*)
        ),
        images:product_images(*)
      `)
      .eq('id', productId)
      .eq('is_deleted', false)
      .single()

    if (!productData) {
      setLoading(false)
      return
    }

    const variantsWithStock = await Promise.all(
      (productData.variants || []).map(async (variant: ProductVariant) => {
        const stock = await calculateVariantStock(variant.id)
        return { ...variant, stock }
      })
    )

    setProduct({ ...productData, variants: variantsWithStock })
    setVariants(variantsWithStock)
    setImages(productData.images || [])

    if (variantsWithStock.length > 0) {
      const { data: movementsData } = await supabase
        .from('stock_movements')
        .select(`
          *,
          variant:product_variants(name, sku),
          user:users(email)
        `)
        .in('variant_id', variantsWithStock.map(v => v.id))
        .order('created_at', { ascending: false })
        .limit(isMobile ? 10 : 20)

      if (movementsData) setMovements(movementsData as MovementWithDetails[])
    }

    setLoading(false)
  }, [supabase, productId, calculateVariantStock, isMobile])

  useEffect(() => {
    fetchProductData()

    const variantsChannel = supabase
      .channel('variants_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'product_variants', filter: `product_id=eq.${productId}` },
        () => fetchProductData()
      )
      .subscribe()

    const movementsChannel = supabase
      .channel('movements_changes')
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'stock_movements' },
        () => fetchProductData()
      )
      .subscribe()

    const imagesChannel = supabase
      .channel('images_changes')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'product_images', filter: `product_id=eq.${productId}` },
        () => fetchProductData()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(variantsChannel)
      supabase.removeChannel(movementsChannel)
      supabase.removeChannel(imagesChannel)
    }
  }, [supabase, productId, fetchProductData])

  const handleDeleteProduct = async () => {
    if (confirm('Êtes-vous sûr de vouloir supprimer ce produit ?')) {
      try {
        await deleteProduct(productId)
        showToast({
          type: 'success',
          title: 'Produit supprimé',
          message: 'Le produit a été supprimé avec succès'
        })
        router.push('/products')
      } catch (error) {
        showToast({
          type: 'error',
          title: 'Erreur',
          message: 'Impossible de supprimer le produit'+error
        })
      }
    }
  }

  const getTotalStock = () => {
    return variants.reduce((sum, v) => sum + (v.stock || 0), 0)
  }

  const getStockStatus = () => {
    const totalStock = getTotalStock()
    if (totalStock === 0) return { text: 'Rupture de stock', color: 'text-[var(--error)]', bg: 'bg-[var(--error-light)]', icon: AlertCircle }
    if (totalStock <= 5) return { text: 'Stock faible', color: 'text-[var(--warning)]', bg: 'bg-[var(--warning-light)]', icon: AlertCircle }
    return { text: 'En stock', color: 'text-[var(--success)]', bg: 'bg-[var(--success-light)]', icon: CheckCircle }
  }

  const getMovementIcon = (type: string) => {
    switch(type) {
      case 'purchase': return <TrendingUp className="h-4 w-4" />
      case 'sale': return <TrendingDown className="h-4 w-4" />
      case 'adjustment': return <AlertCircle className="h-4 w-4" />
      case 'loss': return <TrendingDown className="h-4 w-4" />
      case 'return': return <TrendingUp className="h-4 w-4" />
      default: return <Package className="h-4 w-4" />
    }
  }

  const getMovementColor = (type: string) => {
    const colors: Record<string, string> = {
      purchase: 'bg-[var(--success-light)] text-[var(--success)]',
      sale: 'bg-[var(--error-light)] text-[var(--error)]',
      adjustment: 'bg-[var(--warning-light)] text-[var(--warning)]',
      loss: 'bg-[var(--error-light)] text-[var(--error)]',
      return: 'bg-[var(--info-light)] text-[var(--info)]'
    }
    return colors[type] || 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[var(--primary)]"></div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="text-center py-12">
        <p className="text-[var(--text-secondary)]">Produit non trouvé</p>
        <Link href="/products" className="text-[var(--primary)] hover:text-[var(--primary-hover)] mt-2 inline-block">
          Retour aux produits
        </Link>
      </div>
    )
  }

  const totalStock = getTotalStock()
  const stockStatus = getStockStatus()

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header avec navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            href="/products" 
            className="p-2 hover:bg-[var(--bg-tertiary)] rounded-xl transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-[var(--text-secondary)]" />
          </Link>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">{product.name}</h1>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${stockStatus.bg} ${stockStatus.color}`}>
                <stockStatus.icon className="h-3 w-3 inline mr-1" />
                {stockStatus.text}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <p className="text-sm text-[var(--text-secondary)]">
                {variants.length} variante{variants.length !== 1 ? 's' : ''} • 
                Stock total: <span className={`font-semibold ${
                  totalStock === 0 ? 'text-[var(--error)]' : totalStock <= 5 ? 'text-[var(--warning)]' : 'text-[var(--success)]'
                }`}>{totalStock}</span>
              </p>
              {product.category && (
                <span className="text-xs bg-[var(--bg-tertiary)] text-[var(--text-secondary)] px-2 py-1 rounded-full">
                  {product.category.name}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowEditProductModal(true)}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--primary)] rounded-xl hover:bg-[var(--primary-light)] transition-colors"
          >
            <Edit2 className="h-5 w-5" />
          </button>
          <button
            onClick={handleDeleteProduct}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--error)] rounded-xl hover:bg-[var(--error-light)] transition-colors"
          >
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Contenu principal - responsive 1/3 - 2/3 */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Colonne gauche: Images */}
        <div className="lg:w-1/3">
          <ProductImages 
            productId={productId} 
            images={images} 
            onUpdate={fetchProductData} 
          />
        </div>

        {/* Colonne droite: Variants et mouvements */}
        <div className="lg:w-2/3 space-y-6">
          {/* Variants Section */}
          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] overflow-hidden">
            <div className="px-4 md:px-6 py-4 border-b border-[var(--border)] flex justify-between items-center flex-wrap gap-2">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">Variantes</h2>
              <button
                onClick={() => setShowVariantModal(true)}
                className="bg-[var(--primary)] text-white px-3 py-1.5 rounded-xl flex items-center gap-2 text-sm hover:bg-[var(--primary-hover)] transition-all"
              >
                <Plus className="h-4 w-4" /> Ajouter une variante
              </button>
            </div>
            <div className="p-4 md:p-6">
              {variants.length === 0 ? (
                <div className="text-center py-8 md:py-12">
                  <Package className="h-12 w-12 text-[var(--text-muted)] mx-auto mb-3" />
                  <p className="text-[var(--text-secondary)]">Aucune variante</p>
                  <button
                    onClick={() => setShowVariantModal(true)}
                    className="mt-2 text-[var(--primary)] hover:text-[var(--primary-hover)] text-sm"
                  >
                    Créer votre première variante
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {variants.map((variant) => (
                    <ProductVariantCard
                      key={variant.id}
                      variant={variant}
                      productName={product.name}
                      onMovement={(variantId, variantName) => 
                        setShowMovementModal({ variantId, variantName })
                      }
                      onUpdate={fetchProductData}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Movements Section */}
          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] overflow-hidden">
            <div className="px-4 md:px-6 py-4 border-b border-[var(--border)]">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">Mouvements récents</h2>
            </div>
            <div className="divide-y divide-[var(--border)] max-h-[400px] overflow-y-auto">
              {movements.length === 0 ? (
                <div className="px-4 md:px-6 py-8 md:py-12 text-center text-[var(--text-secondary)]">
                  <TrendingUp className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p>Aucun mouvement</p>
                </div>
              ) : (
                movements.map((movement) => (
                  <div key={movement.id} className="px-4 md:px-6 py-3 md:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-tertiary)] transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl ${getMovementColor(movement.type)}`}>
                        {getMovementIcon(movement.type)}
                      </div>
                      <div>
                        <p className="font-medium text-[var(--text-primary)] text-sm md:text-base">
                          {movement.type === 'purchase' && '+'}
                          {movement.type === 'sale' && '-'}
                          {movement.type === 'adjustment' && '±'}
                          {movement.type === 'loss' && '-'}
                          {movement.type === 'return' && '+'}
                          {movement.quantity} unités
                          <span className="text-xs text-[var(--text-muted)] ml-2">
                            ({movement.variant?.name || 'Variante inconnue'})
                          </span>
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {new Date(movement.created_at).toLocaleString()}
                          {movement.user && ` • par ${movement.user.email}`}
                        </p>
                      </div>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getMovementColor(movement.type)}`}>
                      {movement.type === 'purchase' ? 'ACHAT' :
                       movement.type === 'sale' ? 'VENTE' :
                       movement.type === 'adjustment' ? 'AJUSTEMENT' :
                       movement.type === 'loss' ? 'PERTE' : 'RETOUR'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <AddVariantModal
        isOpen={showVariantModal}
        onClose={() => setShowVariantModal(false)}
        productId={productId}
        onSuccess={fetchProductData}
      />

      <AddProductModal
        isOpen={showEditProductModal}
        onClose={() => setShowEditProductModal(false)}
        onSuccess={fetchProductData}
        initialData={{ id: product.id, name: product.name }}
      />

      {showMovementModal && (
        <MovementModal
          isOpen={true}
          onClose={() => setShowMovementModal(null)}
          variantId={showMovementModal.variantId}
          variantName={showMovementModal.variantName}
          productName={product.name}
          onSuccess={fetchProductData}
        />
      )}
    </div>
  )
}