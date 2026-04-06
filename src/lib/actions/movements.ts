// src/lib/actions/movements.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { CreateMovementInput } from '@/types'

export async function createMovement(data: CreateMovementInput) {
  const supabase = await createClient()

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) throw new Error('Unauthorized')

  if (data.quantity <= 0) throw new Error('Quantity must be greater than 0')

  // Check current stock for sale/loss
  if (data.type === 'sale' || data.type === 'loss') {
    const { data: movements } = await supabase
      .from('stock_movements')
      .select('type, quantity')
      .eq('variant_id', data.variant_id)

    const currentStock = movements?.reduce((sum, m) => {
      if (m.type === 'sale' || m.type === 'loss') {
        return sum - m.quantity
      }
      return sum + m.quantity
    }, 0) || 0

    if (currentStock < data.quantity) {
      throw new Error(`Insufficient stock. Available: ${currentStock}`)
    }
  }

  // Create stock movement
  const { error } = await supabase
    .from('stock_movements')
    .insert({
      variant_id: data.variant_id,
      user_id: user.id,
      type: data.type,
      quantity: data.quantity,
      reference_type: data.reference_type,
      reference_id: data.reference_id
    })

  if (error) throw new Error(error.message)

  revalidatePath('/dashboard')
  revalidatePath('/products')
  revalidatePath('/movements')
  revalidatePath('/deliveries')
  
  const { data: variant } = await supabase
    .from('product_variants')
    .select('product_id')
    .eq('id', data.variant_id)
    .single()

  if (variant) revalidatePath(`/products/${variant.product_id}`)

  return true
}

export async function getVariantStock(variantId: string): Promise<number> {
  const supabase = await createClient()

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
}