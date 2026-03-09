package com.brp.manager.domain

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class UserProfile(
    @SerialName("id") val id: String,
    @SerialName("username") val username: String,
    @SerialName("first_name") val firstName: String? = null,
    @SerialName("last_name") val lastName: String? = null,
    @SerialName("role") val role: String = "member",
    @SerialName("group_name") val group: String? = null,
    @SerialName("status") val status: String = "pending"
)

@Serializable
data class Task(
    @SerialName("id") val id: String = "",
    @SerialName("type") val type: String,
    @SerialName("employee_id") val employeeId: String,
    @SerialName("employee_name") val employeeName: String,
    @SerialName("due_date") val dueDate: String,
    @SerialName("status") val status: String = "pending"
)

@Serializable
data class AppNotification(
    @SerialName("id") val id: String = "",
    @SerialName("title") val title: String,
    @SerialName("message") val message: String,
    @SerialName("target_type") val targetType: String,
    @SerialName("target_value") val targetValue: String,
    @SerialName("sender_id") val senderId: String,
    @SerialName("read_by") val readBy: List<String> = emptyList(),
    @SerialName("created_at") val createdAt: String
)
