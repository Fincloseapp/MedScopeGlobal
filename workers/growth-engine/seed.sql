-- Project vialongevita and verified public contacts.
-- E-mail is filled only when a public contact page published a general mailbox.
-- Re-run is safe: INSERT OR IGNORE.

INSERT OR IGNORE INTO projects (
  id, name, domain, outreach_from, reply_to, tone_and_offer_prompt, pricing_tiers_json, daily_limit, warmup_start_date
) VALUES (
  'vialongevita',
  'ViaLongeVita.com',
  'vialongevita.com',
  'Klára Dvořáková <klara.dvorakova@institut.vialongevita.com>',
  'klara.dvorakova@institut.vialongevita.com',
  'Spisovná čeština. První dopis je prostý text o třech odstavcích, asi 100 až 130 slov, bez cen, bez obrázků a bez odkazů https://. První zmínka magazínu je „V odborně-edukačním magazínu ViaLongeVita“. Do vět nepatří s.r.o. ani a.s. Klinika mluví o preventivních prohlídkách a metabolickém riziku. Firma mluví o únavě týmu, zdravotních výhodách a pilotu Štíhlý talíř. Úřad a pojišťovna mluví o zdravotní gramotnosti a prevenci pádů u seniorů od 65 let. Druhý dopis po kladné odpovědi nabízí užitek podle segmentu. Cenové kotvy jdou až ve třetím dopise. Odesílatel: Klára Dvořáková <klara.dvorakova@institut.vialongevita.com>. Reply-To: klara.dvorakova@institut.vialongevita.com.',
  '[{"id":"zakladni","name":"Základní spolupráce","anchor":"orientační kotva 49 000 Kč / čtvrtletí — upravte před odesláním"},{"id":"garant","name":"Exkluzivní garant rubriky / Firemní licence PRO — doporučená","anchor":"orientační kotva 120 000 Kč / čtvrtletí — upravte před odesláním"},{"id":"generalni","name":"Generální partner ekosystému","anchor":"orientační kotva 280 000 Kč / čtvrtletí — upravte před odesláním"}]',
  25,
  '2026-12-18'
);

INSERT OR IGNORE INTO leads (id, project_id, organization, role_target, email, contact_url, segment) VALUES
  ('vzp', 'vialongevita', 'VZP', 'prevence a partnerství', 'info@vzp.cz', 'https://www.vzp.cz/kontakty', 'pojistovna'),
  ('zp-mv', 'vialongevita', 'ZP MV ČR', 'fond prevence a partnerství', 'info@zpmvcr.cz', 'https://www.zpmvcr.cz/kontakt', 'pojistovna'),
  ('cpzp', 'vialongevita', 'ČPZP', 'elektronická podatelna a partnerství', 'posta@cpzp.cz', 'https://www.cpzp.cz/clanek/3182-0-Kontakty.html', 'pojistovna'),
  ('ozp', 'vialongevita', 'OZP', 'partnerství prevence', NULL, 'https://www.ozp.cz/o-pojistovne/informace-o-ozp', 'pojistovna'),
  ('up-cr', 'vialongevita', 'Up ČR', 'obchodní partnerství benefitů', NULL, NULL, 'benefity'),
  ('pluxee', 'vialongevita', 'Pluxee', 'zaměstnavatelské benefity', 'info.cz@pluxeegroup.com', 'https://www.pluxee.cz/kontakty/', 'benefity'),
  ('edenred', 'vialongevita', 'Edenred', 'partneři a dodavatelé', 'partner@edenred.cz', 'https://www.edenred.cz/kontakty', 'benefity'),
  ('benefit-plus', 'vialongevita', 'Benefit Plus', 'obchod', 'obchod@benefit-plus.cz', 'https://www.benefit-plus.cz/cz/podpora', 'benefity'),
  ('skoda-auto', 'vialongevita', 'Škoda Auto', 'péče o zaměstnance', NULL, NULL, 'zamestnavatel'),
  ('cez', 'vialongevita', 'ČEZ', 'péče o zaměstnance', NULL, NULL, 'zamestnavatel'),
  ('cs', 'vialongevita', 'Česká spořitelna', 'benefity a péče o zaměstnance', NULL, NULL, 'zamestnavatel'),
  ('linet', 'vialongevita', 'LINET', 'péče o zaměstnance', NULL, NULL, 'zamestnavatel'),
  ('luhacovice', 'vialongevita', 'Lázně Luhačovice', 'obchodní spolupráce', 'pobyty@lazneluhacovice.cz', 'https://www.lazneluhacovice.cz/kontakty', 'lazne'),
  ('darkov', 'vialongevita', 'Lázně Darkov', 'obchodní spolupráce', 'info@darkov.cz', 'https://www.laznedarkov.cz/kontakt', 'lazne'),
  ('canadian', 'vialongevita', 'Canadian Medical', 'partnerství klinik', NULL, 'https://www.canadian.cz/cs/kontakty/', 'klinika'),
  ('euc', 'vialongevita', 'EUC Kliniky', 'partnerství klinik', NULL, 'https://euc.cz/kontakty/', 'klinika'),
  ('synlab', 'vialongevita', 'SYNLAB', 'partnerství laboratoří', 'zakaznicke.centrum@synlab.com', 'https://www.synlab.cz/kontakt', 'klinika'),
  ('mzcr', 'vialongevita', 'MZ ČR', 'odbor komunikace', NULL, 'https://mzd.gov.cz/kontakty/', 'instituce'),
  ('szu', 'vialongevita', 'SZÚ', 'komunikace a prevence', NULL, NULL, 'instituce'),
  ('aktivni-cesko', 'vialongevita', 'Aktivní ČESKO', 'program pohybové prevence', NULL, NULL, 'instituce'),
  ('msk', 'vialongevita', 'Moravskoslezský kraj', 'zdravotnictví a prevence', NULL, NULL, 'instituce'),
  ('ostrava', 'vialongevita', 'Statutární město Ostrava', 'zdravotní politika města', 'info@ostrava.cz', 'https://ostrava.cz/cs/urad/kontakty', 'instituce');
