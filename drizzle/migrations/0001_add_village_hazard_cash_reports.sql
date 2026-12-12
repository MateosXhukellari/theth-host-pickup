ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_kind_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_kind_check CHECK (kind IN ('road','price','pick','village','hazard','cash'));
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_pick_type_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_pick_type_check CHECK (pick_type IN ('food','viewpoint','beach','hike','waterfall','cave','swim','trail','maker'));
ALTER TABLE public.reports
  ADD COLUMN village_status text CHECK (village_status IN ('quiet','busy','full')),
  ADD COLUMN free_beds integer CHECK (free_beds IS NULL OR free_beds BETWEEN 0 AND 500),
  ADD COLUMN hazard_type text CHECK (hazard_type IN ('bridge','flood','water','dog','ice','other')),
  ADD COLUMN has_atm boolean,
  ADD COLUMN takes_cards boolean,
  ADD COLUMN takes_euro boolean;

CREATE FUNCTION public.seed_sot_extras()
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  DELETE FROM public.reports WHERE is_demo AND (kind IN ('village','hazard','cash') OR pick_type IN ('waterfall','cave','swim','trail','maker'));

  INSERT INTO public.reports (kind, town, reporter_role, village_status, free_beds, texts, is_demo, created_at, expires_at)
  SELECT 'village', v.town, 'host', v.status, v.beds,
    jsonb_build_object('sq', jsonb_build_object('note', v.sq, 'extra', ''), 'en', jsonb_build_object('note', v.en, 'extra', '')),
    true, now() - v.ago * interval '1 minute', now() - v.ago * interval '1 minute' + interval '12 hours'
  FROM (VALUES
    ('theth','full',0,25,'Plot sonte. Rruga e hapur, pak shi pasdite.','Fully booked tonight. The road is open, light rain in the afternoon.'),
    ('valbone','busy',3,70,'Shumë njerëz. Qiell i kthjellët, ftohtë në mbrëmje.','Busy. Clear sky, cold in the evening.'),
    ('boge','quiet',9,35,'Qetë. Rruga nga Shkodra e asfaltuar dhe e thatë, me diell.','Quiet. The road from Shkodër is paved and dry; sunny.'),
    ('razem','quiet',6,95,'Qetë, freskët dhe gjelbër. Rrugë e asfaltuar, pak mjegull në mëngjes.','Quiet, cool and green. Paved road, some fog in the morning.'),
    ('nikc','quiet',5,140,'Shumë qetë. 4 kilometrat e fundit me zhavorr, kalon makina e zakonshme. Mot i kthjellët.','Very quiet. The last 4 km are gravel, fine for a normal car. Clear weather.'),
    ('ksamil','full',0,45,'Plot. Trafik i rëndë në rrugën kryesore, vapë.','Full. Heavy traffic on the main road; hot.'),
    ('berat','busy',12,110,'Shumë vizitorë në kala. Mot i mirë.','Many visitors at the castle. Good weather.'),
    ('permet','quiet',15,160,'Qetë. Rrugët e thata, mbrëmje e freskët.','Quiet. Dry roads, a cool evening.')
  ) AS v(town, status, beds, ago, sq, en);

  INSERT INTO public.reports (kind, town, reporter_role, hazard_type, place, texts, is_demo, created_at, expires_at)
  SELECT 'hazard', v.town, v.role, v.htype, v.place,
    jsonb_build_object('sq', jsonb_build_object('note', v.sq, 'extra', ''), 'en', jsonb_build_object('note', v.en, 'extra', '')),
    true, now() - v.ago * interval '1 minute', now() - v.ago * interval '1 minute' + interval '6 hours'
  FROM (VALUES
    ('theth','host','bridge','Footbridge to the Grunas waterfall',50,'Dy dërrasa janë thyer. Kaloni një nga një, ose përdorni vaun 100 metra më lart.','Two planks are broken. Cross one at a time, or use the ford 100 m upstream.'),
    ('theth','local','dog','Track to Nderlysaj, near the sheepfold',85,'Qen stani i lëshuar. Ecni ngadalë, mos vraponi; bariu e thërret.','A shepherd dog is loose. Walk slowly, do not run; the shepherd calls it back.'),
    ('valbone','host','ice','Valbonë pass, north side',120,'Akull në shteg mbi kasolle në mëngjes.','Ice on the path above the hut in the morning.'),
    ('boge','host','water','Village centre',30,'Nuk ka ujë deri në mbrëmje; bujtinat kanë depozita.','The water is cut until the evening; guesthouses have tanks.'),
    ('permet','local','flood','Riverside trail to Bënjë',150,'Shtegu është përmbytur për 200 metra pas shiut. Shkoni nga rruga.','The trail is flooded for 200 m after the rain. Take the road.')
  ) AS v(town, role, htype, place, ago, sq, en);

  INSERT INTO public.reports (kind, town, reporter_role, has_atm, takes_cards, takes_euro, place, amount_lek, is_demo, created_at, expires_at)
  SELECT 'cash', v.town, 'host', v.atm, v.cards, v.euro, v.last_atm, v.per_day, true, now() - v.ago * interval '1 hour', now() - v.ago * interval '1 hour' + interval '30 days'
  FROM (VALUES
    ('theth',false,false,true,'Shkodër',5000,6),
    ('valbone',false,false,true,'Bajram Curri',5000,20),
    ('boge',false,false,true,'Koplik',4000,9),
    ('razem',false,false,true,'Koplik',4000,30),
    ('nikc',false,false,false,'Koplik',3500,52),
    ('berat',true,true,true,NULL,4000,14),
    ('ksamil',true,true,true,NULL,7000,26)
  ) AS v(town, atm, cards, euro, last_atm, per_day, ago);

  INSERT INTO public.reports (kind, town, reporter_role, place, pick_type, lat, lng, texts, is_demo, created_at, expires_at)
  SELECT 'pick', v.town, v.role, v.place, v.ptype, v.lat, v.lng,
    jsonb_build_object('sq', jsonb_build_object('note', v.sq, 'extra', v.sq_time), 'en', jsonb_build_object('note', v.en, 'extra', v.en_time)),
    true, now() - v.ago * interval '1 hour', now() - v.ago * interval '1 hour' + interval '7 days'
  FROM (VALUES
    ('theth','host','Small waterfall behind the old mill','waterfall',42.4012,19.7781,8,'Ka shumë ujë këtë javë dhe askush nuk shkon atje.','Lots of water this week and nobody goes there.','Pasdite','Afternoon'),
    ('boge','local','Cave above the village spring','cave',42.4031,19.6402,19,'E freskët brenda, hyrja është e thatë. Merrni një dritë.','Cool inside and the entrance is dry. Bring a light.','Në mesditë','Midday'),
    ('nikc','host','River pool below the old bridge','swim',42.4731,19.6722,11,'Ujë i pastër dhe i thellë deri në bel, pa njerëz.','Clear, waist-deep water and no people.','Pasdite, kur e zë dielli','Afternoon, when the sun reaches it'),
    ('razem','local','Shepherds'' trail to the upper meadow','trail',42.3461,19.5702,27,'Shteg pa tabela, por i qartë; bagëtia sapo ka dalë në kullotë.','No signs, but the trail is clear; the flocks have just gone up to pasture.','Herët në mëngjes','Early morning'),
    ('boge','host','Mountain honey from a family on the upper road','maker',42.4011,19.6291,16,'Mjaltë gështenje i këtij viti, e shesin nga shtëpia.','This year''s chestnut honey, sold from the house.','Çdo ditë pas orës 16:00','Any day after 16:00'),
    ('nikc','host','Sheep cheese from the summer hut','maker',42.4802,19.6641,33,'Djathë i bardhë i bërë këtë javë në stan.','White cheese made this week at the hut.','Në mëngjes','Morning'),
    ('permet','local','Raki and gliko from a family cellar','maker',40.2312,20.3489,41,'Raki rrushi e shtëpisë; të lënë ta provosh.','Homemade grape raki; they let you taste it.','Pasdite','Afternoon'),
    ('razem','host','Local guide for the meadow trails','maker',42.3398,19.5611,22,'Njeh çdo shteg dhe burim; pyesni te bujtina në hyrje të fshatit.','Knows every trail and spring; ask at the guesthouse at the village entrance.','Lajmëroni një ditë më parë','Ask one day ahead'),
    ('theth','host','Hand-knitted wool socks from a host family','maker',42.3921,19.7702,12,'I thur gjyshja e shtëpisë; lesh nga delet e tyre.','Knitted by the grandmother of the house, with wool from their own sheep.','Në mbrëmje','Evening')
  ) AS v(town, role, place, ptype, lat, lng, ago, sq, sq_time, en, en_time);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.seed_sot_extras() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seed_sot_extras() TO service_role;

SELECT public.seed_sot_demo();
SELECT public.seed_sot_extras();