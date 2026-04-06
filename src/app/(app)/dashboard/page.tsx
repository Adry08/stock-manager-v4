// src/app/(app)/dashboard/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { 
  Package, DollarSign, ShoppingCart, Truck, 
  TrendingUp, AlertTriangle, ArrowUpRight, ArrowDownRight,
  Zap, Clock, CheckCircle, XCircle
} from 'lucide-react'
import Link from 'next/link'
import { useResponsive } from '@/hooks/useResponsive'

// Types
interface DashboardStats {
  totalProducts: number
  totalVariants: number
  totalStockValue: number
  lowStockCount: number
  outOfStockCount: number
  totalOrders: number
  pendingOrders: number
  totalDeliveries: number
  pendingDeliveries: number
  monthlySales: number
  monthlySalesCount: number
}

interface RecentActivity {
  id: string
  type: 'order' | 'movement' | 'delivery'
  title: string
  description: string
  amount?: number
  status: string
  created_at: string
}

interface LowStockItem {
  id: string
  name: string
  stock: number
  price: number
  currency: string
}

export default function DashboardPage() {
  const { isMobile } = useResponsive()
  const [stats, setStats] = useState<DashboardStats>({
    totalProducts: 0,
    totalVariants: 0,
    totalStockValue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    totalOrders: 0,
    pendingOrders: 0,
    totalDeliveries: 0,
    pendingDeliveries: 0,
    monthlySales: 0,
    monthlySalesCount: 0
  })
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([])
  const [lowStockProducts, setLowStockProducts] = useState<LowStockItem[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  const fetchDashboardData = useCallback(async () => {
    setLoading(true)

    const { data: products } = await supabase
      .from('products')
      .select('*, variants:product_variants(*, prices(*))')
      .eq('is_deleted', false)

    let totalStockValue = 0
    let lowStockCount = 0
    let outOfStockCount = 0
    let totalVariants = 0
    const lowStockItems: LowStockItem[] = []

    if (products) {
      for (const product of products) {
        if (product.variants) {
          for (const variant of product.variants) {
            totalVariants++
            
            const { data: movements } = await supabase
              .from('stock_movements')
              .select('type, quantity')
              .eq('variant_id', variant.id)
            
            const stock = movements?.reduce((sum, m) => {
              if (m.type === 'sale' || m.type === 'loss') return sum - m.quantity
              return sum + m.quantity
            }, 0) || 0
            
            const salePrice = variant.prices?.find((p: { type: string }) => p.type === 'sale')
            if (salePrice && stock > 0) {
              totalStockValue += salePrice.amount * stock
            }
            
            if (stock > 0 && stock <= 5) {
              lowStockCount++
              lowStockItems.push({
                id: variant.id,
                name: `${product.name} - ${variant.name}`,
                stock,
                price: salePrice?.amount || 0,
                currency: salePrice?.currency || 'MGA'
              })
            } else if (stock === 0) {
              outOfStockCount++
            }
          }
        }
      }
    }

    const { data: orders } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })

    const totalOrders = orders?.length || 0
    const pendingOrders = orders?.filter(o => o.status === 'pending').length || 0
    
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
    const monthlyOrders = orders?.filter(o => 
      o.created_at >= startOfMonth && o.status === 'completed'
    ) || []
    const monthlySales = monthlyOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0)
    const monthlySalesCount = monthlyOrders.length

    const { data: deliveries } = await supabase
      .from('deliveries')
      .select('*')
    
    const totalDeliveries = deliveries?.length || 0
    const pendingDeliveries = deliveries?.filter(d => d.status === 'pending').length || 0

    const activities: RecentActivity[] = []

    const recentOrders = orders?.slice(0, 5) || []
    recentOrders.forEach(order => {
      activities.push({
        id: order.id,
        type: 'order',
        title: `Commande #${order.id.slice(0, 8)}`,
        description: `Total: ${order.total_amount?.toLocaleString()} MGA`,
        amount: order.total_amount,
        status: order.status,
        created_at: order.created_at
      })
    })

    const { data: recentMovements } = await supabase
      .from('stock_movements')
      .select('*, variant:product_variants(name, product:products(name))')
      .order('created_at', { ascending: false })
      .limit(5)

    recentMovements?.forEach(movement => {
      const variantName = movement.variant?.name || 'Inconnu'
      const productName = movement.variant?.product?.name || ''
      activities.push({
        id: movement.id,
        type: 'movement',
        title: `${movement.type.toUpperCase()} - ${productName} ${variantName}`,
        description: `${movement.type === 'sale' || movement.type === 'loss' ? '-' : '+'}${movement.quantity} unités`,
        status: movement.type,
        created_at: movement.created_at
      })
    })

    activities.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    const recentActivitiesList = activities.slice(0, isMobile ? 5 : 10)

    setStats({
      totalProducts: products?.length || 0,
      totalVariants,
      totalStockValue,
      lowStockCount,
      outOfStockCount,
      totalOrders,
      pendingOrders,
      totalDeliveries,
      pendingDeliveries,
      monthlySales,
      monthlySalesCount
    })
    setRecentActivities(recentActivitiesList)
    setLowStockProducts(lowStockItems.slice(0, isMobile ? 3 : 5))
    setLoading(false)
  }, [supabase, isMobile])

  useEffect(() => {
    fetchDashboardData()

    const ordersChannel = supabase
      .channel('orders_dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => fetchDashboardData())
      .subscribe()

    const movementsChannel = supabase
      .channel('movements_dashboard')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'stock_movements' }, () => fetchDashboardData())
      .subscribe()

    const deliveriesChannel = supabase
      .channel('deliveries_dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => fetchDashboardData())
      .subscribe()

    return () => {
      supabase.removeChannel(ordersChannel)
      supabase.removeChannel(movementsChannel)
      supabase.removeChannel(deliveriesChannel)
    }
  }, [supabase, fetchDashboardData])

  const getStatusColor = (status: string): string => {
    const colors: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
      completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
      cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
      shipped: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
      delivered: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
      purchase: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      sale: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
      adjustment: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
      loss: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
      return: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
    }
    return colors[status] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
  }

  const getActivityIcon = (type: string): React.ReactNode => {
    switch(type) {
      case 'order': return <ShoppingCart className="h-4 w-4" />
      case 'movement': return <TrendingUp className="h-4 w-4" />
      case 'delivery': return <Truck className="h-4 w-4" />
      default: return <Package className="h-4 w-4" />
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64 md:h-96">
        <div className="animate-spin rounded-full h-10 w-10 md:h-12 md:w-12 border-b-2 border-[var(--primary)]"></div>
      </div>
    )
  }

  return (
    // Plus de pb-20 ici - le layout gère déjà le padding bottom
    <div className="space-y-4 md:space-y-6 lg:space-y-8">
      {/* Header avec effet glassmorphique */}
      <div className="relative overflow-hidden bg-[var(--gradient-hero)] rounded-2xl md:rounded-3xl p-5 md:p-6 lg:p-8 text-white">
        <div className="absolute inset-0 bg-black/20" />
        <div className="relative z-10">
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-1 md:mb-2 animate-fade-in-up">
            Dashboard
          </h1>
          <p className="text-white/80 text-sm md:text-base animate-fade-in-up animation-delay-100">
            Bienvenue ! Voici l&apos;état de votre stock en temps réel
          </p>
        </div>
        <div className="absolute top-0 right-0 w-32 h-32 md:w-48 md:h-48 lg:w-64 lg:h-64 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16 md:-mr-24 md:-mt-24" />
        <div className="absolute bottom-0 left-0 w-24 h-24 md:w-32 md:h-32 lg:w-48 lg:h-48 bg-white/10 rounded-full blur-2xl -ml-12 -mb-12 md:-ml-16 md:-mb-16" />
      </div>

      {/* Stats Grid - Responsive 1/2/4 colonnes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 lg:gap-6">
        {/* Total Products */}
        <Link href="/products" className="group">
          <div className="bg-[var(--bg-secondary)] rounded-xl md:rounded-2xl border border-[var(--border)] p-4 md:p-5 lg:p-6 shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] transition-all duration-300 hover:-translate-y-1 active:scale-98">
            <div className="flex items-center justify-between mb-3 md:mb-4">
              <div className="p-2 md:p-3 rounded-xl bg-[var(--primary-light)]">
                <Package className="h-4 w-4 md:h-5 md:w-5 lg:h-6 lg:w-6 text-[var(--primary)]" />
              </div>
              <div className="flex items-center gap-1 text-xs md:text-sm text-green-500">
                <ArrowUpRight className="h-3 w-3 md:h-4 md:w-4" />
                <span>12%</span>
              </div>
            </div>
            <h3 className="text-xl md:text-2xl lg:text-3xl font-bold text-[var(--text-primary)]">
              {stats.totalProducts}
            </h3>
            <p className="text-[var(--text-secondary)] text-xs md:text-sm mt-1">Produits</p>
            <p className="text-[var(--text-muted)] text-xs mt-1">{stats.totalVariants} variantes</p>
          </div>
        </Link>

        {/* Stock Value */}
        <Link href="/products" className="group">
          <div className="bg-[var(--bg-secondary)] rounded-xl md:rounded-2xl border border-[var(--border)] p-4 md:p-5 lg:p-6 shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] transition-all duration-300 hover:-translate-y-1 active:scale-98">
            <div className="flex items-center justify-between mb-3 md:mb-4">
              <div className="p-2 md:p-3 rounded-xl bg-[var(--success-light)]">
                <DollarSign className="h-4 w-4 md:h-5 md:w-5 lg:h-6 lg:w-6 text-[var(--success)]" />
              </div>
              <div className="flex items-center gap-1 text-xs md:text-sm text-green-500">
                <ArrowUpRight className="h-3 w-3 md:h-4 md:w-4" />
                <span>8%</span>
              </div>
            </div>
            <h3 className="text-xl md:text-2xl lg:text-3xl font-bold text-[var(--text-primary)] truncate">
              {stats.totalStockValue.toLocaleString()} MGA
            </h3>
            <p className="text-[var(--text-secondary)] text-xs md:text-sm mt-1">Valeur du stock</p>
          </div>
        </Link>

        {/* Orders */}
        <Link href="/orders" className="group">
          <div className="bg-[var(--bg-secondary)] rounded-xl md:rounded-2xl border border-[var(--border)] p-4 md:p-5 lg:p-6 shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] transition-all duration-300 hover:-translate-y-1 active:scale-98">
            <div className="flex items-center justify-between mb-3 md:mb-4">
              <div className="p-2 md:p-3 rounded-xl bg-[var(--info-light)]">
                <ShoppingCart className="h-4 w-4 md:h-5 md:w-5 lg:h-6 lg:w-6 text-[var(--info)]" />
              </div>
              <div className="flex items-center gap-1 text-xs md:text-sm text-red-500">
                <ArrowDownRight className="h-3 w-3 md:h-4 md:w-4" />
                <span>3%</span>
              </div>
            </div>
            <h3 className="text-xl md:text-2xl lg:text-3xl font-bold text-[var(--text-primary)]">
              {stats.totalOrders}
            </h3>
            <p className="text-[var(--text-secondary)] text-xs md:text-sm mt-1">Commandes</p>
            <p className="text-[var(--text-muted)] text-xs mt-1">{stats.pendingOrders} en attente</p>
          </div>
        </Link>

        {/* Deliveries */}
        <Link href="/deliveries" className="group">
          <div className="bg-[var(--bg-secondary)] rounded-xl md:rounded-2xl border border-[var(--border)] p-4 md:p-5 lg:p-6 shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] transition-all duration-300 hover:-translate-y-1 active:scale-98">
            <div className="flex items-center justify-between mb-3 md:mb-4">
              <div className="p-2 md:p-3 rounded-xl bg-[var(--warning-light)]">
                <Truck className="h-4 w-4 md:h-5 md:w-5 lg:h-6 lg:w-6 text-[var(--warning)]" />
              </div>
              <div className="flex items-center gap-1 text-xs md:text-sm text-green-500">
                <ArrowUpRight className="h-3 w-3 md:h-4 md:w-4" />
                <span>5%</span>
              </div>
            </div>
            <h3 className="text-xl md:text-2xl lg:text-3xl font-bold text-[var(--text-primary)]">
              {stats.totalDeliveries}
            </h3>
            <p className="text-[var(--text-secondary)] text-xs md:text-sm mt-1">Livraisons</p>
            <p className="text-[var(--text-muted)] text-xs mt-1">{stats.pendingDeliveries} en attente</p>
          </div>
        </Link>
      </div>

      {/* Alert Cards - 1/2/3 colonnes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 lg:gap-6">
        {/* Low Stock */}
        <div className="bg-[var(--bg-secondary)] rounded-xl md:rounded-2xl border border-[var(--border)] p-4 md:p-5 lg:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl md:text-3xl font-bold text-[var(--warning)]">{stats.lowStockCount}</p>
              <p className="text-[var(--text-secondary)] text-xs md:text-sm mt-1">Stock faible</p>
            </div>
            <div className="p-2 md:p-3 rounded-xl bg-[var(--warning-light)]">
              <AlertTriangle className="h-5 w-5 md:h-6 md:w-6 text-[var(--warning)]" />
            </div>
          </div>
        </div>

        {/* Out of Stock */}
        <div className="bg-[var(--bg-secondary)] rounded-xl md:rounded-2xl border border-[var(--border)] p-4 md:p-5 lg:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl md:text-3xl font-bold text-[var(--error)]">{stats.outOfStockCount}</p>
              <p className="text-[var(--text-secondary)] text-xs md:text-sm mt-1">Rupture de stock</p>
            </div>
            <div className="p-2 md:p-3 rounded-xl bg-[var(--error-light)]">
              <XCircle className="h-5 w-5 md:h-6 md:w-6 text-[var(--error)]" />
            </div>
          </div>
        </div>

        {/* Monthly Sales */}
        <div className="bg-[var(--bg-secondary)] rounded-xl md:rounded-2xl border border-[var(--border)] p-4 md:p-5 lg:p-6 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xl md:text-2xl lg:text-3xl font-bold text-[var(--success)] truncate">
                {stats.monthlySales.toLocaleString()} MGA
              </p>
              <p className="text-[var(--text-secondary)] text-xs md:text-sm mt-1">Ventes mensuelles</p>
              <p className="text-[var(--text-muted)] text-xs mt-1">{stats.monthlySalesCount} commandes</p>
            </div>
            <div className="p-2 md:p-3 rounded-xl bg-[var(--success-light)]">
              <TrendingUp className="h-5 w-5 md:h-6 md:w-6 text-[var(--success)]" />
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity & Low Stock - Layout adaptatif */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        {/* Recent Activity */}
        <div className="bg-[var(--bg-secondary)] rounded-xl md:rounded-2xl border border-[var(--border)] overflow-hidden">
          <div className="px-4 md:px-6 py-3 md:py-4 border-b border-[var(--border)]">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 md:h-5 md:w-5 text-[var(--primary)]" />
              <h2 className="text-base md:text-lg font-semibold text-[var(--text-primary)]">
                Activité récente
              </h2>
            </div>
          </div>
          <div className="divide-y divide-[var(--border)] max-h-[400px] md:max-h-[500px] overflow-y-auto">
            {recentActivities.length === 0 ? (
              <div className="px-4 md:px-6 py-8 md:py-12 text-center text-[var(--text-secondary)]">
                <Zap className="h-8 w-8 md:h-12 md:w-12 mx-auto mb-3 opacity-50" />
                <p>Aucune activité récente</p>
              </div>
            ) : (
              recentActivities.map((activity) => (
                <div key={activity.id} className="px-4 md:px-6 py-3 md:py-4 flex items-center justify-between hover:bg-[var(--bg-tertiary)] transition-colors active:bg-[var(--bg-tertiary)]">
                  <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
                    <div className="p-1.5 md:p-2 rounded-lg bg-[var(--bg-tertiary)] text-[var(--text-secondary)] shrink-0">
                      {getActivityIcon(activity.type)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[var(--text-primary)] text-sm md:text-base truncate">
                        {activity.title}
                      </p>
                      <p className="text-[var(--text-secondary)] text-xs md:text-sm truncate">
                        {activity.description}
                      </p>
                      <p className="text-[var(--text-muted)] text-xs mt-0.5">
                        {new Date(activity.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(activity.status)} shrink-0 ml-2`}>
                    {activity.status.toUpperCase()}
                  </span>
                </div>
              ))
            )}
          </div>
          <div className="px-4 md:px-6 py-3 md:py-4 border-t border-[var(--border)] bg-[var(--bg-tertiary)]">
            <Link href="/movements" className="text-[var(--primary)] hover:text-[var(--primary-hover)] text-sm font-medium flex items-center gap-1">
              Voir toute l&apos;activité
              <ArrowUpRight className="h-3 w-3 md:h-4 md:w-4" />
            </Link>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-[var(--bg-secondary)] rounded-xl md:rounded-2xl border border-[var(--border)] overflow-hidden">
          <div className="px-4 md:px-6 py-3 md:py-4 border-b border-[var(--border)]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 md:h-5 md:w-5 text-[var(--warning)]" />
              <h2 className="text-base md:text-lg font-semibold text-[var(--text-primary)]">
                Alertes stock faible
              </h2>
            </div>
          </div>
          <div className="divide-y divide-[var(--border)] max-h-[400px] md:max-h-[500px] overflow-y-auto">
            {lowStockProducts.length === 0 ? (
              <div className="px-4 md:px-6 py-8 md:py-12 text-center text-[var(--text-secondary)]">
                <CheckCircle className="h-8 w-8 md:h-12 md:w-12 mx-auto mb-3 text-[var(--success)] opacity-50" />
                <p>Aucun produit en stock faible</p>
              </div>
            ) : (
              lowStockProducts.map((product) => (
                <div key={product.id} className="px-4 md:px-6 py-3 md:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-tertiary)] transition-colors">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)] text-sm md:text-base truncate">
                      {product.name}
                    </p>
                    <p className="text-[var(--text-secondary)] text-xs md:text-sm">
                      Stock: <span className="font-semibold text-[var(--warning)]">{product.stock}</span> unités
                    </p>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <span className="text-sm font-semibold text-[var(--warning)]">
                      {product.price.toLocaleString()} {product.currency}
                    </span>
                    <Link
                      href="/products"
                      className="text-[var(--primary)] hover:text-[var(--primary-hover)] text-sm font-medium px-3 py-1.5 rounded-lg bg-[var(--primary-light)] active:bg-[var(--primary)]/20 transition-colors"
                    >
                      Commander
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="px-4 md:px-6 py-3 md:py-4 border-t border-[var(--border)] bg-[var(--bg-tertiary)]">
            <Link href="/products" className="text-[var(--primary)] hover:text-[var(--primary-hover)] text-sm font-medium flex items-center gap-1">
              Voir tous les produits
              <ArrowUpRight className="h-3 w-3 md:h-4 md:w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}