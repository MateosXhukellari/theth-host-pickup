ALTER TABLE public.guesthouses
  ADD COLUMN village text NOT NULL DEFAULT 'theth',
  ADD COLUMN road text NOT NULL DEFAULT 'south',
  ADD COLUMN car_seats integer;
ALTER TABLE public.licensed_drivers ADD COLUMN seats integer NOT NULL DEFAULT 8;

CREATE TABLE public.shared_cars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bus_key text NOT NULL,
  stop text NOT NULL,
  bus_at timestamp without time zone NOT NULL,
  seq integer NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','claimed')),
  claim_option text CHECK (claim_option IN ('host','driver','neighbour')),
  claimed_by uuid REFERENCES public.guesthouses(id),
  claimed_name text,
  vehicle text,
  price_lek integer CHECK (price_lek IS NULL OR price_lek >= 0),
  claimed_at timestamptz,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bus_key, seq)
);
GRANT SELECT ON public.shared_cars TO anon, authenticated;
GRANT ALL ON public.shared_cars TO service_role;
ALTER TABLE public.shared_cars ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read shared cars" ON public.shared_cars FOR SELECT TO anon, authenticated USING (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.shared_cars;

ALTER TABLE public.pickup_requests
  ADD COLUMN shared_car_id uuid REFERENCES public.shared_cars(id) ON DELETE SET NULL,
  ADD COLUMN is_demo_bus boolean NOT NULL DEFAULT false;

ALTER TABLE public.reports
  ADD COLUMN help_car boolean,
  ADD COLUMN help_offroad boolean,
  ADD COLUMN help_first_aid boolean;
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_kind_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_kind_check CHECK (kind IN ('road','price','pick','village','hazard','cash','helper','signal'));

CREATE FUNCTION public.seed_sos_demo()
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  DELETE FROM public.reports WHERE is_demo AND kind IN ('helper','signal');

  INSERT INTO public.reports (kind, town, reporter_role, help_car, help_offroad, help_first_aid, is_demo, created_at, expires_at)
  SELECT 'helper', v.town, v.role, v.car, v.offroad, v.aid, true, now() - v.ago * interval '1 minute', now() - v.ago * interval '1 minute' + interval '24 hours'
  FROM (VALUES
    ('theth','host',true,true,false,40),
    ('theth','local',true,false,true,95),
    ('theth','driver',true,true,false,130),
    ('valbone','host',true,true,true,60),
    ('valbone','local',false,false,true,200),
    ('boge','host',true,true,false,75),
    ('razem','local',true,false,false,150),
    ('nikc','host',true,true,false,110),
    ('permet','local',true,false,true,90),
    ('berat','driver',true,false,false,45)
  ) AS v(town, role, car, offroad, aid, ago);

  INSERT INTO public.reports (kind, town, reporter_role, place, texts, is_demo, created_at, expires_at)
  SELECT 'signal', v.town, v.role, v.place,
    jsonb_build_object('sq', jsonb_build_object('note', v.sq, 'extra', ''), 'en', jsonb_build_object('note', v.en, 'extra', '')),
    true, now() - v.ago * interval '1 hour', now() - v.ago * interval '1 hour' + interval '7 days'
  FROM (VALUES
    ('theth','host','By the church in the village centre',5,'Te kisha në qendër ka sinjal, dy vija.','There is signal by the church in the centre, two bars.'),
    ('valbone','local','On the bridge at the start of the village',9,'Te ura në hyrje të fshatit kap sinjali.','The signal works on the bridge at the entrance of the village.'),
    ('boge','host','At the school yard',14,'Në oborrin e shkollës ka sinjal të dobët.','Weak signal in the school yard.'),
    ('nikc','host','On the hill above the last house',20,'Mbi shtëpinë e fundit, në kodër, kap pak sinjal.','A little signal on the hill above the last house.')
  ) AS v(town, role, place, ago, sq, en);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.seed_sos_demo() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seed_sos_demo() TO service_role;