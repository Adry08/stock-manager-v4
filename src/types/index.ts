// src/types/index.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json }
  | Json[]

// ============================================
// CATEGORY
// ============================================

export interface Category {
  id: string
  name: string
  slug: string
  parent_id: string | null
  children?: Category[]
}

// ============================================
// PRODUCT & VARIANTS
// ============================================

export interface Product {
  id: string
  name: string
  category_id: string | null
  is_deleted: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  category?: Category
  variants?: ProductVariant[]
  images?: ProductImage[]
}

export interface ProductVariant {
  id: string
  product_id: string
  name: string
  sku: string | null
  attributes: Record<string, string | number> | null
  created_by: string | null
  created_at: string
  updated_at: string
  prices?: Price[]
  stock?: number
  product?: Product
  images?: ProductImage[]
}

export interface Price {
  id: string
  variant_id: string
  type: 'purchase' | 'sale'
  amount: number
  currency: string
  created_at: string
}

export interface ProductImage {
  id: string
  product_id: string | null
  variant_id: string | null
  url: string
  position: number
  is_main: boolean
}

// ============================================
// STOCK MOVEMENTS
// ============================================

export interface StockMovement {
  id: string
  variant_id: string
  user_id: string | null
  type: 'purchase' | 'sale' | 'adjustment' | 'loss' | 'return'
  quantity: number
  reference_type: string | null
  reference_id: string | null
  created_at: string
  variant?: ProductVariant
  user?: { email: string }
}

// ============================================
// ORDERS & DELIVERIES
// ============================================

export interface Order {
  id: string
  total_amount: number | null
  status: 'pending' | 'processing' | 'completed' | 'cancelled'
  created_at: string
  items?: OrderItem[]
  delivery?: Delivery | null
}

export interface OrderItem {
  id: string
  order_id: string
  variant_id: string
  quantity: number
  price: number
  variant?: ProductVariant & { product?: Product }
}

export interface Delivery {
  id: string
  order_id: string | null
  client_name: string | null
  phone: string | null
  address: string | null
  description: string | null
  delivery_fee: number
  status: 'pending' | 'shipped' | 'delivered' | 'cancelled'
  scheduled_at: string | null
  delivered_at: string | null
  created_at: string
  order?: Order
}

// ============================================
// SUPPLIES
// ============================================

export interface Supply {
  id: string
  supplier_name: string | null
  location: string | null
  description: string | null
  received_at: string | null
  created_at: string
  items?: SupplyItem[]
}

export interface SupplyItem {
  id: string
  supply_id: string
  variant_id: string
  quantity: number
  purchase_price: number | null
  variant?: ProductVariant
}

// ============================================
// INPUT TYPES (for Server Actions)
// ============================================

export interface CreateProductInput {
  name: string
  category_id?: string
}

export interface CreateVariantInput {
  product_id: string
  name: string
  sku?: string
  attributes?: Record<string, string | number>
  sale_price?: number
  purchase_price?: number
  currency?: string
  initial_stock?: number
}

export interface CreateMovementInput {
  variant_id: string
  type: 'purchase' | 'sale' | 'adjustment' | 'loss' | 'return'
  quantity: number
  reference_type?: string
  reference_id?: string
}

export interface CreateOrderInput {
  items: { variant_id: string; quantity: number; price: number }[]
  delivery?: {
    client_name: string
    phone: string
    address: string
    delivery_fee?: number
    scheduled_at?: string
  }
}

export interface UpdateOrderInput {
  status?: 'pending' | 'processing' | 'completed' | 'cancelled'
  delivery_status?: 'pending' | 'shipped' | 'delivered' | 'cancelled'
}

// ============================================
// DASHBOARD
// ============================================

export interface DashboardStats {
  totalProducts: number
  totalVariants: number
  totalStockValue: number
  lowStockCount: number
  outOfStockCount: number
  recentMovements: (StockMovement & { variant: { name: string; sku: string | null; product: { name: string } } })[]
  recentOrders: Order[]
  pendingDeliveries: number
}

export interface ActivityLog {
  id: string
  table_name: string
  action: 'INSERT' | 'UPDATE' | 'DELETE'
  record_id: string | null
  user_id: string | null
  old_data: Json | null
  new_data: Json | null
  created_at: string
}

// ============================================
// TYPE GUARDS FOR ACTIVITY LOGS
// ============================================

export interface ProductLogData {
  id: string
  name: string
  [key: string]: Json
}

export interface StockMovementLogData {
  id: string
  type: 'purchase' | 'sale' | 'adjustment' | 'loss' | 'return'
  quantity: number
  variant_id: string
  [key: string]: Json
}

export const isProductData = (data: Json | null): data is ProductLogData => {
  return data !== null && typeof data === 'object' && 'name' in data && typeof data.name === 'string'
}

export const isStockMovementData = (data: Json | null): data is StockMovementLogData => {
  return data !== null && typeof data === 'object' && 'type' in data && 'quantity' in data
}