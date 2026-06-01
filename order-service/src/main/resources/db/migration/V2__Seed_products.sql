INSERT INTO orders.products (id, name, description, price, image_url, is_available) VALUES
  ('7884fc61-f088-4118-9c00-7020b335ee69', 'Big Burger',        'Большой говяжий бургер с сыром, салатом и томатами',   450.00, '/images/burger.jpg',  TRUE),
  ('5a9f166b-44a0-4d48-9884-a18ca48fa252', 'Картофель фри',     'Хрустящий картофель фри — золотистый снаружи',         180.00, '/images/fries.jpg',   TRUE),
  ('efcd04ea-c6a3-4e96-8dda-c57b8577f151', 'Куриные наггетсы',  '8 сочных куриных наггетсов в хрустящей панировке',    320.00, '/images/nuggets.jpg', TRUE),
  ('cf1ea25a-6f65-4e59-ba40-3f939333851c', 'Cola 0.5',          'Охлаждённая Coca-Cola 0.5 л',                          120.00, '/images/cola.jpg',    TRUE),
  ('f503eea4-952e-4e67-9309-d34317c95201', 'Пицца Пепперони',   'Пицца 30 см с острым пепперони и моцареллой',          780.00, '/images/pizza.jpg',   TRUE),
  (gen_random_uuid(),                      'Сет «Комбо»',       'Big Burger + Картофель фри + Cola — выгодный набор',   680.00, '/images/burger.jpg',  TRUE)
ON CONFLICT (id) DO NOTHING;
