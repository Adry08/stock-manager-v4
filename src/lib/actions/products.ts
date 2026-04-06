// src/lib/actions/products.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { CreateProductInput } from '@/types'

export async function createProduct(data: CreateProductInput) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { data: product, error } = await supabase
    .from('products')
    .insert({
      name: data.name,
      category_id: data.category_id || null,
      created_by: user.id
    })
    .select()
    .single()

  if (error) throw new Error(error.message)

  revalidatePath('/products')
  return product
}

export async function updateProduct(id: string, data: Partial<CreateProductInput>) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('products')
    .update({
      name: data.name,
      category_id: data.category_id
    })
    .eq('id', id)
    .eq('is_deleted', false)

  if (error) throw new Error(error.message)

  revalidatePath('/products')
  revalidatePath(`/products/${id}`)
}

export async function deleteProduct(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('products')
    .update({ is_deleted: true })
    .eq('id', id)

  if (error) throw new Error(error.message)

  revalidatePath('/products')
}

export async function getProduct(id: string) {
  const supabase = await createClient()

  const { data: product, error } = await supabase
    .from('products')
    .select(`
      *,
      category:categories(*),
      variants:product_variants(
        *,
        prices(*),
        images:product_images(*)
      ),
      images:product_images(*)
    `)
    .eq('id', id)
    .eq('is_deleted', false)
    .single()

  if (error) throw new Error(error.message)
  
  // Calculate current stock for each variant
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
      
      // Get current sale price
      const { data: salePrice } = await supabase
        .from('prices')
        .select('*')
        .eq('variant_id', variant.id)
        .eq('type', 'sale')
        .order('created_at', { ascending: false })
        .limit(1)
        .single()
      
      variant.current_sale_price = salePrice
      
      // Get current purchase price
      const { data: purchasePrice } = await supabase
        .from('prices')
        .select('*')
        .eq('variant_id', variant.id)
        .eq('type', 'purchase')
        .order('created_at', { ascending: false })
        .limit(1)
        .single()
      
      variant.current_purchase_price = purchasePrice
    }
  }

  return product
}

export async function getProducts() {
  const supabase = await createClient()

  const { data: products, error } = await supabase
    .from('products')
    .select(`
      *,
      category:categories(*),
      variants:product_variants(
        *,
        prices(*)
      )
    `)
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  
  // Calculate stock for each variant
  for (const product of products) {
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
        
        // Get current sale price
        const { data: salePrice } = await supabase
          .from('prices')
          .select('amount')
          .eq('variant_id', variant.id)
          .eq('type', 'sale')
          .order('created_at', { ascending: false })
          .limit(1)
          .single()
        
        variant.current_price = salePrice?.amount || 0
      }
    }
  }

  return products
}