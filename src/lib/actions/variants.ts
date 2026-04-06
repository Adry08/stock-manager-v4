// src/lib/actions/variants.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { CreateVariantInput } from '@/types'

export async function createVariant(data: CreateVariantInput) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  // Create variant
  const { data: variant, error: variantError } = await supabase
    .from('product_variants')
    .insert({
      product_id: data.product_id,
      name: data.name,
      sku: data.sku,
      attributes: data.attributes,
      created_by: user.id
    })
    .select()
    .single()

  if (variantError) throw new Error(variantError.message)

  // Add sale price if provided
  if (data.sale_price !== undefined) {
    const { error: priceError } = await supabase
      .from('prices')
      .insert({
        variant_id: variant.id,
        type: 'sale',
        amount: data.sale_price,
        currency: data.currency || 'MGA'
      })

    if (priceError) throw new Error(priceError.message)
  }

  // Add purchase price if provided
  if (data.purchase_price !== undefined) {
    const { error: priceError } = await supabase
      .from('prices')
      .insert({
        variant_id: variant.id,
        type: 'purchase',
        amount: data.purchase_price,
        currency: data.currency || 'MGA'
      })

    if (priceError) throw new Error(priceError.message)
  }

  // Add initial stock if provided
  if (data.initial_stock && data.initial_stock > 0) {
    const { error: movementError } = await supabase
      .from('stock_movements')
      .insert({
        variant_id: variant.id,
        user_id: user.id,
        type: 'purchase',
        quantity: data.initial_stock,
        reference_type: 'initial_stock'
      })

    if (movementError) throw new Error(movementError.message)
  }

  revalidatePath('/products')
  revalidatePath(`/products/${data.product_id}`)
  return variant
}

export async function updateVariant(id: string, data: Partial<CreateVariantInput>) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('product_variants')
    .update({
      name: data.name,
      sku: data.sku,
      attributes: data.attributes,
      updated_at: new Date().toISOString()
    })
    .eq('id', id)

  if (error) throw new Error(error.message)

  // Update sale price if provided
  if (data.sale_price !== undefined) {
    await supabase
      .from('prices')
      .insert({
        variant_id: id,
        type: 'sale',
        amount: data.sale_price,
        currency: data.currency || 'MGA'
      })
  }

  // Update purchase price if provided
  if (data.purchase_price !== undefined) {
    await supabase
      .from('prices')
      .insert({
        variant_id: id,
        type: 'purchase',
        amount: data.purchase_price,
        currency: data.currency || 'MGA'
      })
  }

  const { data: variant } = await supabase
    .from('product_variants')
    .select('product_id')
    .eq('id', id)
    .single()

  if (variant) {
    revalidatePath(`/products/${variant.product_id}`)
  }
  
  revalidatePath('/products')
  return true
}

export async function deleteVariant(id: string) {
  const supabase = await createClient()

  const { data: variant } = await supabase
    .from('product_variants')
    .select('product_id')
    .eq('id', id)
    .single()

  const { error } = await supabase
    .from('product_variants')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)

  if (variant) {
    revalidatePath(`/products/${variant.product_id}`)
  }
  
  revalidatePath('/products')
}