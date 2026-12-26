-- Misc: limits the profile-image and wallet-receipt buckets to 100 KiB.
-- Requires core/202611180002_core_profile_completion.sql and wallet/202611180007.
do $$
declare
  updated_bucket_count integer;
begin
  update storage.buckets
  set file_size_limit = 102400
  where id in ('profile-images', 'wallet-receipts')
    and allowed_mime_types && array['image/png', 'image/jpeg', 'image/webp']::text[];

  get diagnostics updated_bucket_count = row_count;
  if updated_bucket_count <> 2 then
    raise exception 'Expected to update profile-images and wallet-receipts buckets; found %', updated_bucket_count;
  end if;
end;
$$;
