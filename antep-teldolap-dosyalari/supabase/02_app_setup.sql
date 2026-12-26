-- ANTEP TELDOLAP - Uygulama güvenliği ve sipariş işlemleri
-- Bu dosyayı Supabase SQL Editor'da, ilk kurulumdan SONRA çalıştırın.


-- Kayıt sırasında ad, telefon ve adres bilgilerini auth metadata'dan profile aktar.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, address, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(new.raw_user_meta_data ->> 'address', ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Müşteriler kendi profil bilgilerini güncelleyebilir; rolünü değiştiremez.
drop policy if exists "profile_customer_update_own" on public.profiles;
create policy "profile_customer_update_own" on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()) and role = 'customer');

-- Yalnızca yönetici ödeme hareketi ekleyebilir.
-- (Mevcut admin all policy korunur.)

-- Sipariş oluşturma: fiyatı ve ürün adını sunucudan alır, stok kontrolü yapar.
create or replace function public.place_customer_order(
  p_items jsonb,
  p_delivery_address text,
  p_payment_method text,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_order_id uuid;
  v_total numeric(12,2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty numeric(12,3);
  v_subtotal numeric(12,2);
begin
  if v_uid is null then
    raise exception 'Sipariş vermek için giriş yapmalısınız.';
  end if;
  if coalesce(trim(p_delivery_address), '') = '' then
    raise exception 'Teslimat adresi zorunludur.';
  end if;
  if p_payment_method not in ('cash','card','veresiye') then
    raise exception 'Geçersiz ödeme yöntemi.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Sepetiniz boş.';
  end if;

  insert into public.orders(customer_id, status, payment_method, delivery_address, total_amount, notes)
  values (v_uid, 'pending', p_payment_method, trim(p_delivery_address), 0, p_notes)
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'quantity')::numeric;
    if v_qty <= 0 then raise exception 'Ürün miktarı geçersiz.'; end if;

    select * into v_product
    from public.products
    where id = (v_item->>'product_id')::uuid and is_active = true
    for update;

    if not found then raise exception 'Ürün bulunamadı veya satışta değil.'; end if;
    if v_product.stock_quantity < v_qty then
      raise exception 'Yetersiz stok: %', v_product.name;
    end if;

    v_subtotal := round(v_product.price * v_qty, 2);
    v_total := v_total + v_subtotal;

    insert into public.order_items(order_id, product_id, product_name, quantity, unit, unit_price, subtotal)
    values (v_order_id, v_product.id, v_product.name, v_qty, v_product.sale_unit, v_product.price, v_subtotal);

    update public.products set stock_quantity = stock_quantity - v_qty where id = v_product.id;
  end loop;

  update public.orders set total_amount = v_total where id = v_order_id;

  if p_payment_method = 'veresiye' then
    insert into public.customer_transactions(customer_id, order_id, transaction_type, amount, description)
    values (v_uid, v_order_id, 'charge', v_total, 'Veresiye sipariş');
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.place_customer_order(jsonb,text,text,text) from public;
grant execute on function public.place_customer_order(jsonb,text,text,text) to authenticated;

-- Ürün fotoğrafları için herkese açık görüntüleme, yalnızca yönetici yükleme/değiştirme/silme.
insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do update set public = true;

drop policy if exists "product_images_public_read" on storage.objects;
create policy "product_images_public_read" on storage.objects
for select using (bucket_id = 'products');

drop policy if exists "product_images_admin_insert" on storage.objects;
create policy "product_images_admin_insert" on storage.objects
for insert to authenticated
with check (bucket_id = 'products' and (select public.is_admin()));

drop policy if exists "product_images_admin_update" on storage.objects;
create policy "product_images_admin_update" on storage.objects
for update to authenticated
using (bucket_id = 'products' and (select public.is_admin()))
with check (bucket_id = 'products' and (select public.is_admin()));

drop policy if exists "product_images_admin_delete" on storage.objects;
create policy "product_images_admin_delete" on storage.objects
for delete to authenticated
using (bucket_id = 'products' and (select public.is_admin()));

-- İlk yönetici: auth hesabı mevcutsa admin rolünü tekrar güvenle tanımlar.
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id and u.email = 'attorer27@gmail.com';
