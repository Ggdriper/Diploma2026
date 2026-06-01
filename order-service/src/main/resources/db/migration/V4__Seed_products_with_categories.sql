-- Clear existing products and insert new ones with categories
TRUNCATE TABLE orders.order_items CASCADE;
TRUNCATE TABLE orders.order_events CASCADE;
TRUNCATE TABLE orders.orders CASCADE;
TRUNCATE TABLE orders.products CASCADE;

-- Insert products with categories
INSERT INTO orders.products (id, name, description, price, image_url, is_available, category) VALUES
  -- Хотдоги
  (gen_random_uuid(), 'Классический хотдог', 'Сочная сосиска в мягкой булочке с кетчупом и горчицей', 280.00, 'https://images.unsplash.com/photo-1612392062126-2f3db5023f3e?w=400', TRUE, 'Хотдоги'),
  (gen_random_uuid(), 'Хотдог с беконом', 'Сосиска обёрнутая беконом, карамелизированный лук, соус BBQ', 350.00, 'https://images.unsplash.com/photo-1542345812-d98b5cd6cf98?w=400', TRUE, 'Хотдоги'),
  (gen_random_uuid(), 'Чикаго хотдог', 'Сосиска, огурец, томаты, перец, лук, горчица, салат', 320.00, 'https://images.unsplash.com/photo-1599599810769-bcde5a160d32?w=400', TRUE, 'Хотдоги'),

  -- Бургеры
  (gen_random_uuid(), 'Классический бургер', 'Говяжья котлета, сыр чеддер, салат, томат, соус', 420.00, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400', TRUE, 'Бургеры'),
  (gen_random_uuid(), 'Двойной чизбургер', 'Две говяжьи котлеты, двойной сыр, бекон, соус', 580.00, 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=400', TRUE, 'Бургеры'),
  (gen_random_uuid(), 'Чикен бургер', 'Хрустящая куриная котлета, coleslaw, соус тартар', 380.00, 'https://images.unsplash.com/photo-1561758033-d8f2384f3f5f?w=400', TRUE, 'Бургеры'),
  (gen_random_uuid(), 'Вегgie бургер', 'Бургер из овощной котлеты, авокадо, свежие овощи', 450.00, 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=400', TRUE, 'Бургеры'),

  -- Боксы с картошкой/фрикадельками
  (gen_random_uuid(), 'Бокс Картошка+Наггетсы', 'Картофель фри + 6 куриных наггетсов, соус на выбор', 450.00, 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?w=400', TRUE, 'Боксы'),
  (gen_random_uuid(), 'Бокс Картошка+Фрикадельки', 'Картофель фри + 5 мясных фрикаделек, соус', 480.00, 'https://images.unsplash.com/photo-1606755962773-ee3466a58c64?w=400', TRUE, 'Боксы'),
  (gen_random_uuid(), 'Детский бокс', 'Мини-бургер, картошка, наггетс, сок, игрушка', 550.00, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400', TRUE, 'Боксы'),
  (gen_random_uuid(), 'ФAMILY бокс', '2 бургера, 2 картошки фри, 6 наггетсов, 2 напитка', 1200.00, 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?w=400', TRUE, 'Боксы'),

  -- Шаурма
  (gen_random_uuid(), 'Классическая шаурма', 'Курица, свежие овощи, чесночный соус в лаваше', 380.00, 'https://images.unsplash.com/photo-1643761554088-69055f521958?w=400', TRUE, 'Шаурма'),
  (gen_random_uuid(), 'Шаурма сырная', 'Курица, много сыра, овощи, фирменный соус', 450.00, 'https://images.unsplash.com/photo-1603360946369-dc9bb6258143?w=400', TRUE, 'Шаурма'),
  (gen_random_uuid(), 'Говяжья шаурма', 'Говядина, овощи, соус ткемали в лаваше', 520.00, 'https://images.unsplash.com/photo-1561651823-34a0658ebc9d?w=400', TRUE, 'Шаурма'),
  (gen_random_uuid(), 'Вегетарианская шаурма', 'Грибы, овощи, хумус, зелень в лаваше', 350.00, 'https://images.unsplash.com/photo-1543339308-43e59d6b73a6?w=400', TRUE, 'Шаурма'),

  -- Биг Доги (большие хотдоги)
  (gen_random_uuid(), 'Биг Дог Классик', 'Двойная сосиска в удлинённой булочке, соус', 450.00, 'https://images.unsplash.com/photo-1542345812-d98b5cd6cf98?w=400', TRUE, 'Биг Доги'),
  (gen_random_uuid(), 'Биг Дог Чиз', 'Двойная сосиска, двойной сыр, бекон, лук', 550.00, 'https://images.unsplash.com/photo-1612392062126-2f3db5023f3e?w=400', TRUE, 'Биг Доги'),
  (gen_random_uuid(), 'Биг Дог BBQ', 'Двойная сосиска, соус BBQ, лук фри, бекон', 580.00, 'https://images.unsplash.com/photo-1599599810769-bcde5a160d32?w=400', TRUE, 'Биг Доги'),

  -- Напитки и добавки
  (gen_random_uuid(), 'Coca-Cola 0.5л', 'Охлаждённая классическая Coca-Cola', 120.00, 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400', TRUE, 'Напитки'),
  (gen_random_uuid(), 'Fanta 0.5л', 'Освежающая апельсиновая Fanta', 120.00, 'https://images.unsplash.com/photo-1624517452488-181783f3c891?w=400', TRUE, 'Напитки'),
  (gen_random_uuid(), 'Sprite 0.5л', 'Освежающая Sprite с лимоном и лаймом', 120.00, 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400', TRUE, 'Напитки'),
  (gen_random_uuid(), 'Молочный коктейль', 'Густой молочный коктейль (ваниль/шоколад/клубника)', 250.00, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=400', TRUE, 'Напитки'),
  (gen_random_uuid(), 'Картофель фри большой', 'Большая порция золотистой картошки фри', 220.00, 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?w=400', TRUE, 'Добавки'),
  (gen_random_uuid(), 'Луковые кольца', 'Хрустящие луковые кольца в панировке', 280.00, 'https://images.unsplash.com/photo-1639024471283-03518883512d?w=400', TRUE, 'Добавки'),
  (gen_random_uuid(), 'Сырные палочки', '5 сырных палочек моцареллы с соусом', 350.00, 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=400', TRUE, 'Добавки');
