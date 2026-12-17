insert into public.business (id, name_en, name_ur)
values ('main', 'Wholesale Sabzi Supply', 'ہول سیل سبزی سپلائی') on conflict do nothing;

insert into public.settings (id) values ('main') on conflict do nothing;

insert into public.vegetables (id, name_en, name_ur, default_unit, sort_order) values
  ('potato', 'Potato', 'آلو', 'kg', 0),
  ('onion', 'Onion', 'پیاز', 'kg', 1),
  ('tomato', 'Tomato', 'ٹماٹر', 'kg', 2),
  ('ginger', 'Ginger', 'ادرک', 'kg', 3),
  ('garlic', 'Garlic', 'لہسن', 'kg', 4),
  ('green_chili', 'Green Chili', 'ہری مرچ', 'kg', 5),
  ('coriander', 'Coriander', 'دھنیا', 'bundle', 6),
  ('mint', 'Mint', 'پودینہ', 'bundle', 7),
  ('lemon', 'Lemon', 'لیموں', 'kg', 8),
  ('okra', 'Okra (Bhindi)', 'بھنڈی', 'kg', 9),
  ('bitter_gourd', 'Bitter Gourd (Karela)', 'کریلا', 'kg', 10),
  ('bottle_gourd', 'Bottle Gourd (Kaddu)', 'کدو', 'kg', 11),
  ('eggplant', 'Eggplant (Baingan)', 'بینگن', 'kg', 12),
  ('cauliflower', 'Cauliflower (Gobhi)', 'گوبھی', 'kg', 13),
  ('cabbage', 'Cabbage (Band Gobhi)', 'بند گوبھی', 'kg', 14),
  ('spinach', 'Spinach (Palak)', 'پالک', 'kg', 15),
  ('peas', 'Peas (Matar)', 'مٹر', 'kg', 16),
  ('carrot', 'Carrot (Gajar)', 'گاجر', 'kg', 17),
  ('radish', 'Radish (Mooli)', 'مولی', 'kg', 18),
  ('turnip', 'Turnip (Shaljam)', 'شلجم', 'kg', 19),
  ('cucumber', 'Cucumber (Kheera)', 'کھیرا', 'kg', 20),
  ('capsicum', 'Capsicum (Shimla Mirch)', 'شملہ مرچ', 'kg', 21),
  ('tinda', 'Tinda (Round Gourd)', 'ٹینڈا', 'kg', 22),
  ('arvi', 'Arvi (Taro Root)', 'اروی', 'kg', 23),
  ('fenugreek', 'Fenugreek (Methi)', 'میتھی', 'bundle', 24),
  ('green_onion', 'Green Onion', 'ہرا پیاز', 'kg', 25),
  ('tori', 'Ridge Gourd (Tori)', 'توری', 'kg', 26),
  ('pumpkin', 'Pumpkin (Halwa Kaddu)', 'حلوہ کدو', 'kg', 27),
  ('beetroot', 'Beetroot (Chukandar)', 'چکندر', 'kg', 28)
on conflict do nothing;
