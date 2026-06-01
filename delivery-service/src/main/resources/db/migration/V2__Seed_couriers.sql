INSERT INTO courier.couriers (id, user_id, current_latitude, current_longitude, is_available, rating)
VALUES ('d9e394d8-4d96-4c27-a5ab-77eee99c8c9c',
        'e2b5246f-8fd0-469a-8647-72df42acbf37',
        43.115500, 131.885500, TRUE, 4.9)
ON CONFLICT (user_id) DO NOTHING;
