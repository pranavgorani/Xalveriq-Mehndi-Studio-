begin;
create extension if not exists btree_gist;
create table public.studios (
 id uuid primary key default gen_random_uuid(), name text not null, timezone text not null default 'Asia/Kolkata',
 ai_features jsonb not null default '{"consult":true,"vision":true}'::jsonb
);
insert into public.studios(id,name) values ('00000000-0000-4000-8000-000000000001','Xalveriq Mehndi Studio');
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade, studio_id uuid not null references studios,
 role text not null check(role in ('owner','manager')), active boolean not null default true
);
create table public.artists (
 id uuid primary key default gen_random_uuid(), studio_id uuid not null references studios, name text not null,
 active boolean not null default true, session_minutes int not null check(session_minutes between 15 and 720),
 buffer_minutes int not null default 0 check(buffer_minutes between 0 and 240), unique(studio_id,id)
);
create table public.customers (
 id uuid primary key default gen_random_uuid(), studio_id uuid not null references studios,
 name text not null, phone text not null check(phone ~ '^[0-9]{7,15}$'), email text, notes text not null default '',
 whatsapp_opt_in boolean not null default false, unique(studio_id,phone), unique(studio_id,id)
);
create table public.design_categories (
 id uuid primary key default gen_random_uuid(), studio_id uuid not null references studios, name text not null, unique(studio_id,name)
);
create table public.designs (
 id uuid primary key default gen_random_uuid(), studio_id uuid not null references studios, slug text not null, title text not null,
 category text not null, motifs text[] not null, complexity text not null, description text not null, image_path text not null,
 attribution text not null, placement text not null, coverage text not null, base text not null, rate text not null,
 active boolean default true not null, unique(studio_id,slug), foreign key(studio_id,category) references design_categories(studio_id,name)
);
create table public.pricing_rules (
 id uuid primary key default gen_random_uuid(), studio_id uuid not null unique references studios, rules jsonb not null
);
create table public.leads (
 id uuid primary key default gen_random_uuid(), studio_id uuid not null references studios, customer_id uuid not null,
 reference text not null unique, source text not null default 'website', occasion text, location text, requirements text,
 preferred_date date, people int check(people between 1 and 50), package text, designs text[] not null default '{}',
 unique(studio_id,id), foreign key(studio_id,customer_id) references customers(studio_id,id)
);
create table public.availability (
 id uuid primary key default gen_random_uuid(), studio_id uuid not null references studios, artist_id uuid not null,
 kind text not null check(kind in ('weekly','blocked')), weekday int, day date, opens time not null, closes time not null,
 check(opens<closes), check((kind='weekly' and weekday is not null and weekday between 0 and 6 and day is null)
   or (kind='blocked' and weekday is null and day is not null)), foreign key(studio_id,artist_id) references artists(studio_id,id)
);
create table public.bookings (
 id uuid primary key default gen_random_uuid(), studio_id uuid not null references studios, lead_id uuid not null unique,
 customer_id uuid not null, artist_id uuid not null, starts_at timestamptz not null, ends_at timestamptz not null,
 reserved_until timestamptz not null, reference text not null unique, paid_amount numeric(12,2) not null default 0 check(paid_amount>=0),
 status text not null check(status in ('Requested','Pending confirmation','Confirmed','Completed','Cancelled','Rescheduled')),
 check(starts_at<ends_at and ends_at<=reserved_until), unique(studio_id,id),
 foreign key(studio_id,lead_id) references leads(studio_id,id), foreign key(studio_id,customer_id) references customers(studio_id,id),
 foreign key(studio_id,artist_id) references artists(studio_id,id),
 exclude using gist (artist_id with =, tstzrange(starts_at,reserved_until,'[)') with &&) where(status <> 'Cancelled')
);
create table public.booking_items (
 id uuid primary key default gen_random_uuid(),studio_id uuid not null references studios, booking_id uuid not null,
 design_ref text not null, foreign key(studio_id,booking_id) references bookings(studio_id,id)
);
create table public.quotations (
 id uuid primary key default gen_random_uuid(),studio_id uuid not null references studios,customer_id uuid,lead_id uuid,
 reference text unique not null, status text not null check(status in ('Draft','Approved')), total bigint not null check(total>=0),
 snapshot jsonb not null, valid_until date, unique(studio_id,id),
 foreign key(studio_id,customer_id) references customers(studio_id,id), foreign key(studio_id,lead_id) references leads(studio_id,id)
);
create table public.quotation_items (
 id uuid primary key default gen_random_uuid(), studio_id uuid not null references studios,quotation_id uuid not null,
 line_no int not null, item jsonb not null, unique(quotation_id,line_no),
 foreign key(studio_id,quotation_id) references quotations(studio_id,id) on delete cascade
);
create table public.conversations (
 id uuid primary key default gen_random_uuid(),studio_id uuid not null references studios,feature text not null,
 success boolean not null, tokens integer check(tokens>=0),cost numeric check(cost>=0)
);
create table public.knowledge (
 id uuid primary key default gen_random_uuid(),studio_id uuid not null references studios,topic text not null,answer text not null,active boolean not null default true
);
create table public.notifications (
 id uuid primary key default gen_random_uuid(),studio_id uuid not null references studios,customer_id uuid not null,booking_id uuid,
 kind text not null,template_name text,payload jsonb not null default '{}',status text not null default 'pending'
 check(status in ('pending','sending','sent','delivered','read','failed','skipped','uncertain')), dedupe_key text not null,
 provider_id text unique, attempts int not null default 0,next_attempt_at timestamptz not null default now(),last_error text,
 unique(studio_id,dedupe_key),foreign key(studio_id,customer_id) references customers(studio_id,id),
 foreign key(studio_id,booking_id) references bookings(studio_id,id)
);
create table public.consent_records (
 id uuid primary key default gen_random_uuid(),studio_id uuid not null references studios,customer_id uuid not null,
 purpose text not null,granted boolean not null,source text not null,foreign key(studio_id,customer_id) references customers(studio_id,id)
);
create table public.audit_logs (
 id uuid primary key default gen_random_uuid(),studio_id uuid not null references studios,actor_id uuid,action text not null,record_id uuid
);
create table public.submission_keys (
 id uuid primary key default gen_random_uuid(),studio_id uuid not null references studios,request_key uuid not null,
 fingerprint text not null,result jsonb,unique(studio_id,request_key)
);
create table public.rate_limits (
 id uuid primary key default gen_random_uuid(),studio_id uuid not null references studios,bucket text not null,expires_at timestamptz not null,
 hits integer not null,unique(studio_id,bucket)
);
create function public.studio_touch_updated() returns trigger language plpgsql set search_path=public as $$
begin new.updated_at=clock_timestamp();return new;end $$;
do $$
declare tbl text;
begin
 foreach tbl in array array['studios','profiles','artists','customers','design_categories','designs','pricing_rules','leads',
 'availability','bookings','booking_items','quotations','quotation_items','conversations','knowledge','notifications','consent_records',
 'audit_logs','submission_keys','rate_limits'] loop
 execute format('alter table public.%I add created_at timestamptz not null default now(), add updated_at timestamptz not null default now()',tbl);
 execute format('alter table public.%I enable row level security',tbl);
 execute format('revoke all on public.%I from public, anon, authenticated',tbl);
 execute format('grant select,insert,update,delete on public.%I to service_role',tbl);
 execute format('create trigger touch before update on public.%I for each row execute function public.studio_touch_updated()',tbl);
 if tbl<>'studios' then execute format('create index on public.%I (studio_id)',tbl);end if;
 end loop;
end $$;
create index on availability(artist_id,weekday,day);
create index on bookings(studio_id,starts_at,status);
create index on notifications(studio_id,status,next_attempt_at);
create index on leads(studio_id,customer_id);
create index on rate_limits(expires_at);

create function public.studio_limit(s uuid,bucket_key text,maximum integer,window_seconds integer)
returns boolean language plpgsql set search_path=public as $$
declare used int;
begin
 delete from rate_limits where id in (select id from rate_limits where expires_at<now()-interval '1 hour' limit 100);
 insert into rate_limits(studio_id,bucket,expires_at,hits) values(s,bucket_key,now()+make_interval(secs=>window_seconds),1)
 on conflict(studio_id,bucket) do update set
 hits=case when rate_limits.expires_at<=now() then 1 else least(rate_limits.hits+1,maximum+1) end,
 expires_at=case when rate_limits.expires_at<=now() then excluded.expires_at else rate_limits.expires_at end returning hits into used;
 return used<=maximum;
end $$;

create function public.studio_slots(s uuid,on_day date,skip_booking uuid default null)
returns table("artistId" uuid,"time" text) language sql stable set search_path=public as $$
 select distinct a.id,to_char(t.slot,'HH24:MI') from artists a
 join availability w on w.artist_id=a.id and w.kind='weekly' and w.weekday=extract(dow from on_day)
 cross join lateral generate_series(on_day+w.opens,on_day+w.closes-make_interval(mins=>a.session_minutes+a.buffer_minutes), interval '15 minutes') t(slot)
 where a.studio_id=s and a.active and on_day between (now() at time zone 'Asia/Kolkata')::date and (now() at time zone 'Asia/Kolkata')::date+366
 and t.slot at time zone 'Asia/Kolkata'>now()
 and not exists(select from availability b where b.artist_id=a.id and b.kind='blocked' and b.day=on_day and
 tsrange(on_day+b.opens,on_day+b.closes,'[)') && tsrange(t.slot,t.slot+make_interval(mins=>a.session_minutes+a.buffer_minutes),'[)'))
 and not exists(select from bookings b where b.artist_id=a.id and b.status<>'Cancelled' and b.id is distinct from skip_booking and
 tstzrange(b.starts_at,b.reserved_until,'[)') && tstzrange(t.slot at time zone 'Asia/Kolkata',(t.slot at time zone 'Asia/Kolkata')+make_interval(mins=>a.session_minutes+a.buffer_minutes),'[)'))
 order by 2,1
$$;
create function public.studio_queue(s uuid,c uuid,b uuid,event_name text,stamp text,data jsonb,at_time timestamptz default now())
returns void language sql set search_path=public as $$
 insert into notifications(studio_id,customer_id,booking_id,kind,dedupe_key,payload,next_attempt_at)
 select s,c,b,event_name,event_name||':'||stamp,data,at_time from customers where id=c and studio_id=s and whatsapp_opt_in
 on conflict(studio_id,dedupe_key) do nothing
$$;
create function public.studio_submit(s uuid,details jsonb,appointment boolean) returns jsonb language plpgsql set search_path=public as $$
declare
 customer uuid; lead uuid; booking uuid; chosen artists%rowtype; started timestamptz; ref text;
 saved submission_keys%rowtype; answer jsonb; sig text=md5(details::text||appointment::text);
begin
 insert into submission_keys(studio_id,request_key,fingerprint) values(s,(details->>'requestId')::uuid,sig) on conflict do nothing;
 select * into strict saved from submission_keys where studio_id=s and request_key=(details->>'requestId')::uuid for update;
 if sig<>saved.fingerprint then raise exception using errcode='23505',message='Request reference has already been used'; end if;
 if saved.result is not null then return saved.result; end if;
 if (details->>'consent')::boolean is distinct from true then raise exception using errcode='22023',message='Consent required';end if;
 if appointment then
   select * into chosen from artists where studio_id=s and id=(details->>'artistId')::uuid and active for update;
   if chosen.id is null or not exists(select from studio_slots(s,(details->>'date')::date) where "artistId"=chosen.id and "time"=details->>'time')
     then raise exception using errcode='23P01',message='Time unavailable'; end if;
   started=((details->>'date')::date+(details->>'time')::time) at time zone 'Asia/Kolkata';
 end if;
 insert into customers(studio_id,name,phone,email,whatsapp_opt_in) values(s,details->>'name',details->>'phone',nullif(details->>'email',''),coalesce((details->>'whatsappOptIn')::boolean,false))
 on conflict(studio_id,phone) do update set whatsapp_opt_in=customers.whatsapp_opt_in or excluded.whatsapp_opt_in
 returning id into customer;
 insert into consent_records(studio_id,customer_id,purpose,granted,source) values(s,customer,'respond_to_request',true,'website');
 if (details->>'whatsappOptIn')::boolean then
 insert into consent_records(studio_id,customer_id,purpose,granted,source) values(s,customer,'whatsapp',true,'website'); end if;
 ref='XMS-'||upper(replace(gen_random_uuid()::text,'-',''));
 insert into leads(studio_id,customer_id,reference,occasion,location,preferred_date,people,package,designs,requirements)
 values(s,customer,ref,details->>'occasion',details->>'location',nullif(details->>'date','')::date,(details->>'people')::integer,
 details->>'package',array(select jsonb_array_elements_text(details->'designs')),details->>'requirements') returning id into lead;
 if appointment then
 insert into bookings(studio_id,customer_id,lead_id,artist_id,starts_at,ends_at,reserved_until,reference,status)
 values(s,customer,lead,chosen.id,started,started+make_interval(mins=>chosen.session_minutes),
 started+make_interval(mins=>chosen.session_minutes+chosen.buffer_minutes),ref,'Requested') returning id into booking;
 insert into booking_items(studio_id,booking_id,design_ref) select s,booking,value from jsonb_array_elements_text(details->'designs');
 end if;
 perform studio_queue(s,customer,booking,'enquiry_acknowledgement',ref,jsonb_build_object('reference',ref));
 answer=jsonb_build_object('reference',ref,'status','Requested');
 update submission_keys set result=answer where id=saved.id;
 return answer;
end $$;

create function public.studio_guard_availability() returns trigger language plpgsql set search_path=public as $$
begin
 perform 1 from artists where id=new.artist_id and studio_id=new.studio_id for update;
 if new.kind='blocked' and exists(select 1 from bookings b where b.artist_id=new.artist_id and b.status<>'Cancelled'
 and tstzrange(b.starts_at,b.reserved_until,'[)') && tstzrange((new.day+new.opens) at time zone 'Asia/Kolkata',(new.day+new.closes) at time zone 'Asia/Kolkata','[)'))
 then raise exception using errcode='23P01',message='Block overlaps an appointment';end if;
 return new;
end $$;
create trigger check_block before insert or update on availability for each row execute function studio_guard_availability();
create function public.studio_update_booking(s uuid,record_id uuid,actor uuid,details jsonb) returns jsonb language plpgsql set search_path=public as $$
declare b bookings%rowtype; a artists%rowtype; target text=details->>'status'; started timestamptz; data jsonb;
begin
 select * into b from bookings where id=record_id and studio_id=s for update;
 if not found then raise exception using errcode='P0002',message='Record unavailable';end if;
 if b.status in ('Cancelled','Completed') and target<>b.status then raise exception using errcode='22023',message='Closed appointment';end if;
 if target='Completed' and b.status not in ('Confirmed','Completed') then raise exception using errcode='22023',message='Confirm first';end if;
 if target in ('Requested','Pending confirmation') and b.status not in ('Requested','Pending confirmation') then
 raise exception using errcode='22023',message='Invalid status change';end if;
 if target='Rescheduled' then
 select * into a from artists where studio_id=s and id=coalesce((details->>'artistId')::uuid,b.artist_id) and active for update;
 if a.id is null or not exists(select from studio_slots(s,(details->>'date')::date,b.id) where "artistId"=a.id and "time"=details->>'time') then
 raise exception using errcode='23P01',message='Time unavailable';end if;
 started=((details->>'date')::date+(details->>'time')::time) at time zone 'Asia/Kolkata';
 b.artist_id=a.id;b.starts_at=started;b.ends_at=started+make_interval(mins=>a.session_minutes);b.reserved_until=b.ends_at+make_interval(mins=>a.buffer_minutes);
 end if;
 update bookings set status=target,artist_id=b.artist_id,starts_at=b.starts_at,ends_at=b.ends_at,
 reserved_until=b.reserved_until,paid_amount=coalesce((details->>'paidAmount')::numeric,b.paid_amount) where id=b.id;
 data=jsonb_build_object('reference',b.reference,'start',b.starts_at);
 if target in ('Cancelled','Rescheduled','Completed') then
 update notifications set status='skipped' where booking_id=b.id and status='pending' and kind in ('appointment_reminder','booking_confirmation','rescheduling');end if;
 if target in ('Confirmed','Rescheduled') then
 perform studio_queue(s,b.customer_id,b.id,case when target='Confirmed' then 'booking_confirmation' else 'rescheduling' end,b.reference||b.starts_at::text,data);
 if b.starts_at>now()+interval '1 day' then perform studio_queue(s,b.customer_id,b.id,'appointment_reminder',b.reference||b.starts_at::text,data,b.starts_at-interval '1 day');end if;
 elsif target='Completed' then
 perform studio_queue(s,b.customer_id,b.id,'aftercare',b.reference,data);
 perform studio_queue(s,b.customer_id,b.id,'feedback_request',b.reference,data,now()+interval '2 days');
 end if;
 insert into audit_logs(studio_id,actor_id,action,record_id) values(s,actor,'booking.'||target,b.id);
 return jsonb_build_object('reference',b.reference,'status',target);
end $$;
create function public.studio_quote(s uuid,record_id uuid,actor uuid,details jsonb,estimate jsonb) returns jsonb language plpgsql set search_path=public as $$
declare q quotations%rowtype; client uuid=(details->>'customerId')::uuid; previous text; new_status text=details->>'status';
begin
 if record_id is not null then
 select * into q from quotations where id=record_id and studio_id=s for update;
 if not found then raise exception using errcode='P0002',message='Quotation unavailable';end if;
 previous=q.status;
 if previous='Approved' then raise exception using errcode='22023',message='Create a new revision of the approved quotation';end if;
 end if;
 insert into quotations(id,studio_id,customer_id,lead_id,reference,status,total,snapshot,valid_until)
 values(coalesce(record_id,gen_random_uuid()),s,coalesce(client,q.customer_id),coalesce((details->>'leadId')::uuid,q.lead_id),coalesce(q.reference,'XQ-'||upper(replace(gen_random_uuid()::text,'-',''))),
 new_status,(estimate->>'total')::bigint,estimate,(now() at time zone 'Asia/Kolkata')::date+(estimate->>'validDays')::int)
 on conflict(id) do update set status=excluded.status,total=excluded.total,snapshot=excluded.snapshot,valid_until=excluded.valid_until,customer_id=excluded.customer_id,lead_id=excluded.lead_id
 returning * into q;
 delete from quotation_items where quotation_id=q.id;
 insert into quotation_items(studio_id,quotation_id,line_no,item) select s,q.id,ordinality,value from jsonb_array_elements(estimate->'items') with ordinality;
 if new_status='Approved' then perform studio_queue(s,q.customer_id,null,'quotation_follow_up',q.reference,jsonb_build_object('reference',q.reference,'total',q.total));end if;
 insert into audit_logs(studio_id,actor_id,action,record_id) values(s,actor,'quotation.'||new_status,q.id);
 return to_jsonb(q);
end $$;
create function public.studio_claim_notifications(s uuid,max_rows int)
returns table(id uuid,phone text,kind text,template_name text,payload jsonb,attempts int) language sql set search_path=public as $$
 with due as (select n.id,c.phone from notifications n join customers c on c.id=n.customer_id where n.studio_id=s and c.whatsapp_opt_in
 and n.status='pending' and n.next_attempt_at<=now() and n.attempts<5 order by n.next_attempt_at limit least(greatest(max_rows,1),50) for update of n skip locked),
 claimed as (update notifications n set status='sending',attempts=n.attempts+1 from due where n.id=due.id returning n.*,due.phone)
 select id,phone,kind,template_name,payload,attempts from claimed
$$;
create function public.studio_opt_out(s uuid,contact_phone text) returns boolean language plpgsql set search_path=public as $$
declare c uuid;
begin
 update customers set whatsapp_opt_in=false where studio_id=s and phone=contact_phone and whatsapp_opt_in returning id into c;
 if found then
 insert into consent_records(studio_id,customer_id,purpose,granted,source) values(s,c,'whatsapp',false,'whatsapp');
 update notifications set status='skipped' where customer_id=c and status='pending';end if;
 return true;
end $$;
create function public.studio_notification_status(s uuid,provider_ref text,delivery text) returns boolean language plpgsql set search_path=public as $$
begin
 update notifications set status=delivery where studio_id=s and provider_id=provider_ref and
 ((delivery='failed' and status in ('sending','sent')) or
 (array_position(array['sending','sent','delivered','read'],delivery)>array_position(array['sending','sent','delivered','read'],status)));
 return found;
end $$;
create function public.studio_analytics(s uuid) returns jsonb language sql stable set search_path=public as $$
 select jsonb_build_object(
 'totalEnquiries',(select count(*) from leads where studio_id=s),
 'confirmedAppointments',(select count(*) from bookings where studio_id=s and status='Confirmed'),
 'upcomingAppointments',(select count(*) from bookings where studio_id=s and starts_at>now() and status in ('Confirmed','Rescheduled')),
 'revenue',(select coalesce(sum(paid_amount),0) from bookings where studio_id=s),
 'pendingQuotations',(select count(*) from quotations where studio_id=s and status='Draft'),
 'conversionRate',coalesce(round(100.0*(select count(*) from bookings where studio_id=s and status in ('Confirmed','Completed'))/nullif((select count(*) from leads where studio_id=s),0),1),0),
 'popularOccasions',(select coalesce(jsonb_object_agg(k,v),'{}') from (select occasion k,count(*) v from leads where studio_id=s and occasion is not null group by 1) t),
 'requestedDesigns',(select coalesce(jsonb_object_agg(k,v),'{}') from (select unnest(designs) k,count(*) v from leads where studio_id=s group by 1) t),
 'leadSources',(select coalesce(jsonb_object_agg(k,v),'{}') from (select source k,count(*) v from leads where studio_id=s group by 1) t),
 'revenueTrends',(select coalesce(jsonb_object_agg(k,v),'{}') from (select to_char(starts_at at time zone 'Asia/Kolkata','YYYY-MM') k,sum(paid_amount) v from bookings where studio_id=s and paid_amount>0 group by 1) t),
 'aiUsage',(select jsonb_build_object('calls',count(*),'failures',count(*) filter(where not success),'recordedCost',sum(cost),'tokens',sum(tokens)) from conversations where studio_id=s))
$$;
do $$
declare fn regprocedure;
begin
 for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'studio\_%' escape '\' loop
 execute format('revoke all on function %s from public, anon, authenticated',fn);
 execute format('grant execute on function %s to service_role',fn);
 end loop;
end $$;
-- Owner-approved portfolio uploads only. Customer try-on and scanner images are never stored.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('studio-gallery','studio-gallery',false,2097152,array['image/webp','image/jpeg','image/png']) on conflict(id) do nothing;
commit;
