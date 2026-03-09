package com.brp.manager.data

import com.brp.manager.di.SupabaseModule
import com.brp.manager.domain.*
import io.github.jan.supabase.gotrue.auth
import io.github.jan.supabase.gotrue.providers.builtin.Email
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.query.Columns

class AuthRepository {
    private val auth = SupabaseModule.client.auth
    private val db = SupabaseModule.client.postgrest

    suspend fun login(email: String, pass: String) {
        auth.signInWith(Email) {
            this.email = email
            this.password = pass
        }
    }

    suspend fun logout() {
        auth.signOut()
    }

    suspend fun getCurrentUser(): UserProfile? {
        val user = auth.currentUserOrNull() ?: return null
        return db["users"].select { filter { eq("id", user.id) } }.decodeSingleOrNull<UserProfile>()
    }
}

class DataRepository {
    private val db = SupabaseModule.client.postgrest

    suspend fun getTasks(userId: String, role: String): List<Task> {
        return if (role == "admin") {
            db["tasks"].select().decodeList<Task>()
        } else {
            db["tasks"].select { filter { eq("employee_id", userId) } }.decodeList<Task>()
        }
    }

    suspend fun getNotifications(): List<AppNotification> {
        return db["notifications"].select().decodeList<AppNotification>()
    }
}
