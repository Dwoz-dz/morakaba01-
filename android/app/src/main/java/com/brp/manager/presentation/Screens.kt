package com.brp.manager.presentation

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.brp.manager.domain.AppNotification
import com.brp.manager.domain.Task
import com.brp.manager.domain.UserProfile

@Composable
fun DashboardScreen(user: UserProfile, onLogout: () -> Unit) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Card(
            colors = CardDefaults.cardColors(containerColor = Color(0xFF059669)),
            modifier = Modifier.fillMaxWidth().padding(bottom = 16.dp)
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("مرحباً بك مجدداً،", color = Color.White, fontSize = 14.sp)
                Text("${user.firstName} ${user.lastName}", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                Text(user.role, color = Color.White.copy(alpha = 0.8f), fontSize = 12.sp)
            }
        }
        
        Button(
            onClick = onLogout, 
            colors = ButtonDefaults.buttonColors(containerColor = Color.Red),
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("تسجيل الخروج")
        }
    }
}

@Composable
fun TasksScreen(tasks: List<Task>) {
    LazyColumn(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        item {
            Text("المهام الشهرية", fontSize = 24.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(bottom = 16.dp))
        }
        items(tasks) { task ->
            Card(modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp)) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(task.employeeName, fontWeight = FontWeight.Bold)
                    Text(if (task.type == "weapon_check") "مراقبة السلاح" else "وصل بنزين", color = Color.Gray)
                    Text("الحالة: ${task.status}", color = if (task.status == "completed") Color(0xFF059669) else Color(0xFFD97706))
                }
            }
        }
    }
}

@Composable
fun NotificationsScreen(notifications: List<AppNotification>) {
    LazyColumn(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        item {
            Text("مركز الإشعارات", fontSize = 24.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(bottom = 16.dp))
        }
        items(notifications) { notif ->
            Card(modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp)) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(notif.title, fontWeight = FontWeight.Bold)
                    Text(notif.message, color = Color.DarkGray, modifier = Modifier.padding(top = 4.dp))
                }
            }
        }
    }
}
