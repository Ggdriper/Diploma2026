package com.example.dostavka.notification.service;

import com.example.dostavka.notification.model.Notification;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class NotificationStore {

    private final CopyOnWriteArrayList<Notification> store = new CopyOnWriteArrayList<>();
    private static final int MAX_SIZE = 200;

    public void add(Notification n) {
        store.add(0, n);
        if (store.size() > MAX_SIZE) {
            store.remove(store.size() - 1);
        }
    }

    public List<Notification> getAll() {
        return Collections.unmodifiableList(new ArrayList<>(store));
    }

    public List<Notification> getByUserId(String userId) {
        return store.stream()
                .filter(n -> userId.equals(n.getUserId()) || n.getUserId() == null)
                .limit(50)
                .toList();
    }
}
