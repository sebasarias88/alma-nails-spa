-- Alma Nails Spa: starting catalog, team, schedule, products and supplies.
-- Prices and durations are a starting point: the owner edits them from the app (Más → Servicios).

INSERT INTO service_categories (id, name, sort) VALUES
  ('cat-hands', 'Manos', 1),
  ('cat-feet', 'Pies · Pedicure spa', 2),
  ('cat-care', 'Spa y cuidado', 3),
  ('cat-men', 'Caballeros', 4),
  ('cat-kids', 'Niñas', 5),
  ('cat-addons', 'Adicionales', 6);

INSERT INTO services (id, category_id, kind, name, description, price, duration_min, retouch_days, sort, created_at, updated_at) VALUES
  ('svc-semi',       'cat-hands', 'service', 'Semipermanente', 'Color impecable y brillo espejo hasta por tres semanas, sobre tu uña natural.', 45000, 60, 21, 1, datetime('now'), datetime('now')),
  ('svc-rubber',     'cat-hands', 'service', 'Semipermanente + base rubber', 'Nivelamos y fortalecemos la uña natural con base rubber: más resistencia y duración.', 55000, 75, 21, 2, datetime('now'), datetime('now')),
  ('svc-dipping',    'cat-hands', 'service', 'Dipping sobre uña natural', 'Sistema en polvo, ligero y muy resistente. Ideal si tus uñas se quiebran.', 60000, 90, 28, 3, datetime('now'), datetime('now')),
  ('svc-dip-cat',    'cat-hands', 'service', 'Dipping + ojo de gato', 'Dipping con efecto magnético que se mueve con la luz.', 70000, 100, 28, 4, datetime('now'), datetime('now')),
  ('svc-softgel',    'cat-hands', 'service', 'Soft gel', 'Extensión con tips de soft gel: largo y forma perfecta, sin sentirse pesada.', 85000, 120, 21, 5, datetime('now'), datetime('now')),
  ('svc-presson',    'cat-hands', 'service', 'Press on', 'Uñas diseñadas a tu medida, listas en menos tiempo.', 75000, 90, 21, 6, datetime('now'), datetime('now')),
  ('svc-polygel',    'cat-hands', 'service', 'Poligel', 'Para alargar o reforzar tus uñas con acabado natural.', 95000, 150, 21, 7, datetime('now'), datetime('now')),
  ('svc-classic',    'cat-hands', 'service', 'Manicure tradicional', 'Limpieza, forma, cutícula y esmalte tradicional.', 25000, 45, 15, 8, datetime('now'), datetime('now')),
  ('svc-pedi',       'cat-feet',  'service', 'Pedicure spa', 'En nuestras sillas con hidromasaje: exfoliación, limpieza profunda y masaje.', 45000, 60, 21, 1, datetime('now'), datetime('now')),
  ('svc-pedi-semi',  'cat-feet',  'service', 'Pedicure spa + semipermanente', 'Pedicure spa completo con esmaltado semipermanente.', 55000, 75, 28, 2, datetime('now'), datetime('now')),
  ('svc-combo',      'cat-feet',  'service', 'Combo manos y pies semipermanente', 'Semipermanente en manos y pedicure spa con semipermanente.', 90000, 135, 21, 3, datetime('now'), datetime('now')),
  ('svc-hand-spa',   'cat-care',  'service', 'Spa de manos con parafina', 'Exfoliación, mascarilla, baño de parafina tibia y masaje. Manos suaves al instante.', 35000, 40, NULL, 1, datetime('now'), datetime('now')),
  ('svc-feet-ritual','cat-care',  'service', 'Ritual de pies cansados', 'Sales, exfoliante, mascarilla hidratante y masaje relajante de 15 minutos.', 50000, 60, NULL, 2, datetime('now'), datetime('now')),
  ('svc-men-hands',  'cat-men',   'service', 'Manicure caballero', 'Higiene, estilo y presencia: limpieza, forma, cutícula y brillo natural.', 30000, 40, 30, 1, datetime('now'), datetime('now')),
  ('svc-men-feet',   'cat-men',   'service', 'Pedicure caballero', 'Pedicure spa completo con acabado natural.', 40000, 50, 30, 2, datetime('now'), datetime('now')),
  ('svc-kids',       'cat-kids',  'service', 'Manicure niñas', 'Hasta 12 años. Esmalte especial para niñas y un brillo de regalo.', 20000, 30, NULL, 1, datetime('now'), datetime('now')),
  ('svc-kids-spa',   'cat-kids',  'service', 'Mini spa niñas', 'Manos y pies con mascarilla y un diseño sencillo. Nada como consentirse desde niñas.', 38000, 50, NULL, 2, datetime('now'), datetime('now')),
  ('add-removal',    'cat-addons','addon',   'Retiro de semipermanente o dipping', NULL, 8000, 15, NULL, 1, datetime('now'), datetime('now')),
  ('add-french',     'cat-addons','addon',   'Francés', NULL, 8000, 15, NULL, 2, datetime('now'), datetime('now')),
  ('add-design',     'cat-addons','addon',   'Diseño a mano', 'Flores, líneas, puntos… Precio desde.', 10000, 20, NULL, 3, datetime('now'), datetime('now')),
  ('add-tortoise',   'cat-addons','addon',   'Efecto carey', NULL, 12000, 20, NULL, 4, datetime('now'), datetime('now')),
  ('add-cateye',     'cat-addons','addon',   'Efecto ojo de gato', NULL, 10000, 10, NULL, 5, datetime('now'), datetime('now')),
  ('add-chrome',     'cat-addons','addon',   'Cromado', NULL, 10000, 10, NULL, 6, datetime('now'), datetime('now')),
  ('add-crystals',   'cat-addons','addon',   'Cristales o aplicaciones', NULL, 8000, 10, NULL, 7, datetime('now'), datetime('now')),
  ('add-relief',     'cat-addons','addon',   'Alto relieve 3D', NULL, 12000, 20, NULL, 8, datetime('now'), datetime('now')),
  ('add-paraffin',   'cat-addons','addon',   'Baño de parafina', NULL, 15000, 15, NULL, 9, datetime('now'), datetime('now'));

-- Monday–Friday 8:00–19:00, Saturday 8:00–18:00. Sundays closed.
INSERT INTO working_hours (id, weekday, start_min, end_min) VALUES
  ('wh-1', 1, 480, 1140), ('wh-2', 2, 480, 1140), ('wh-3', 3, 480, 1140),
  ('wh-4', 4, 480, 1140), ('wh-5', 5, 480, 1140), ('wh-6', 6, 480, 1080);

-- The team. Commission is on what each service brings in (tips go 100% to the artist).
INSERT INTO staff (id, name, role, title, color, phone, bio, pay_mode, commission_pct, product_commission_pct, base_salary, takes_bookings, service_ids, work_days, sort, created_at, updated_at) VALUES
  ('stf-owner',    'Administración', 'owner',     'Dueña',                         '#4a3128', NULL, NULL, 'salary', 0, 0, 0, 0, '[]', '[1,2,3,4,5,6]', 0, datetime('now'), datetime('now')),
  ('stf-jaritza',  'Jaritza',        'artist',    'Manicurista · especialista en carey y diseño', '#8e3b2e', '3001112233', 'Amante del efecto carey, los tonos chocolate y los diseños delicados.', 'commission', 40, 10, 0, 1, '[]', '[1,2,3,4,5,6]', 1, datetime('now'), datetime('now')),
  ('stf-valentina','Valentina',      'artist',    'Manicurista · soft gel y press on', '#c4834a', '3002223344', 'Extensiones con forma perfecta y francés impecable.', 'commission', 40, 10, 0, 1, '[]', '[1,2,3,4,5,6]', 2, datetime('now'), datetime('now')),
  ('stf-sofia',    'Sofía',          'artist',    'Manicurista · pedicure spa', '#6f8f78', '3003334455', 'Pedicure spa, rituales de pies y manicure para niñas.', 'mixed', 30, 10, 750000, 1, '["svc-semi","svc-rubber","svc-classic","svc-pedi","svc-pedi-semi","svc-combo","svc-hand-spa","svc-feet-ritual","svc-men-hands","svc-men-feet","svc-kids","svc-kids-spa","add-removal","add-french","add-design","add-crystals","add-paraffin"]', '[2,3,4,5,6]', 3, datetime('now'), datetime('now')),
  ('stf-mariana',  'Mariana',        'reception', 'Recepción y caja',              '#cdb497', '3004445566', NULL, 'salary', 0, 5, 1500000, 0, '[]', '[1,2,3,4,5,6]', 4, datetime('now'), datetime('now'));

INSERT INTO gallery (id, r2_key, caption, service_id, staff_id, sort, visible, width, height, created_at) VALUES
  ('gal-01', 'static/work-tortoise', 'Efecto carey que enamora a primera vista', 'svc-dipping', 'stf-jaritza', 1, 1, 960, 1200, datetime('now')),
  ('gal-02', 'static/work-nude-french-snow', 'Francés blanco con copos de nieve y cristales', 'svc-softgel', 'stf-valentina', 2, 1, 960, 1200, datetime('now')),
  ('gal-03', 'static/work-burgundy-french-line', 'Francés con línea vino, almendradas', 'svc-rubber', 'stf-jaritza', 3, 1, 960, 1200, datetime('now')),
  ('gal-04', 'static/work-red-classic', 'Rojo clásico en semipermanente', 'svc-semi', 'stf-sofia', 4, 1, 960, 1200, datetime('now')),
  ('gal-05', 'static/work-christmas-bow', 'Navidad: glitter rojo, copo y moño', 'svc-dipping', 'stf-valentina', 5, 1, 960, 1200, datetime('now')),
  ('gal-06', 'static/work-white-french-dandelion', 'Francés blanco con diente de león', 'svc-semi', 'stf-jaritza', 6, 1, 960, 1200, datetime('now')),
  ('gal-07', 'static/work-deep-cherry', 'Cereza profundo, brillo espejo', 'svc-dipping', 'stf-jaritza', 7, 1, 960, 1200, datetime('now'));

INSERT INTO products (id, name, brand, category, sku, price, cost, stock, min_stock, description, created_at, updated_at) VALUES
  ('prd-oil',     'Aceite de cutícula almendras', 'Alma', 'Cuidado de uñas', 'ALM-001', 25000, 9000, 18, 6, 'Hidrata y nutre la cutícula. Úsalo todas las noches.', datetime('now'), datetime('now')),
  ('prd-cream',   'Crema de manos karité', 'Alma', 'Cuidado de manos', 'ALM-002', 30000, 12000, 14, 5, 'Textura ligera, aroma a vainilla.', datetime('now'), datetime('now')),
  ('prd-kit',     'Kit mini spa de regalo', 'Alma', 'Regalos', 'ALM-003', 45000, 18000, 9, 5, 'Aceite, lima de cristal y exfoliante en empaque con moño.', datetime('now'), datetime('now')),
  ('prd-file',    'Lima de cristal', 'Alma', 'Herramientas', 'ALM-004', 15000, 5000, 22, 8, 'No daña la uña. Lavable.', datetime('now'), datetime('now')),
  ('prd-candle',  'Vela aromática Alma', 'Alma', 'Regalos', 'ALM-005', 38000, 15000, 6, 4, 'Cera de soya, aroma canela y vainilla.', datetime('now'), datetime('now')),
  ('prd-strength','Fortalecedor de uñas', 'Masglo', 'Cuidado de uñas', 'MSG-110', 28000, 11000, 3, 4, 'Para uñas débiles entre servicio y servicio.', datetime('now'), datetime('now')),
  ('prd-scrub',   'Exfoliante de pies menta', 'Alma', 'Cuidado de pies', 'ALM-006', 32000, 13000, 8, 4, 'Sales y menta para pies frescos.', datetime('now'), datetime('now')),
  ('prd-giftcard','Tarjeta de regalo $100.000', 'Alma', 'Regalos', 'ALM-100', 100000, 0, 40, 10, 'Para usar en cualquier servicio.', datetime('now'), datetime('now'));

INSERT INTO product_movements (id, product_id, qty, reason, note, at) VALUES
  ('pm-oil', 'prd-oil', 18, 'adjust', 'Cantidad inicial', datetime('now')),
  ('pm-cream', 'prd-cream', 14, 'adjust', 'Cantidad inicial', datetime('now')),
  ('pm-kit', 'prd-kit', 9, 'adjust', 'Cantidad inicial', datetime('now')),
  ('pm-file', 'prd-file', 22, 'adjust', 'Cantidad inicial', datetime('now')),
  ('pm-candle', 'prd-candle', 6, 'adjust', 'Cantidad inicial', datetime('now')),
  ('pm-strength', 'prd-strength', 3, 'adjust', 'Cantidad inicial', datetime('now')),
  ('pm-scrub', 'prd-scrub', 8, 'adjust', 'Cantidad inicial', datetime('now')),
  ('pm-gift', 'prd-giftcard', 40, 'adjust', 'Cantidad inicial', datetime('now'));

INSERT INTO supplies (id, name, category, unit, stock, min_stock, unit_cost, supplier, created_at, updated_at) VALUES
  ('sup-semi',    'Esmaltes semipermanentes', 'Esmaltes', 'frasco', 64, 20, 18000, 'Distribuidora Nails Pro', datetime('now'), datetime('now')),
  ('sup-base',    'Base rubber', 'Esmaltes', 'frasco', 3, 4, 42000, 'Distribuidora Nails Pro', datetime('now'), datetime('now')),
  ('sup-top',     'Top coat brillo espejo', 'Esmaltes', 'frasco', 5, 3, 38000, 'Distribuidora Nails Pro', datetime('now'), datetime('now')),
  ('sup-dip',     'Polvos dipping', 'Dipping', 'frasco', 22, 8, 25000, 'Dip Colombia', datetime('now'), datetime('now')),
  ('sup-softgel', 'Tips soft gel (caja 500)', 'Extensiones', 'caja', 2, 2, 65000, 'Dip Colombia', datetime('now'), datetime('now')),
  ('sup-acetone', 'Acetona pura', 'Limpieza', 'litro', 4, 2, 22000, 'Droguería La 19', datetime('now'), datetime('now')),
  ('sup-cotton',  'Algodón', 'Limpieza', 'paquete', 6, 3, 9000, 'Droguería La 19', datetime('now'), datetime('now')),
  ('sup-files',   'Limas desechables', 'Herramientas', 'paquete', 1, 3, 15000, 'Distribuidora Nails Pro', datetime('now'), datetime('now')),
  ('sup-sticks',  'Palitos de naranjo', 'Herramientas', 'paquete', 5, 2, 6000, 'Distribuidora Nails Pro', datetime('now'), datetime('now')),
  ('sup-towels',  'Toallas desechables', 'Pedicure', 'paquete', 8, 4, 18000, 'Desechables del Quindío', datetime('now'), datetime('now')),
  ('sup-salts',   'Sales de pedicure', 'Pedicure', 'paquete', 3, 2, 24000, 'Desechables del Quindío', datetime('now'), datetime('now')),
  ('sup-paraffin','Parafina', 'Spa', 'paquete', 2, 1, 35000, 'Dip Colombia', datetime('now'), datetime('now')),
  ('sup-gloves',  'Guantes de nitrilo', 'Bioseguridad', 'caja', 2, 2, 28000, 'Droguería La 19', datetime('now'), datetime('now'));

INSERT INTO supply_movements (id, supply_id, qty, reason, note, at)
  SELECT 'sm-' || id, id, stock, 'adjust', 'Cantidad inicial', datetime('now') FROM supplies;

INSERT INTO settings (key, value, updated_at) VALUES
  ('business', '{"name":"Alma Nails Spa","tagline":"Elegancia que se nota en tus manos","whatsapp":"573218018456","instagram":"spaalmanails","city":"Armenia, Quindío","address":"Cra. 19 # 22N-51, Local 11, Brisas de Laureles","directions":"Local 11 del centro comercial de Brisas de Laureles. Hay parqueadero al frente.","mapsUrl":null,"coords":null,"googleReviewUrl":null}', datetime('now')),
  ('booking', '{"slotStepMin":30,"bufferMin":10,"minNoticeHours":2,"maxDaysAhead":45,"clientCancelHours":12,"maxPendingPerPhone":2,"remindUnconfirmedHours":2,"workOnHolidays":false}', datetime('now')),
  ('deposits', '{"enabled":false,"mode":"percent","value":30,"roundTo":1000,"seasons":[{"from":"2026-12-15","to":"2026-12-31","label":"Temporada navideña"}],"autoAlwaysAfterNoShows":2,"paymentInstructions":"Envía el comprobante por WhatsApp para confirmar tu espacio."}', datetime('now')),
  ('payments', '{"accounts":[{"id":"acc-nequi","type":"nequi","label":null,"number":"321 801 8456","holder":"Alma Nails Spa","qrKey":null},{"id":"acc-bancolombia","type":"bancolombia","label":"Ahorros","number":"123-456789-01","holder":"Alma Nails Spa","qrKey":null}]}', datetime('now')),
  ('loyalty', '{"enabled":true,"everyN":8,"rewardType":"percent","rewardValue":20}', datetime('now')),
  ('goals', '{"monthlyIncome":18000000}', datetime('now')),
  ('policies', '{"text":"Llega puntual: después de 15 minutos de retraso la cita puede reprogramarse.\nSi no puedes asistir, avísanos con 12 horas de anticipación.\nEn temporada navideña separamos tu espacio con un abono del 30%."}', datetime('now'));
