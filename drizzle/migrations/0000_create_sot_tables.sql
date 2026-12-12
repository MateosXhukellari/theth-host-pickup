CREATE TABLE public.departures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_town text NOT NULL,
  to_town text NOT NULL,
  timing text NOT NULL CHECK (timing IN ('scheduled','when_full')),
  departs_at timestamptz NOT NULL,
  point_name text NOT NULL,
  point_lat double precision NOT NULL,
  point_lng double precision NOT NULL,
  seats_total integer NOT NULL CHECK (seats_total BETWEEN 1 AND 60),
  seats_left integer NOT NULL CHECK (seats_left >= 0),
  fare_lek integer NOT NULL CHECK (fare_lek BETWEEN 0 AND 100000),
  reporter_role text NOT NULL CHECK (reporter_role IN ('driver','host','local')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled')),
  cancelled_at timestamptz,
  source_sq text NOT NULL DEFAULT '',
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT departures_seats_fit CHECK (seats_left <= seats_total)
);
CREATE INDEX departures_departs_at_idx ON public.departures (departs_at);

CREATE TABLE public.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  departure_id uuid NOT NULL REFERENCES public.departures(id) ON DELETE CASCADE,
  seats integer NOT NULL CHECK (seats BETWEEN 1 AND 6),
  tourist_lang text NOT NULL DEFAULT 'en',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled')),
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reservations_departure_id_idx ON public.reservations (departure_id);

CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('road','price','pick')),
  town text NOT NULL,
  to_town text,
  reporter_role text NOT NULL CHECK (reporter_role IN ('driver','host','local')),
  road_name text,
  road_status text CHECK (road_status IN ('open','slow','closed')),
  price_item text,
  amount_lek integer CHECK (amount_lek IS NULL OR amount_lek BETWEEN 0 AND 1000000),
  place text,
  pick_type text CHECK (pick_type IN ('food','viewpoint','beach','hike')),
  lat double precision,
  lng double precision,
  texts jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_sq text NOT NULL DEFAULT '',
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX reports_expires_at_idx ON public.reports (expires_at);

CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tourist_lang text NOT NULL DEFAULT 'en',
  question text NOT NULL,
  question_sq text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered')),
  answer_sq text,
  answer text,
  reporter_role text CHECK (reporter_role IN ('driver','host','local')),
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz
);
CREATE INDEX questions_created_at_idx ON public.questions (created_at DESC);

GRANT SELECT ON public.departures, public.reservations, public.reports, public.questions TO anon, authenticated;
GRANT ALL ON public.departures, public.reservations, public.reports, public.questions TO service_role;

ALTER TABLE public.departures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read departures" ON public.departures FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can read reservations" ON public.reservations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can read reports" ON public.reports FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can read questions" ON public.questions FOR SELECT TO anon, authenticated USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.departures, public.reservations, public.reports, public.questions, public.pickup_requests;

CREATE FUNCTION public.merge_report_texts(p_id uuid, p_lang text, p_texts jsonb)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  UPDATE public.reports SET texts = texts || jsonb_build_object(p_lang, p_texts) WHERE id = p_id;
$$;
REVOKE EXECUTE ON FUNCTION public.merge_report_texts(uuid, text, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.merge_report_texts(uuid, text, jsonb) TO service_role;

CREATE FUNCTION public.seed_sot_demo()
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  t timestamptz := date_trunc('hour', now()) + (floor(extract(minute from now()) / 5) * 5) * interval '1 minute';
BEGIN
  DELETE FROM public.reservations WHERE id IS NOT NULL;
  DELETE FROM public.departures WHERE id IS NOT NULL;
  DELETE FROM public.reports WHERE id IS NOT NULL;
  DELETE FROM public.questions WHERE id IS NOT NULL;

  INSERT INTO public.departures (from_town, to_town, timing, departs_at, point_name, point_lat, point_lng, seats_total, seats_left, fare_lek, reporter_role, is_demo, created_at)
  SELECT v.f, v.t2, v.timing, t + v.mins * interval '1 minute', v.point, v.lat, v.lng, v.total, v.seats, v.fare, v.role, true, now() - v.ago * interval '1 minute'
  FROM (VALUES
    ('tirana','durres','when_full',15,'Terminali i Perëndimit',41.3391,19.7702,16,5,200,'driver',6),
    ('tirana','shkoder','scheduled',25,'Terminali i Veriut',41.3442,19.7951,18,7,500,'driver',12),
    ('sarande','ksamil','scheduled',30,'Ndalesa pranë portit',39.8731,20.0072,20,12,150,'driver',18),
    ('tirana','berat','when_full',40,'Terminali i Jugut',41.3158,19.7889,14,3,600,'driver',9),
    ('shkoder','theth','scheduled',55,'Rrethrrotullimi pranë xhamisë',42.0671,19.5139,8,2,1200,'driver',31),
    ('sarande','gjirokaster','when_full',75,'Stacioni i furgonëve',39.8768,20.0029,12,6,500,'driver',22),
    ('theth','shkoder','scheduled',90,'Qendra e Thethit, ndalesa',42.3952,19.7751,8,4,1200,'host',47),
    ('berat','tirana','when_full',100,'Stacioni i Beratit',40.7102,19.9471,14,5,600,'driver',15),
    ('gjirokaster','permet','scheduled',120,'Sheshi i poshtëm',40.0779,20.1421,10,9,400,'local',58),
    ('himare','sarande','scheduled',150,'Shëtitorja, ndalesa',40.1009,19.7461,14,1,600,'driver',26),
    ('korce','tirana','scheduled',180,'Stacioni i autobusëve',40.6203,20.7771,18,10,700,'driver',73),
    ('tirana','berat','scheduled',200,'Terminali i Jugut',41.3158,19.7889,14,11,600,'driver',35),
    ('shkoder','theth','when_full',260,'Rrethrrotullimi pranë xhamisë',42.0671,19.5139,8,8,1200,'host',64)
  ) AS v(f, t2, timing, mins, point, lat, lng, total, seats, fare, role, ago);

  INSERT INTO public.reports (kind, town, to_town, reporter_role, road_name, road_status, texts, is_demo, created_at, expires_at)
  SELECT 'road', v.town, v.to_town, v.role, v.road, v.status,
    jsonb_build_object('sq', jsonb_build_object('note', v.sq, 'extra', ''), 'en', jsonb_build_object('note', v.en, 'extra', '')),
    true, now() - v.ago * interval '1 minute', now() - v.ago * interval '1 minute' + interval '12 hours'
  FROM (VALUES
    ('shkoder','theth','host','SH21 Shkodër–Theth','open',40,'E hapur. Zhavorr pak pas Bogës, nuk duhet 4x4.','Open. Gravel for a short stretch after Bogë, 4x4 not needed.'),
    ('shkoder','valbone','driver','Rruga për tragetin Koman–Fierzë','slow',125,'Ngadalë: punime me një korsi afër Vaut të Dejës, rreth 20 minuta vonesë.','Slow: single-lane roadworks near Vau i Dejës, about 20 minutes extra.'),
    ('himare','sarande','local','SH8 Himarë–Sarandë','open',65,'E hapur, pak trafik. Kujdes dhitë në rrugë afër Borshit në mëngjes.','Open, light traffic. Watch for goats on the road near Borsh in the morning.'),
    ('himare',NULL,'driver','SH8 Qafa e Llogarasë','slow',95,'Mjegull në qafë, ecni me drita. Tuneli është i hapur.','Fog on the pass, drive with lights on. The tunnel is open.'),
    ('gjirokaster','permet','driver','SH75 Gjirokastër–Përmet','open',150,'E hapur dhe e thatë.','Open and dry.'),
    ('permet','korce','driver','SH75 Përmet–Korçë nga Leskoviku','closed',185,'E mbyllur që në mëngjes: kanë rënë gurë pas Leskovikut. Shkoni nga Tepelena.','Closed since this morning: rockfall after Leskovik. Go around via Tepelenë.'),
    ('tirana','durres','driver','SH2 Tiranë–Durrës','slow',20,'Trafik i rëndë te nyja e Kasharit, rreth 25 minuta vonesë.','Heavy traffic at the Kashar junction, about 25 minutes delay.'),
    ('theth',NULL,'host','Rruga Theth–Nderlysaj','slow',210,'Baltë pas shiut. Ecet në këmbë pa problem, makinat shkojnë ngadalë.','Muddy after the rain. Fine on foot, cars go slowly.')
  ) AS v(town, to_town, role, road, status, ago, sq, en);

  INSERT INTO public.reports (kind, town, to_town, reporter_role, price_item, amount_lek, is_demo, created_at, expires_at)
  SELECT 'price', v.town, v.to_town, v.role, v.item, v.amount, true, now() - v.ago * interval '1 hour', now() - v.ago * interval '1 hour' + interval '30 days'
  FROM (VALUES
    ('tirana',NULL,'driver','taxi_airport',2200,3),('tirana',NULL,'local','taxi_airport',2500,20),('tirana',NULL,'host','taxi_airport',2000,49),('tirana',NULL,'local','taxi_airport',2500,96),
    ('tirana',NULL,'local','espresso',100,5),('tirana',NULL,'local','espresso',120,30),('tirana',NULL,'host','espresso',100,75),
    ('tirana',NULL,'local','byrek',80,8),('tirana',NULL,'local','byrek',100,52),
    ('tirana','berat','driver','furgon',600,2),('tirana','berat','driver','furgon',600,26),('tirana','berat','local','furgon',500,120),
    ('shkoder','theth','driver','furgon',1200,4),('shkoder','theth','host','furgon',1200,28),('shkoder','theth','host','furgon',1500,70),
    ('shkoder',NULL,'local','espresso',80,12),
    ('theth',NULL,'host','guesthouse_night',4000,6),('theth',NULL,'host','guesthouse_night',4500,33),('theth',NULL,'local','guesthouse_night',3500,100),
    ('sarande',NULL,'local','boat',1500,7),('sarande',NULL,'driver','boat',2000,29),('sarande',NULL,'host','boat',1500,80),
    ('sarande',NULL,'local','espresso',150,10),
    ('ksamil',NULL,'local','boat',1000,9),('ksamil',NULL,'host','boat',1200,54),
    ('berat',NULL,'local','byrek',70,11),('berat',NULL,'host','guesthouse_night',3500,40)
  ) AS v(town, to_town, role, item, amount, ago);

  INSERT INTO public.reports (kind, town, reporter_role, place, pick_type, lat, lng, texts, is_demo, created_at, expires_at)
  SELECT 'pick', v.town, v.role, v.place, v.ptype, v.lat, v.lng,
    jsonb_build_object('sq', jsonb_build_object('note', v.sq, 'extra', v.sq_time), 'en', jsonb_build_object('note', v.en, 'extra', v.en_time)),
    true, now() - v.ago * interval '1 hour', now() - v.ago * interval '1 hour' + interval '7 days'
  FROM (VALUES
    ('berat','local','Byrek stall under the castle gate','food',40.7079,19.9498,5,'Byreku me spinaq del nga furra rreth orës 8 dhe mbaron para orës 10.','Para orës 10:00','Spinach byrek comes out of the oven around 8 and is gone by 10.','Before 10:00'),
    ('berat','host','Gorica bridge, river side','viewpoint',40.7031,19.9461,26,'Pamja më e bukur e shtëpive të bardha kur i bie dielli i ulët.','Një orë para perëndimit','The best view of the white houses is when the low sun hits them.','One hour before sunset'),
    ('gjirokaster','host','Castle wall, north corner','viewpoint',40.0741,20.1402,9,'Ajër i pastër këtë javë, duket gjithë lugina e Drinos.','Pasdite vonë','Clear air this week: you can see the whole Drino valley.','Late afternoon'),
    ('gjirokaster','local','Family kitchen in the old bazaar','food',40.0752,20.1371,31,'Qifqitë i bëjnë të freskëta vetëm në drekë.','12:00–14:00','They make qifqi (rice balls) fresh at lunchtime only.','12:00–14:00'),
    ('theth','host','Path to the Grunas waterfall','hike',42.3871,19.7689,4,'Shtegu është i thatë këtë javë dhe i shënuar mirë; 40 minuta nga kisha.','Në mëngjes','The path is dry this week and well marked; 40 minutes from the church.','Morning'),
    ('theth','host','Blue Eye of Theth, via Nderlysaj','hike',42.3521,19.7811,22,'Uji është shumë i lartë pas shiut, i bukur por i ftohtë. Ura e fundit është në rregull.','Niseni para orës 10:00','The water is very high after the rain, lovely but cold. The last bridge is fine.','Start before 10:00'),
    ('valbone','host','Valbonë pass trail, first hut','hike',42.4421,19.8651,15,'Ka ende borë mbi kasolle; shkoni vetëm me këpucë të mira.','Niseni deri në orën 08:00','There are still snow patches above the hut; go only with good shoes.','Start by 08:00'),
    ('shkoder','local','Castle hill above the lake','viewpoint',42.0467,19.4939,12,'Perëndimi mbi liqen; era ka rënë këtë javë.','Në perëndim','Sunset over the lake; the wind has dropped this week.','Sunset'),
    ('ksamil','local','Small cove south of the main beach','beach',39.7631,20.0021,7,'E qetë në mëngjes, pa muzikë të lartë para drekës.','Para orës 11:00','Quiet in the mornings, no loud music before noon.','Before 11:00'),
    ('sarande','local','Fish grill by the fishermen''s pier','food',39.8742,20.0101,28,'Varkat sollën sardele këtë javë; pyesni për peshkun e ditës.','Në mbrëmje','The boats came in with sardines this week; ask for today''s catch.','Evening'),
    ('himare','host','Livadh beach, north end','beach',40.1121,19.7341,10,'Deti është i qetë dhe i pastër këtë javë, ka hije nën ullinj.','Pasdite','The sea is calm and clear this week, with shade under the olive trees.','Afternoon'),
    ('permet','local','Gliko stall at the Saturday market','food',40.2341,20.3531,50,'Gliko arre e bërë në shtëpi, vetëm ditën e pazarit.','Të shtunën në mëngjes','Homemade walnut gliko, only on market day.','Saturday morning'),
    ('permet','host','Bënjë thermal pools','hike',40.2439,20.4321,18,'Uji është i ngrohtë dhe shtegu mbi urën e gurit është i thatë.','Herët në mëngjes, para autobusëve','The water is warm and the path over the stone bridge is dry.','Early morning, before the tour buses'),
    ('korce','local','Wood-oven lakror in the old bazaar','food',40.6171,20.7831,36,'Lakrori piqet në saç vetëm në fundjavë.','Fundjavë, në drekë','Lakror is baked on embers at weekends only.','Weekend lunchtime'),
    ('tirana','local','Hill path above the artificial lake','viewpoint',41.3121,19.8221,14,'Ditë të kthjellëta këtë javë, duken malet mbi qytet.','Në mëngjes','Clear days this week: you can see the mountains above the city.','Morning')
  ) AS v(town, role, place, ptype, lat, lng, ago, sq, sq_time, en, en_time);

  INSERT INTO public.questions (tourist_lang, question, question_sq, status, answer_sq, answer, reporter_role, is_demo, created_at, answered_at) VALUES
    ('en','Is the Koman ferry running this week?','A punon trageti i Komanit këtë javë?','open',NULL,NULL,NULL,true, now() - interval '35 minutes', NULL),
    ('de','Gibt es heute Abend noch einen Furgon von Berat nach Tirana?','A ka furgon sonte nga Berati për në Tiranë?','open',NULL,NULL,NULL,true, now() - interval '80 minutes', NULL),
    ('it','C''è acqua potabile lungo il sentiero per Valbona?','A ka ujë të pijshëm gjatë shtegut për në Valbonë?','open',NULL,NULL,NULL,true, now() - interval '3 hours', NULL),
    ('en','Can I pay by card in Theth guesthouses?','A mund të paguaj me kartë në bujtinat e Thethit?','answered','Jo, shumica pranojnë vetëm para në dorë. Bankomati më i afërt është në Shkodër.','No, most take cash only. The nearest cash machine is in Shkodër.','host',true, now() - interval '5 hours', now() - interval '4 hours');
END;
$$;
REVOKE EXECUTE ON FUNCTION public.seed_sot_demo() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seed_sot_demo() TO service_role;

SELECT public.seed_sot_demo();