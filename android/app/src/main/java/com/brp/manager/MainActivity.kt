package com.brp.manager

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.brp.manager.presentation.*

class MainActivity : ComponentActivity() {
    private val viewModel: MainViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                // Force RTL Layout for Arabic
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    val user by viewModel.user.collectAsState()
                    val tasks by viewModel.tasks.collectAsState()
                    val notifications by viewModel.notifications.collectAsState()

                    if (user == null) {
                        // Simple Login Screen Placeholder
                        Surface(modifier = Modifier.fillMaxSize()) {
                            Column(
                                modifier = Modifier.fillMaxSize().padding(16.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center
                            ) {
                                Text("BRP Manager", style = MaterialTheme.typography.headlineLarge)
                                Spacer(modifier = Modifier.height(32.dp))
                                var email by remember { mutableStateOf("") }
                                var pass by remember { mutableStateOf("") }
                                
                                OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("البريد الإلكتروني") })
                                Spacer(modifier = Modifier.height(8.dp))
                                OutlinedTextField(value = pass, onValueChange = { pass = it }, label = { Text("كلمة المرور") })
                                Spacer(modifier = Modifier.height(16.dp))
                                
                                Button(onClick = { viewModel.login(email, pass) }) {
                                    Text("تسجيل الدخول")
                                }
                            }
                        }
                    } else {
                        val navController = rememberNavController()
                        Scaffold(
                            bottomBar = {
                                NavigationBar {
                                    NavigationBarItem(
                                        selected = true,
                                        onClick = { navController.navigate("dashboard") },
                                        icon = { Text("الرئيسية") }
                                    )
                                    NavigationBarItem(
                                        selected = false,
                                        onClick = { navController.navigate("tasks") },
                                        icon = { Text("المهام") }
                                    )
                                    NavigationBarItem(
                                        selected = false,
                                        onClick = { navController.navigate("notifications") },
                                        icon = { Text("الإشعارات") }
                                    )
                                }
                            }
                        ) { padding ->
                            NavHost(navController, startDestination = "dashboard", modifier = Modifier.padding(padding)) {
                                composable("dashboard") { DashboardScreen(user!!) { viewModel.logout() } }
                                composable("tasks") { TasksScreen(tasks) }
                                composable("notifications") { NotificationsScreen(notifications) }
                            }
                        }
                    }
                }
            }
        }
    }
}
