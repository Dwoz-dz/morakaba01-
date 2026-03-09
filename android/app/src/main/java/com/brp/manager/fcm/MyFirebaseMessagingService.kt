package com.brp.manager.fcm

import android.util.Log
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class MyFirebaseMessagingService : FirebaseMessagingService() {
    
    // This is ONLY for Push Notifications via FCM as requested.
    // Auth and Database are handled by Supabase.

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.d("FCM", "New FCM Token: $token")
        // TODO: Send this token to your Supabase 'users' table 
        // to target this specific device for push notifications.
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        Log.d("FCM", "Message received from FCM: ${message.notification?.title}")
        
        // Handle the push notification payload here.
        // The Android system handles background notifications automatically,
        // but foreground notifications can be handled here.
    }
}
