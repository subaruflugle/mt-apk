package com.mtapk.template;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/** Receives what is sent to this app's Firebase project, and shows it. */
public class MTService extends FirebaseMessagingService {
    @Override
    public void onCreate() {
        super.onCreate();
        Notify.ensure(this); // a message can start the app before any screen does
    }

    @Override
    public void onNewToken(String token) {
        Notify.saved(this, token);
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        RemoteMessage.Notification shown = message.getNotification();
        String title = shown != null ? shown.getTitle() : message.getData().get("title");
        String body = shown != null ? shown.getBody() : message.getData().get("body");
        Notify.show(this, title, body);
    }
}
