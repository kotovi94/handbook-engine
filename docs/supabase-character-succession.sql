
-- Atomic PC succession. Only the server role may invoke this operation.
create or replace function public.d20_releve_character(
  p_campaign uuid, p_source uuid, p_access_version integer, p_expected_xp numeric,
  p_name text, p_class_name text, p_mode text, p_request_id uuid
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  c public.campaigns%rowtype;
  old_pc public.characters%rowtype;
  marks jsonb;
  old_event jsonb;
  event jsonb;
  new_id uuid := pg_catalog.gen_random_uuid();
  at_time timestamptz := pg_catalog.clock_timestamp();
  thresholds numeric[] := array[0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000]::numeric[];
  level_now integer;
  inherited numeric;
begin
  p_name := pg_catalog.btrim(p_name);
  p_class_name := pg_catalog.btrim(coalesce(p_class_name, ''));
  if p_request_id is null or p_name is null or pg_catalog.char_length(p_name) not between 1 and 60
    or pg_catalog.char_length(p_class_name) > 40 or p_mode is null or p_mode not in ('exact','level') then
    raise sqlstate 'PT400' using message = 'Datos de relevo no válidos.';
  end if;
  select * into c from public.campaigns where id = p_campaign for share;
  if not found then raise sqlstate 'PT404' using message = 'Campaña no encontrada.'; end if;
  if coalesce(c.password_hash,'') = '' or c.access_version is distinct from p_access_version then
    raise sqlstate 'PT403' using message = 'Vuelve a desbloquear la campaña protegida.';
  end if;
  if c.system_id <> 'dnd5e2024' then raise sqlstate 'PT400' using message = 'El relevo solo está disponible en D&D.'; end if;

  -- One succession at a time per campaign, including separate source characters.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_campaign::text, 473));
  select * into old_pc from public.characters where id = p_source and campaign_id = p_campaign for update;
  if not found then raise sqlstate 'PT404' using message = 'Personaje no encontrado en esta campaña.'; end if;
  marks := coalesce(old_pc.metadata->'xpSuccession','{}'::jsonb);
  old_event := marks->'outgoing';
  if old_event is not null and old_event <> 'null'::jsonb then
    if old_event->>'id' = p_request_id::text and old_event->>'toName' = p_name and old_event->>'mode' = p_mode then
      return old_event;
    end if;
    raise sqlstate 'PT409' using message = 'Ese personaje ya está retirado.';
  end if;
  if old_pc.metadata->>'kind' = 'npc' then raise sqlstate 'PT400' using message = 'Selecciona un personaje jugador.'; end if;
  if old_pc.xp < 0 or p_expected_xp is distinct from pg_catalog.round(old_pc.xp,2) then
    raise sqlstate 'PT409' using message = 'Los PX cambiaron. Abre otra vez la vista previa.';
  end if;
  if exists (select 1 from public.characters where campaign_id = p_campaign and pg_catalog.lower(pg_catalog.btrim(name)) = pg_catalog.lower(p_name)) then
    raise sqlstate 'PT409' using message = 'Ya existe un personaje con ese nombre.';
  end if;
  select pg_catalog.count(*)::integer into level_now from pg_catalog.unnest(thresholds) as t(n) where t.n <= p_expected_xp;
  inherited := case when p_mode = 'exact' then p_expected_xp else thresholds[level_now] end;
  event := pg_catalog.jsonb_build_object('id',p_request_id,'date',at_time,'mode',p_mode,
    'fromId',old_pc.id,'fromName',old_pc.name,'toId',new_id,'toName',p_name,
    'originalXp',p_expected_xp,'inheritedXp',inherited,'level',level_now);
  insert into public.characters(id,campaign_id,name,player,class_name,xp,color,metadata)
    values(new_id,p_campaign,p_name,old_pc.player,p_class_name,inherited,'#526f65',
      pg_catalog.jsonb_build_object('xpSuccession',pg_catalog.jsonb_build_object('incoming',event)));
  update public.characters set
    metadata = coalesce(metadata,'{}'::jsonb) || pg_catalog.jsonb_build_object('xpSuccession',marks || pg_catalog.jsonb_build_object('outgoing',event)),
    updated_at = at_time where id = old_pc.id;
  return event;
end $$;
revoke all on function public.d20_releve_character(uuid,uuid,integer,numeric,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.d20_releve_character(uuid,uuid,integer,numeric,text,text,text,uuid) to service_role;
notify pgrst, 'reload schema';
